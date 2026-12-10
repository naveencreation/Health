import { effectiveWaterMl } from '@/services/domain/hydration';
import type { DailyLog, UserGoals } from '@/types';
import { DEFAULT_RIA_TONE } from '@/services/ai/types/ai.types';
import type { MetabolicInsight, UserNutritionContext } from '@/services/ai/types/ai.types';

export interface NutritionContextInput {
  firstName: string;
  goals: UserGoals;
  currentLog: DailyLog;
  /** Today's totals, as the Today tab shows them */
  totals: {
    consumedCalories: number;
    remainingCalories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  metabolicInsight?: MetabolicInsight;
  trainingSummary?: UserNutritionContext['trainingSummary'];
}

/** What Ria is told about the user's goals and today's log in the system prompt. */
export function buildNutritionContext({
  firstName,
  goals,
  currentLog,
  totals,
  metabolicInsight,
  trainingSummary,
}: NutritionContextInput): UserNutritionContext {
  return {
    name: firstName,
    riaTone: goals.riaTone || DEFAULT_RIA_TONE,
    dailyCalorieBudget: goals.dailyCalorieBudget,
    remainingCalories: totals.remainingCalories,
    consumedCalories: totals.consumedCalories,
    targetProtein: goals.targetProtein,
    consumedProtein: totals.protein,
    targetCarbs: goals.targetCarbs,
    consumedCarbs: totals.carbs,
    targetFat: goals.targetFat,
    consumedFat: totals.fat,
    targetWaterMl: goals.waterGoalMl,
    consumedWaterMl: effectiveWaterMl(currentLog),
    stepGoal: goals.stepGoal,
    currentSteps: currentLog.steps,
    currentWeightKg: goals.currentWeightKg,
    targetWeightKg: goals.targetWeightKg,
    heightCm: goals.heightCm,
    age: goals.age,
    gender: goals.gender,
    metabolicInsight,
    trainingSummary,
    loggedMealsToday: currentLog.meals.map(m => ({
      name: m.name,
      mealType: m.mealType,
      calories: m.calories,
      protein: m.protein,
    })),
  };
}
