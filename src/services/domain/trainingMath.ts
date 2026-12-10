import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';
import { StepLogEntry } from '@/types';
import type { ActivityLevel } from './plan';
import { stepBurnKcal } from './stepMetrics';

/**
 * Pure training math, rest resolution, and Option C2 calorie-overlap helpers.
 * Kept strictly React-free and dependency-free of `src/features/*` so both
 * `src/services/*` and `src/features/training/*` can share one source of truth.
 */

export const RTS_PCT_TABLE: Record<string, number[]> = {
  // Reps 1..12 mapped to percentage of 1RM for RPE 10.0 down to 6.5 (Tuchscherer / RTS public table)
  '10.0': [100, 95.5, 92.2, 89.2, 86.3, 83.7, 81.1, 78.6, 76.2, 73.9, 70.7, 68.0],
  '9.5': [97.8, 93.9, 90.7, 87.8, 85.0, 82.4, 79.9, 77.4, 75.1, 72.3, 69.4, 66.7],
  '9.0': [95.5, 92.2, 89.2, 86.3, 83.7, 81.1, 78.6, 76.2, 73.9, 70.7, 68.0, 65.3],
  '8.5': [93.9, 90.7, 87.8, 85.0, 82.4, 79.9, 77.4, 75.1, 72.3, 69.4, 66.7, 64.0],
  '8.0': [92.2, 89.2, 86.3, 83.7, 81.1, 78.6, 76.2, 73.9, 70.7, 68.0, 65.3, 62.6],
  '7.5': [90.7, 87.8, 85.0, 82.4, 79.9, 77.4, 75.1, 72.3, 69.4, 66.7, 64.0, 61.3],
  '7.0': [89.2, 86.3, 83.7, 81.1, 78.6, 76.2, 73.9, 70.7, 68.0, 65.3, 62.6, 59.9],
  '6.5': [87.8, 85.0, 82.4, 79.9, 77.4, 75.1, 72.3, 69.4, 66.7, 64.0, 61.3, 58.6],
};

export const DEFAULT_COMPOUND_REST_SEC = 120;
export const DEFAULT_ISOLATION_REST_SEC = 90;
export const STRENGTH_DUTY_FACTOR = 0.85;

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function roundToStep(value: number, step: number = 2.5): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const safeStep = Number.isFinite(step) && step > 0 ? step : 2.5;
  return round1(Math.round(value / safeStep) * safeStep);
}

/**
 * Estimates 1-Rep Max using Epley (1985) with an exact `reps === 1` guard,
 * or RTS %1RM lookup when valid RPE (6.5-10.0) is provided. Reps capped at 12.
 */
export function calculateE1rm(weightKg?: number, reps?: number, rpe?: number | null): number {
  const w = Number(weightKg);
  const r = Math.floor(Number(reps));
  if (!Number.isFinite(w) || !Number.isFinite(r) || w <= 0 || r <= 0) return 0;

  const cappedReps = Math.min(r, 12);
  if (rpe !== undefined && rpe !== null && Number.isFinite(rpe) && rpe >= 6.5 && rpe <= 10) {
    const snappedRpe = (Math.round(rpe * 2) / 2).toFixed(1);
    const row = RTS_PCT_TABLE[snappedRpe];
    if (row) {
      const pct = row[cappedReps - 1];
      if (pct > 0) return round1(w / (pct / 100));
    }
  }

  if (cappedReps === 1) return round1(w);
  return round1(w * (1 + cappedReps / 30));
}

export function rpeToRir(rpe: number): number {
  if (!Number.isFinite(rpe)) return 0;
  return round1(Math.max(0, Math.min(4, 10 - rpe)));
}

export function rirToRpe(rir: number): number {
  if (!Number.isFinite(rir)) return 10;
  return round1(Math.max(6, Math.min(10, 10 - rir)));
}

