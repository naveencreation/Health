import { isCardioType } from '@/services/domain/trainingMath';
import { ExerciseDefinition, MuscleId, WorkoutSession } from '../types/training.types';

export interface MuscleMeta {
  id: MuscleId;
  label: string;
  side: 'front' | 'back' | 'both';
  weeklyTargetSets: number;
}

export const MUSCLE_METADATA: MuscleMeta[] = [
  { id: 'chest', label: 'Chest', side: 'front', weeklyTargetSets: 10 },
  { id: 'upper-back', label: 'Upper Back', side: 'back', weeklyTargetSets: 10 },
  { id: 'lower-back', label: 'Lower Back', side: 'back', weeklyTargetSets: 6 },
  { id: 'deltoids', label: 'Shoulders', side: 'both', weeklyTargetSets: 10 },
  { id: 'trapezius', label: 'Traps', side: 'both', weeklyTargetSets: 6 },
  { id: 'biceps', label: 'Biceps', side: 'front', weeklyTargetSets: 8 },
  { id: 'triceps', label: 'Triceps', side: 'both', weeklyTargetSets: 8 },
  { id: 'forearm', label: 'Forearms', side: 'both', weeklyTargetSets: 6 },
  { id: 'abs', label: 'Abs & Core', side: 'front', weeklyTargetSets: 8 },
  { id: 'obliques', label: 'Obliques', side: 'front', weeklyTargetSets: 6 },
  { id: 'quadriceps', label: 'Quads', side: 'front', weeklyTargetSets: 10 },
  { id: 'hamstring', label: 'Hamstrings', side: 'back', weeklyTargetSets: 8 },
  { id: 'gluteal', label: 'Glutes', side: 'back', weeklyTargetSets: 8 },
  { id: 'adductors', label: 'Adductors', side: 'both', weeklyTargetSets: 6 },
  { id: 'calves', label: 'Calves', side: 'both', weeklyTargetSets: 8 },
];

export type HeatmapIntensityTier = 0 | 1 | 2 | 3 | 4;

export interface MuscleVolumeStat {
  id: MuscleId;
  label: string;
  sets: number;
  target: number;
  ratio: number;
  tier: HeatmapIntensityTier;
  lastTrainedDaysAgo: number | null;
  underTrained: boolean;
  topExercises: string[];
}

export function classifyHeatmapTier(sets: number, target: number): HeatmapIntensityTier {
  if (sets <= 0) return 0;
  const pct = sets / Math.max(1, target);
  if (pct < 0.35) return 1;
  if (pct < 0.7) return 2;
  if (pct < 1.0) return 3;
  return 4;
}

/**
 * Computes primary (+1.0) and secondary (+0.5) working sets per muscle over `windowDays`,
 * recovery days since last session, under-trained status (< target/3), and 5-step heatmap tiers.
 */
export function computeMuscleStats(
  history: WorkoutSession[],
  exerciseLookup: Record<string, Pick<ExerciseDefinition, 'primaryMuscle' | 'secondaryMuscles'>>,
  windowDays: number = 7,
  nowMs: number = Date.now(),
  weeklySetTarget?: number
): MuscleVolumeStat[] {
  const cutoffMs = nowMs - Math.max(1, windowDays) * 86400000;
  const targetScale = windowDays >= 28 ? 4 : 1;

  const setsMap: Record<MuscleId, number> = {
    chest: 0,
    'upper-back': 0,
    'lower-back': 0,
    deltoids: 0,
    trapezius: 0,
    biceps: 0,
    triceps: 0,
    forearm: 0,
    abs: 0,
    obliques: 0,
    quadriceps: 0,
    hamstring: 0,
    gluteal: 0,
    adductors: 0,
    calves: 0,
  };
  const lastMsMap: Partial<Record<MuscleId, number>> = {};
  const exerciseCounts: Record<string, Record<string, number>> = {};

  for (const session of history) {
    if (session.deleted) continue;
    const startMs = Date.parse(session.startedAt);
    if (!Number.isFinite(startMs)) continue;
    const inWindow = startMs >= cutoffMs;

    for (const ex of session.exercises) {
      // Cardio is timed, not a muscle working set
      if (isCardioType(ex.exerciseType)) continue;
      const workingCount = ex.sets.filter(s => s.done && s.kind !== 'W').length;
      if (workingCount === 0) continue;

      const meta = exerciseLookup[ex.exerciseId];
      const prim = meta?.primaryMuscle ?? ex.primaryMuscle;
      const secs = meta?.secondaryMuscles ?? [];

      const creditMuscle = (m: MuscleId, credit: number) => {
        if (!lastMsMap[m] || startMs > (lastMsMap[m] as number)) {
          lastMsMap[m] = startMs;
        }
        if (inWindow) {
          setsMap[m] = Math.round((setsMap[m] + credit) * 10) / 10;
          exerciseCounts[m] = exerciseCounts[m] || {};
          exerciseCounts[m][ex.name] = (exerciseCounts[m][ex.name] || 0) + workingCount;
        }
      };

      creditMuscle(prim, workingCount * 1.0);
      for (const s of secs) {
        if (s !== prim) creditMuscle(s, workingCount * 0.5);
      }
    }
  }

  return MUSCLE_METADATA.map(meta => {
    const sets = setsMap[meta.id] ?? 0;
    const baseTarget =
      typeof weeklySetTarget === 'number' && Number.isFinite(weeklySetTarget) && weeklySetTarget > 0
        ? Math.max(1, Math.round(weeklySetTarget))
        : meta.weeklyTargetSets;
    const target = baseTarget * targetScale;
    const lastMs = lastMsMap[meta.id];
    const lastTrainedDaysAgo =
      lastMs != null ? Math.max(0, Math.floor((nowMs - lastMs) / 86400000)) : null;
    const topExercises = Object.entries(exerciseCounts[meta.id] ?? {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name]) => name);

    return {
      id: meta.id,
      label: meta.label,
      sets,
      target,
      ratio: Math.min(1, sets / Math.max(1, target)),
      tier: classifyHeatmapTier(sets, target),
      lastTrainedDaysAgo,
      underTrained: sets < target / 3,
      topExercises,
    };
  });
}
