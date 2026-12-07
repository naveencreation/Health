import { GymProfile } from '../types/training.types';
import { calculateBarbellPlates } from './plateCalculator';

export interface WarmupSetSuggestion {
  pct: number;
  weightKg: number;
  reps: number;
}

const STANDARD_WARMUP_RAMP: { pct: number; reps: number }[] = [
  { pct: 40, reps: 10 },
  { pct: 60, reps: 5 },
  { pct: 80, reps: 3 },
  { pct: 90, reps: 1 },
];

/**
 * Generates the 4-step warm-up ramp (`40%×10`, `60%×5`, `80%×3`, `90%×1`),
 * snapping each weight to the closest loadable barbell weight from the active gym profile.
 */
export function calculateWarmupRamp(
  workingWeightKg: number,
  gym?: Pick<GymProfile, 'barKg' | 'platesPairs'> | null
): WarmupSetSuggestion[] {
  const barKg = gym?.barKg && gym.barKg > 0 ? gym.barKg : 20;
  if (!Number.isFinite(workingWeightKg) || workingWeightKg <= barKg) {
    return [];
  }

  const out: WarmupSetSuggestion[] = [];
  for (const step of STANDARD_WARMUP_RAMP) {
    const raw = (workingWeightKg * step.pct) / 100;
    const snapped = raw <= barKg ? barKg : calculateBarbellPlates(raw, gym).loadedKg;
    if (snapped >= workingWeightKg) continue;
    // Deduplicate identical consecutive light weights near bar floor (keep earlier/higher-rep step)
    if (out.length > 0 && out[out.length - 1].weightKg === snapped) continue;
    out.push({ pct: step.pct, weightKg: snapped, reps: step.reps });
  }
  return out;
}