export function calculateTargetLoadFromRpe(
  e1rmKg: number,
  targetReps: number,
  targetRpe: number,
  weightStepKg: number = 2.5
): number {
  if (!Number.isFinite(e1rmKg) || e1rmKg <= 0) return 0;
  const cappedReps = Math.max(1, Math.min(12, Math.floor(targetReps || 1)));
  const snappedRpe = (Math.round(Math.max(6.5, Math.min(10, targetRpe)) * 2) / 2).toFixed(1);
  const row = RTS_PCT_TABLE[snappedRpe] ?? RTS_PCT_TABLE['8.0'];
  const pct = row[cappedReps - 1] ?? 100;
  return roundToStep((e1rmKg * pct) / 100, weightStepKg);
}

export interface MathSetInput {
  kind: 'N' | 'W' | 'D' | 'F';
  weightKg?: number;
  reps?: number;
  durationSec?: number;
  done?: boolean;
}

/** Cardio is the duration-based "distance and time" type (runs, rows, rides). Planks are not. */
export function isCardioType(exerciseType: string | undefined): boolean {
  return exerciseType === 'distance_duration';
}

/** Total seconds of the completed cardio sets (warm-ups excluded, like every working total). */
export function totalCardioSec(
  exercises: { exerciseType: string; sets: MathSetInput[] }[]
): number {
  let total = 0;
  for (const ex of exercises) {
    if (!isCardioType(ex.exerciseType)) continue;
    for (const s of ex.sets) {
      if (s.done && s.kind !== 'W') total += Math.max(0, Math.round(Number(s.durationSec) || 0));
    }
  }
  return total;
}

/**
 * Session length: the elapsed clock, but never less than the cardio time actually logged
 * (a 30 minute run ticked off in one minute is still a 30 minute session).
 */
export function sessionDurationSec(
  elapsedSec: number,
  exercises: { exerciseType: string; sets: MathSetInput[] }[]
): number {
  return Math.max(Math.round(Number(elapsedSec) || 0), totalCardioSec(exercises));
}

export function calculateSetVolumeKg(
  set: MathSetInput,
  exerciseType: 'weight_reps' | 'bodyweight_reps' | 'assisted' | 'duration' | 'distance_duration',
  bodyWeightKg: number,
  bwFactor: number = 0.65
): number {
  if (set.kind === 'W') return 0;
  const reps = Math.max(0, Number(set.reps) || 0);
  const weight = Math.max(0, Number(set.weightKg) || 0);
  const bw = Math.max(0, Number(bodyWeightKg) || BIOMETRIC_DEFAULTS.currentWeightKg);
  if (reps === 0) return 0;

  if (exerciseType === 'weight_reps') {
    return round1(weight * reps);
  }
  if (exerciseType === 'bodyweight_reps') {
    return round1((bw * bwFactor + weight) * reps);
  }
  if (exerciseType === 'assisted') {
    const assistKg = Math.abs(Number(set.weightKg) || 0);
    return round1(Math.max(0, bw - assistKg) * reps);
  }
  return 0;
}

export interface MathSessionExerciseInput {
  exerciseId: string;
  exerciseType: 'weight_reps' | 'bodyweight_reps' | 'assisted' | 'duration' | 'distance_duration';
  sets: MathSetInput[];
}

export function calculateSessionVolumeKg(
  exercises: MathSessionExerciseInput[],
  bodyWeightKg: number,
  bwFactorByExerciseId?: Record<string, number>
): number {
  let total = 0;
  for (const ex of exercises) {
    const bwFactor = bwFactorByExerciseId?.[ex.exerciseId] ?? 0.65;
    for (const s of ex.sets) {
      if (s.done) {
        total += calculateSetVolumeKg(s, ex.exerciseType, bodyWeightKg, bwFactor);
      }
    }
  }
  return round1(total);
}

export interface ResolveRestInput {
  setRestOverrideSec?: number | null;
  routineExerciseRestSec?: number | null;
  exerciseUserOverrideSec?: number | null;
  catalogDefaultRestSec?: number | null;
  isCompound: boolean;
  defaultRestCompoundSec?: number;
  defaultRestIsolationSec?: number;
}

