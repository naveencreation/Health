import { calculateE1rm, calculateSetVolumeKg } from '@/services/domain/trainingMath';
import { toDateString } from '@/utils/dateUtils';
import { TrackingType, WorkoutSession, WorkoutSet } from '../types/training.types';

/** One logged session of one exercise, reduced to the numbers the detail and trend screens chart. */
export interface ExerciseSessionStat {
  sessionId: string;
  date: string;
  sessionName: string;
  /** Done working sets (warm-ups excluded). */
  sets: WorkoutSet[];
  bestE1rmKg: number;
  heaviestKg: number;
  bestReps: number;
  totalReps: number;
  volumeKg: number;
  /** The set that scored highest for this exercise type (volume, time or distance). */
  bestSet: WorkoutSet | null;
  /** True when the session had no recorded body weight and the fallback was used. */
  usedFallbackBw: boolean;
  bodyWeightKg?: number;
}

export interface StatExercise {
  id: string;
  exerciseType: TrackingType;
  bwFactor?: number;
}

export type TrendRange = '30D' | '90D' | '1Y' | 'All';
export const TREND_RANGES: TrendRange[] = ['30D', '90D', '1Y', 'All'];
const RANGE_DAYS: Record<TrendRange, number> = { '30D': 30, '90D': 90, '1Y': 365, All: 0 };

const usesWeight = (t: TrackingType) =>
  t !== 'assisted' && t !== 'duration' && t !== 'distance_duration';

/** Oldest first. Skips deleted sessions and sessions without a done working set. */
export function buildExerciseSessionStats(
  exercise: StatExercise,
  sessions: WorkoutSession[],
  fallbackBodyWeightKg: number
): ExerciseSessionStat[] {
  const out: (ExerciseSessionStat & { sortKey: number })[] = [];
  for (const s of sessions) {
    if (s.deleted) continue;
    const ex = s.exercises.find(e => e.exerciseId === exercise.id);
    if (!ex) continue;
    const sets = ex.sets.filter(st => st.done && st.kind !== 'W');
    if (sets.length === 0) continue;
    const hasBw = s.bodyWeightKg != null && s.bodyWeightKg > 0;
    const bw = hasBw ? (s.bodyWeightKg as number) : fallbackBodyWeightKg;
    const score = (st: WorkoutSet) => {
      if (exercise.exerciseType === 'duration') return st.durationSec ?? 0;
      if (exercise.exerciseType === 'distance_duration') return st.distanceKm ?? 0;
      return calculateSetVolumeKg(st, exercise.exerciseType, bw, exercise.bwFactor);
    };
    let bestE1rmKg = 0;
    let heaviestKg = 0;
    let bestReps = 0;
    let totalReps = 0;
    let volumeKg = 0;
    let bestSet = sets[0];
    for (const st of sets) {
      const w = Math.max(0, Number(st.weightKg) || 0);
      const r = Math.floor(Number(st.reps) || 0);
      if (r > bestReps) bestReps = r;
      totalReps += r;
      volumeKg += calculateSetVolumeKg(st, exercise.exerciseType, bw, exercise.bwFactor);
      if (usesWeight(exercise.exerciseType)) {
        if (w > heaviestKg) heaviestKg = w;
        const e1 = calculateE1rm(w, r, st.rpe);
        if (e1 > bestE1rmKg) bestE1rmKg = e1;
      }
      if (score(st) > score(bestSet)) bestSet = st;
    }
    out.push({
      sessionId: s.id,
      date: s.date,
      sessionName: s.name,
      sets,
      bestE1rmKg: Math.round(bestE1rmKg * 10) / 10,
      heaviestKg,
      bestReps,
      totalReps,
      volumeKg: Math.round(volumeKg),
      bestSet,
      usedFallbackBw: !hasBw,
      bodyWeightKg: hasBw ? bw : undefined,
      sortKey: Date.parse(s.startedAt) || 0,
    });
  }
  return out.sort((a, b) => a.sortKey - b.sortKey).map(({ sortKey: _k, ...rest }) => rest);
}

/** First day (YYYY-MM-DD) a range includes, or null for All. */
export function rangeStartDate(range: TrendRange, now: Date = new Date()): string | null {
  const days = RANGE_DAYS[range];
  if (!days) return null;
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  return toDateString(d);
}

export function filterByRange<T extends { date: string }>(
  items: T[],
  range: TrendRange,
  now: Date = new Date()
): T[] {
  const start = rangeStartDate(range, now);
  return start ? items.filter(i => i.date >= start) : items;
}

/** Least-squares slope of y over x (0 when fewer than two distinct x). */
export function linearSlope(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 2) return 0;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return den === 0 ? 0 : num / den;
}
