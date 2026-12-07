import type { RoutineExercise } from '../types/training.types';

/** Assumed time under tension plus set-up for one working set. */
export const ESTIMATED_SET_WORK_SEC = 45;

/**
 * Rough routine length in minutes: every set takes ~45 s of work plus its rest, and the total is
 * rounded to the nearest 5 minutes (minimum 5) so the figure does not look falsely precise.
 */
export function estimateRoutineMinutes(
  exercises: Pick<RoutineExercise, 'sets' | 'restSec'>[]
): number {
  const totalSec = exercises.reduce(
    (sum, ex) => sum + Math.max(1, ex.sets) * (ESTIMATED_SET_WORK_SEC + (ex.restSec ?? 90)),
    0
  );
  if (totalSec <= 0) return 0;
  return Math.max(5, Math.round(totalSec / 60 / 5) * 5);
}