/**
 * 4-level rest resolution precedence:
 * set override > routine exercise rest > per-exercise custom rest > catalogue/global default (120s compound / 90s isolation).
 */
export function resolveDefaultRestSec(input: ResolveRestInput): number {
  if (input.setRestOverrideSec != null && input.setRestOverrideSec > 0) {
    return Math.round(input.setRestOverrideSec);
  }
  if (input.routineExerciseRestSec != null && input.routineExerciseRestSec > 0) {
    return Math.round(input.routineExerciseRestSec);
  }
  if (input.exerciseUserOverrideSec != null && input.exerciseUserOverrideSec > 0) {
    return Math.round(input.exerciseUserOverrideSec);
  }
  if (input.catalogDefaultRestSec != null && input.catalogDefaultRestSec > 0) {
    return Math.round(input.catalogDefaultRestSec);
  }
  if (input.isCompound) {
    return input.defaultRestCompoundSec && input.defaultRestCompoundSec > 0
      ? Math.round(input.defaultRestCompoundSec)
      : DEFAULT_COMPOUND_REST_SEC;
  }
  return input.defaultRestIsolationSec && input.defaultRestIsolationSec > 0
    ? Math.round(input.defaultRestIsolationSec)
    : DEFAULT_ISOLATION_REST_SEC;
}

/**
 * Computes step-based calorie overlap inside `[startedAtIso, endedAtIso]` using time-stamped
 * Health Connect hourly step buckets (`source === 'health_connect'`).
 * Manual and synthetic step entries lack reliable `[startTime, endTime]` bounds and return 0
 * speculative deduction. Note: step calories are step-derived estimates (`READ_STEPS`), not calorimetry.
 */
export function computeStepOverlapKcal(
  startedAtIso: string,
  endedAtIso: string,
  stepEntries?: StepLogEntry[]
): number {
  if (!Array.isArray(stepEntries) || stepEntries.length === 0) return 0;
  const sessionStart = Date.parse(startedAtIso);
  const sessionEnd = Date.parse(endedAtIso);
  if (
    !Number.isFinite(sessionStart) ||
    !Number.isFinite(sessionEnd) ||
    sessionEnd <= sessionStart
  ) {
    return 0;
  }

  let overlapTotal = 0;
  for (const entry of stepEntries) {
    if (!entry || entry.source !== 'health_connect') continue;
    if (!entry.startTime || !entry.endTime) continue;

    const bucketStart = Date.parse(entry.startTime);
    const bucketEnd = Date.parse(entry.endTime);
    if (!Number.isFinite(bucketStart) || !Number.isFinite(bucketEnd) || bucketEnd <= bucketStart) {
      continue;
    }

    const overlapMs = Math.max(
      0,
      Math.min(sessionEnd, bucketEnd) - Math.max(sessionStart, bucketStart)
    );
    if (overlapMs <= 0) continue;

    const fraction = Math.min(1, overlapMs / (bucketEnd - bucketStart));
    // Same 0.04 kcal/step factor the daily burn total uses, so the overlap can never exceed it
    const bucketKcal = stepBurnKcal(entry.steps || 0);

    overlapTotal += bucketKcal * fraction;
  }

  return Math.max(0, Math.round(overlapTotal));
}

export interface EstimateWorkoutCaloriesInput {
  startedAt: string;
  endedAt: string;
  durationSec: number;
  exercises: MathSessionExerciseInput[];
  bodyWeightKg: number;
  metByExerciseId: Record<string, number>;
  stepEntries?: StepLogEntry[];
}

export interface WorkoutCalorieEstimate {
  estimatedGrossKcal: number;
  estimatedNetKcal: number;
  overlapStepsKcal: number;
  countedKcal: number;
  avgMet: number;
}

/**
 * Estimates strength expenditure via 2024 Compendium net MET (`MET_gross - 1.0`) × active hours × 0.85,
 * weighted by completed sets per exercise, minus overlapping Health Connect step-window calories.
 */
