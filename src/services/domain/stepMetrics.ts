/**
 * Steps -> distance, active minutes and calories, and the "burned" figure that widens the
 * daily calorie allowance. The one owner of these constants; do not retype them.
 */
import type { DailyLog } from '@/types';
import { KCAL_PER_STEP } from '@/constants/biometricDefaults';

export { KCAL_PER_STEP };

/** Average stride: kilometres per step. */
export const KM_PER_STEP = 0.00076;
/** Average walking cadence, used when no duration is known. */
export const STEPS_PER_MIN = 100;

/** Kilocalories burned by walking `steps`, whole number. */
export const stepBurnKcal = (steps: number): number => Math.round(steps * KCAL_PER_STEP);

/** Distance in km rounded to `decimals` (default 1). */
export const stepDistanceKm = (steps: number, decimals = 1): number => {
  const f = 10 ** decimals;
  return Math.round(steps * KM_PER_STEP * f) / f;
};

/** Minutes of walking at the average cadence, whole number (0 for 0 steps). */
export const stepActiveMinutes = (steps: number): number => Math.round(steps / STEPS_PER_MIN);

/**
 * Calories, distance and duration from a step count. Duration falls back to the average
 * cadence (minimum 1 minute) when not given.
 */
export function calculateStepMetrics(steps: number, durationMinutes?: number) {
  return {
    calories: stepBurnKcal(steps),
    distanceKm: stepDistanceKm(steps, 1),
    durationMinutes: durationMinutes ?? Math.max(1, stepActiveMinutes(steps)),
  };
}

type BurnSource = Partial<Pick<DailyLog, 'activities' | 'steps'>> | null | undefined;

/** Calories from logged workouts only. */
export const workoutBurnKcal = (log: BurnSource): number =>
  Array.isArray(log?.activities)
    ? log.activities.reduce((sum, a) => sum + (a.caloriesBurned || 0), 0)
    : 0;

/** Everything burned in a day: logged workouts plus the step estimate. */
export const dayBurnKcal = (log: BurnSource): number =>
  workoutBurnKcal(log) + stepBurnKcal(log?.steps || 0);
