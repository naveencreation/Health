import { UserGoals } from '@/types';
import { DEFAULT_AVATAR_URL } from '@/data/avatars';
import { DEFAULT_RIA_TONE } from '@/services/ai/types/ai.types';

/** Estimated kcal burned per step; the one copy every burn figure must use. */
export const KCAL_PER_STEP = 0.04;

type DefaultedGoalKey =
  | 'name'
  | 'dailyCalorieBudget'
  | 'targetProtein'
  | 'targetCarbs'
  | 'targetFat'
  | 'targetFiber'
  | 'waterGoalMl'
  | 'stepGoal'
  | 'currentWeightKg'
  | 'targetWeightKg'
  | 'startWeightKg'
  | 'heightCm'
  | 'age'
  | 'gender'
  | 'goal'
  | 'weightUnit'
  | 'streakDays'
  | 'avatarUrl'
  | 'riaTone'
  | 'waterReminder'
  | 'mealReminder'
  | 'stepReminder';

/**
 * The one source of fallback goals and targets (kcal, g, mL). Use it instead of literals.
 */
export const BIOMETRIC_DEFAULTS: Readonly<UserGoals & Required<Pick<UserGoals, DefaultedGoalKey>>> =
  Object.freeze({
    name: 'Friend',
    dailyCalorieBudget: 2213,
    targetProtein: 90,
    targetCarbs: 110,
    targetFat: 70,
    targetFiber: 30,
    waterGoalMl: 2500,
    stepGoal: 10000,
    currentWeightKg: 68.0,
    targetWeightKg: 65.0,
    startWeightKg: 68.0,
    heightCm: 175,
    age: 24,
    gender: 'male',
    goal: 'maintain',
    weightUnit: 'kg',
    streakDays: 1,
    avatarUrl: DEFAULT_AVATAR_URL,
    riaTone: DEFAULT_RIA_TONE,
    waterReminder: true,
    mealReminder: true,
    stepReminder: false,
  });
