import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityLevel, GoalType as Goal, Pace, Sex } from '@/services/domain/plan';
import { GlobalKeys } from '@/services/storage/keys';
import type { MealTimes, OnboardingAnswers } from './onboardingAnswers';
import { toOnboardingStep } from './onboardingSteps';
import type { FoodStyle, GoalIntent, OnboardingStep, Struggle } from './onboarding.types';

export const ONBOARDING_DRAFT_KEY = GlobalKeys.onboardingDraft;

export interface OnboardingDraft {
  version: 1;
  /** The step to resume at; read it with toOnboardingStep. */
  step: string;
  startedAt: number;
  name?: string;
  goal?: Goal;
  goalIntent?: GoalIntent;
  struggles?: Struggle[]; // max 3
  sex?: Sex;
  age?: number;
  heightCm?: number;
  weightKg?: number;
  units?: { height: 'cm' | 'ft'; weight: 'kg' | 'lbs' };
  targetWeightKg?: number;
  activityLevel?: ActivityLevel;
  pace?: Pace;
  foodStyle?: FoodStyle;
  mealTimes?: MealTimes; // 'HH:mm'
  skipsBreakfast?: boolean;
  snacks?: boolean;
}

/** A draft as the wizard builds it; the store adds version and startedAt. */
export type OnboardingDraftFields = Omit<OnboardingDraft, 'version' | 'startedAt'>;

/** The draft to store while the user sits at `step`. */
export function buildDraft(step: OnboardingStep, a: OnboardingAnswers): OnboardingDraftFields {
  return {
    step,
    name: a.name,
    goal: a.goal,
    goalIntent: a.goalIntent,
    struggles: a.struggles,
    sex: a.sex,
    age: a.age,
    heightCm: a.heightCm,
    weightKg: a.weightKg,
    units: { height: a.heightUnit, weight: a.weightUnit },
    targetWeightKg: a.targetWeightKg,
    activityLevel: a.activityLevel,
    pace: a.pace,
    foodStyle: a.foodStyle,
    mealTimes: a.mealTimes,
    skipsBreakfast: a.skipsBreakfast,
    snacks: a.snacks,
  };
}

/** The answers a stored draft holds over `base`, and the step it resumes at. */
export function restoreDraft(
  draft: OnboardingDraft,
  base: OnboardingAnswers
): { answers: OnboardingAnswers; step: OnboardingStep | null } {
  const answers: OnboardingAnswers = {
    ...base,
    name: draft.name || base.name,
    goal: draft.goal || base.goal,
    goalIntent: draft.goalIntent || base.goalIntent,
    struggles: draft.struggles || base.struggles,
    sex: draft.sex || base.sex,
    age: draft.age || base.age,
    heightCm: draft.heightCm || base.heightCm,
    heightUnit: draft.units?.height || base.heightUnit,
    weightKg: draft.weightKg || base.weightKg,
    weightUnit: draft.units?.weight || base.weightUnit,
    targetWeightKg: draft.targetWeightKg || base.targetWeightKg,
    activityLevel: draft.activityLevel || base.activityLevel,
    pace: draft.pace || base.pace,
    foodStyle: draft.foodStyle || base.foodStyle,
    mealTimes: draft.mealTimes || base.mealTimes,
    skipsBreakfast:
      typeof draft.skipsBreakfast === 'boolean' ? draft.skipsBreakfast : base.skipsBreakfast,
    snacks: typeof draft.snacks === 'boolean' ? draft.snacks : base.snacks,
  };
  return { answers, step: toOnboardingStep(draft.step) };
}

/**
 * Loads the stored onboarding draft from AsyncStorage.
 * Returns null if no draft exists or if the version does not match.
 */
export async function loadOnboardingDraft(): Promise<OnboardingDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(ONBOARDING_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.version === 1) {
      return parsed as OnboardingDraft;
    }
    return null;
  } catch (error) {
    console.warn('[onboardingDraft] Failed to load draft:', error);
    return null;
  }
}

/**
 * Persists changes to the local onboarding draft.
 * Automatically initializes version: 1 and startedAt if creating for the first time.
 */
export async function saveOnboardingDraft(
  update: Partial<OnboardingDraft>
): Promise<OnboardingDraft> {
  try {
    const existing = await loadOnboardingDraft();
    const updatedDraft: OnboardingDraft = {
      version: 1,
      startedAt: existing?.startedAt || Date.now(),
      step: update.step || existing?.step || 'name',
      ...existing,
      ...update,
    };
    await AsyncStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(updatedDraft));
    return updatedDraft;
  } catch (error) {
    console.warn('[onboardingDraft] Failed to save draft:', error);
    // Return optimistic fallback object so app doesn't crash on storage failure
    return {
      version: 1,
      startedAt: Date.now(),
      step: update.step || 'name',
      ...update,
    };
  }
}

/**
 * Clears the stored onboarding draft once the account exists (a draft would only resume a finished setup).
 */
export async function clearOnboardingDraft(): Promise<void> {
  try {
    await AsyncStorage.removeItem(ONBOARDING_DRAFT_KEY);
  } catch (error) {
    console.warn('[onboardingDraft] Failed to clear draft:', error);
  }
}
