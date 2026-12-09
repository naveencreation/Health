import { displayToKg, kgToDisplay, WeightUnit } from '@/utils/units';
import { TrackingType, WorkoutSet } from '../types/training.types';

/** Which value of a set row a stepper edits. `primary` is the weight/time cell, `secondary` reps/distance. */
export type SetField = 'weightKg' | 'reps' | 'durationSec' | 'distanceKm';

export interface SetPatch {
  setId: string;
  patch: Partial<WorkoutSet>;
}

export interface StepResult {
  patches: SetPatch[];
  /** True when the value was already at its limit, so nothing changed. */
  limited: boolean;
}

export const DURATION_STEP_SEC = 15;
export const DISTANCE_STEP_KM = 0.5;
const MAX_WEIGHT_KG = 700;
const MAX_REPS = 100;
const MAX_DURATION_SEC = 14400;
const MAX_DISTANCE_KM = 500;

/** Field edited by the primary (weight/time) and secondary (reps/distance) cells for a tracking type. */
export function fieldsFor(type: TrackingType): { primary: SetField; secondary: SetField | null } {
  if (type === 'duration') return { primary: 'durationSec', secondary: null };
  if (type === 'distance_duration') return { primary: 'durationSec', secondary: 'distanceKm' };
  return { primary: 'weightKg', secondary: 'reps' };
}

function limitsFor(field: SetField): { min: number; max: number } {
  switch (field) {
    case 'weightKg':
      return { min: 0, max: MAX_WEIGHT_KG };
    case 'reps':
      return { min: 0, max: MAX_REPS };
    case 'durationSec':
      return { min: DURATION_STEP_SEC, max: MAX_DURATION_SEC };
    default:
      return { min: 0, max: MAX_DISTANCE_KM };
  }
}

/**
 * Steps one value of one set by `delta` (a signed multiple of the step) and carries the change to
 * later sets that are not done, are the same kind and still had the old value, so a change is made
 * once instead of once per set.
 */
export function stepSetValue(
  sets: WorkoutSet[],
  setId: string,
  field: SetField,
  delta: number,
  step: number,
  unit: WeightUnit = 'kg'
): StepResult {
  const idx = sets.findIndex(s => s.id === setId);
  if (idx < 0) return { patches: [], limited: true };
  const target = sets[idx];
  const old = target[field] ?? 0;
  const { min, max } = limitsFor(field);
  const decimals = field === 'reps' || field === 'durationSec' ? 0 : 2;
  // Already at or below the floor: a minus must not jump the value up to the minimum
  if (delta < 0 && old <= min) return { patches: [], limited: true };
  let next: number;
  if (field === 'weightKg' && unit === 'lbs') {
    // Step in the units the user reads: kg -> lb, add the lb step, snap to the lb grid, back to kg
    const stepLb = Math.max(0.1, kgToDisplay(step, 'lbs'));
    const raw = kgToDisplay(old, 'lbs') + delta * stepLb;
    const snapped = Math.round(raw / stepLb) * stepLb;
    next = Math.min(max, Math.max(min, displayToKg(snapped, 'lbs')));
  } else {
    const raw = old + delta * step;
    next = Math.min(max, Math.max(min, Number(raw.toFixed(decimals))));
  }
  if (next === old) return { patches: [], limited: true };

  const patches: SetPatch[] = [{ setId, patch: { [field]: next } }];
  for (let i = idx + 1; i < sets.length; i++) {
    const later = sets[i];
    if (!later.done && later.kind === target.kind && (later[field] ?? 0) === old) {
      patches.push({ setId: later.id, patch: { [field]: next } });
    }
  }
  return { patches, limited: false };
}