export function estimateWorkoutCalories(
  input: EstimateWorkoutCaloriesInput
): WorkoutCalorieEstimate {
  const bw =
    Number.isFinite(input.bodyWeightKg) && input.bodyWeightKg > 0
      ? input.bodyWeightKg
      : BIOMETRIC_DEFAULTS.currentWeightKg;
  const durSec = Math.max(0, Number(input.durationSec) || 0);
  const hours = durSec / 3600;

  // Cardio is paid by the clock it ran for; strength shares the remaining time by completed sets
  const cardioSec = Math.min(durSec, totalCardioSec(input.exercises));
  const strengthHours = Math.max(0, durSec - cardioSec) / 3600;

  let totalCompletedSets = 0;
  const strengthPerEx: { ex: MathSessionExerciseInput; doneSets: number }[] = [];
  const cardioPerEx: { ex: MathSessionExerciseInput; sec: number }[] = [];
  let anyDone = false;
  for (const ex of input.exercises) {
    const doneSets = ex.sets.filter(st => st.done).length;
    if (doneSets > 0) anyDone = true;
    if (isCardioType(ex.exerciseType)) {
      cardioPerEx.push({ ex, sec: totalCardioSec([ex]) });
    } else {
      totalCompletedSets += doneSets;
      strengthPerEx.push({ ex, doneSets });
    }
  }

  if (!anyDone || durSec === 0) {
    return {
      estimatedGrossKcal: 0,
      estimatedNetKcal: 0,
      overlapStepsKcal: 0,
      countedKcal: 0,
      avgMet: 0,
    };
  }

  let weightedGrossMetSum = 0;
  let weightedNetKcal = 0;
  let weightedGrossKcal = 0;

  for (const { ex, doneSets } of strengthPerEx) {
    if (doneSets === 0 || totalCompletedSets === 0) continue;
    const grossMet = input.metByExerciseId[ex.exerciseId] ?? 5.0;
    const netMet = Math.max(0, grossMet - 1.0);
    const shareHours = strengthHours * (doneSets / totalCompletedSets);
    weightedGrossMetSum += grossMet * (doneSets / totalCompletedSets);
    weightedGrossKcal += grossMet * bw * shareHours * STRENGTH_DUTY_FACTOR;
    weightedNetKcal += netMet * bw * shareHours * STRENGTH_DUTY_FACTOR;
  }

  for (const { ex, sec } of cardioPerEx) {
    if (sec === 0) continue;
    const grossMet = input.metByExerciseId[ex.exerciseId] ?? 7.0;
    const netMet = Math.max(0, grossMet - 1.0);
    const exHours = sec / 3600;
    weightedGrossKcal += grossMet * bw * exHours;
    weightedNetKcal += netMet * bw * exHours;
  }
  if (cardioSec > 0) {
    // Time-weighted average MET across the whole session
    weightedGrossMetSum = hours > 0 ? weightedGrossKcal / (bw * hours) : 0;
  }

  const estimatedGrossKcal = Math.round(weightedGrossKcal);
  const estimatedNetKcal = Math.round(weightedNetKcal);
  const rawOverlap = computeStepOverlapKcal(input.startedAt, input.endedAt, input.stepEntries);
  const overlapStepsKcal = Math.min(estimatedNetKcal, rawOverlap);
  const countedKcal = Math.max(0, estimatedNetKcal - overlapStepsKcal);

  return {
    estimatedGrossKcal,
    estimatedNetKcal,
    overlapStepsKcal,
    countedKcal,
    avgMet: round1(weightedGrossMetSum),
  };
}

/**
 * Refined Option C2 default: users whose onboarding TDEE activity multiplier already covers
 * regular training (`moderately_active`, `very_active`) default add-back to false (Off);
 * `sedentary` and `lightly_active` default it on.
 */
export function isWorkoutAddBackDefaultOn(
  // `string & {}` keeps ActivityLevel autocomplete while accepting values from loosely typed callers
  activityLevel?: ActivityLevel | (string & {}) | null
): boolean {
  if (!activityLevel) return false;
  return activityLevel === 'sedentary' || activityLevel === 'lightly_active';
}
