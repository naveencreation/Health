import { kgToDisplay, WeightUnit } from '@/utils/units';
import { roundToStep } from '@/services/domain/trainingMath';
import { WorkoutSession } from '../types/training.types';

export interface ProgressionSuggestion {
  exerciseId: string;
  targetWeightKg: number;
  targetReps: number;
  reason: 'increase_weight' | 'add_rep' | 'rpe_hold' | 'deload_stall' | 'baseline';
  label: string;
  isDeload?: boolean;
}

export interface SuggestNextTargetInput {
  exerciseId: string;
  history: WorkoutSession[];
  mode?: 'double' | 'linear';
  repMin?: number;
  repMax?: number;
  weightStepKg?: number;
  weightUnit?: WeightUnit;
}

/**
 * Pure non-mutating progressive overload advisor:
 * - Double progression (default): bump weight when all working sets hit `repMax` with `lastRpe < 9.5`,
 *   hold on high RPE >= 9.5, otherwise step reps toward `repMax`.
 * - Linear progression (`5x5`): bump weight when all working sets hit `repMin`.
 * - Stall detection: 3 consecutive prior sessions with zero weight or avg-rep gain -> suggest optional -10% deload.
 */
export function suggestNextTarget(input: SuggestNextTargetInput): ProgressionSuggestion | null {
  const mode = input.mode ?? 'double';
  const repMin = Math.max(1, input.repMin ?? 8);
  const repMax = Math.max(repMin, input.repMax ?? 12);
  const stepKg = input.weightStepKg && input.weightStepKg > 0 ? input.weightStepKg : 2.5;
  const unit: WeightUnit = input.weightUnit === 'lbs' ? 'lbs' : 'kg';
  const fmt = (kg: number) => `${kgToDisplay(kg, unit)} ${unit}`;

  const matchingSessions = input.history
    .filter(s => !s.deleted)
    .map(session => {
      const ex = session.exercises.find(e => e.exerciseId === input.exerciseId);
      const working = ex?.sets.filter(s => s.done && s.kind !== 'W') ?? [];
      return working.length > 0 ? { startedAt: session.startedAt, working } : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => (Date.parse(b.startedAt) || 0) - (Date.parse(a.startedAt) || 0));

  if (matchingSessions.length === 0) return null;

  const latest = matchingSessions[0].working;
  const lastWeight = Math.max(...latest.map(s => Number(s.weightKg) || 0));
  const avgReps = Math.round(
    latest.reduce((sum, s) => sum + (Number(s.reps) || 0), 0) / latest.length
  );
  const maxRpe = Math.max(...latest.map(s => (s.rpe != null ? Number(s.rpe) : 0)));

  // Stall check over latest 3 sessions
  if (matchingSessions.length >= 3) {
    const s0 = matchingSessions[0].working;
    const s1 = matchingSessions[1].working;
    const s2 = matchingSessions[2].working;
    const maxW = (sets: typeof latest) => Math.max(...sets.map(s => Number(s.weightKg) || 0));
    const avgR = (sets: typeof latest) =>
      sets.reduce((sum, s) => sum + (Number(s.reps) || 0), 0) / sets.length;

    const sameOrFlatWeight = maxW(s0) === maxW(s1) && maxW(s1) === maxW(s2);
    const noRepGain = avgR(s0) <= avgR(s1) && avgR(s1) <= avgR(s2);
    if (sameOrFlatWeight && noRepGain && lastWeight > stepKg) {
      const deloadWeight = Math.max(
        0,
        Math.min(lastWeight - stepKg, roundToStep(lastWeight * 0.9, stepKg))
      );
      return {
        exerciseId: input.exerciseId,
        targetWeightKg: deloadWeight,
        targetReps: repMin,
        reason: 'deload_stall',
        isDeload: true,
        label: `Stall detected · Try −10% deload (${fmt(deloadWeight)} × ${repMin})`,
      };
    }
  }

  if (maxRpe >= 9.5) {
    return {
      exerciseId: input.exerciseId,
      targetWeightKg: lastWeight,
      targetReps: Math.min(repMax, Math.max(repMin, avgReps)),
      reason: 'rpe_hold',
      label: `Hold ${fmt(lastWeight)} × ${Math.min(repMax, Math.max(repMin, avgReps))} (RPE ≥ 9.5)`,
    };
  }

  if (mode === 'linear') {
    const allHitMin = latest.every(s => (Number(s.reps) || 0) >= repMin);
    if (allHitMin) {
      const nextWeight = roundToStep(lastWeight + stepKg, stepKg);
      return {
        exerciseId: input.exerciseId,
        targetWeightKg: nextWeight,
        targetReps: repMin,
        reason: 'increase_weight',
        label: `Target ${fmt(nextWeight)} × ${repMin}`,
      };
    }
    return {
      exerciseId: input.exerciseId,
      targetWeightKg: lastWeight,
      targetReps: repMin,
      reason: 'add_rep',
      label: `Hold ${fmt(lastWeight)} × ${repMin}`,
    };
  }

  // Double progression
  const allHitMax = latest.every(s => (Number(s.reps) || 0) >= repMax);
  if (allHitMax) {
    const nextWeight = roundToStep(lastWeight + stepKg, stepKg);
    return {
      exerciseId: input.exerciseId,
      targetWeightKg: nextWeight,
      targetReps: repMin,
      reason: 'increase_weight',
      label: `Target ${fmt(nextWeight)} × ${repMin}–${repMax}`,
    };
  }

  const nextReps = Math.min(repMax, Math.max(repMin, avgReps + 1));
  return {
    exerciseId: input.exerciseId,
    targetWeightKg: lastWeight,
    targetReps: nextReps,
    reason: 'add_rep',
    label: `Target ${fmt(lastWeight)} × ${nextReps}`,
  };
}
