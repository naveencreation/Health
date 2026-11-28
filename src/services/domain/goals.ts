/**
 * Fully populated view of the user's goals. BIOMETRIC_DEFAULTS is the only source of fallback
 * numbers: an unset (or zero) target never falls back to a literal anywhere else. Pure: no React.
 */
import type { UserGoals } from '@/types';
import { BIOMETRIC_DEFAULTS as D } from '@/constants/biometricDefaults';

export interface ResolvedGoals extends UserGoals {
  age: number;
  gender: string;
  goal: string;
  weightUnit: 'kg' | 'lbs';
  heightCm: number;
  startWeightKg: number;
}

export function resolveGoals(goals?: Partial<UserGoals> | null): ResolvedGoals {
  const g = goals ?? {};
  const currentWeightKg = g.currentWeightKg || D.currentWeightKg;
  return {
    ...g,
    name: g.name || D.name,
    dailyCalorieBudget: g.dailyCalorieBudget || D.dailyCalorieBudget,
    targetProtein: g.targetProtein || D.targetProtein,
    targetCarbs: g.targetCarbs || D.targetCarbs,
    targetFat: g.targetFat || D.targetFat,
    targetFiber: g.targetFiber || D.targetFiber,
    waterGoalMl: g.waterGoalMl || D.waterGoalMl,
    stepGoal: g.stepGoal || D.stepGoal,
    currentWeightKg,
    targetWeightKg: g.targetWeightKg || D.targetWeightKg,
    streakDays: g.streakDays ?? D.streakDays,
    age: g.age || D.age!,
    gender: g.gender || D.gender!,
    goal: g.goal || D.goal!,
    weightUnit: g.weightUnit || D.weightUnit!,
    heightCm: g.heightCm || D.heightCm!,
    startWeightKg: g.startWeightKg || currentWeightKg,
  };
}
