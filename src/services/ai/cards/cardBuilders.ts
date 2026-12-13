/**
 * The builders behind the card registry: each takes the model's raw action JSON and returns a
 * validated card (or null to drop it). Quantity limits depend on the measurement unit so
 * a value cannot be silently changed while its nutrition totals remain unchanged.
 */

import { DailyLog, UserGoals } from '@/types';
import {
  RiaCard,
  MealCardData,
  MealCardItem,
  MealCardSlot,
  SuggestionCardData,
  WaterCardData,
  WeightCardData,
  DayReviewCardData,
  PlanChangeCardData,
  VisualMacroSplitCardData,
  PlateDistributionCardData,
  WorkoutCardExercise,
} from '../types/ai.types';
import { RiaDuplicateChecker } from './RiaDuplicateChecker';
import { reconcileAtwater, sumMeals } from '@/services/domain/nutritionMath';
import { mealForHour, toMealType } from '@/services/domain/meals';
import { calorieFloor, isAdult, WEIGHT_KG_RANGE } from '@/services/domain/plan';
import { resolveGoals } from '@/services/domain/goals';
import { hasExerciseCatalogue, resolveExerciseRef } from './exerciseResolver';

export type RawAction = Record<string, unknown>;

/** What a builder may read besides the model's JSON. */
export interface CardBuildContext {
  currentLog?: DailyLog;
  userGoals?: Partial<UserGoals>;
  now: number;
}

/**
 * Builds and validates MealCardData with thermodynamic checks and 10-minute duplicate detection.
 */
export function buildMealCard(
  data: RawAction,
  { currentLog, now }: CardBuildContext
): RiaCard | null {
  const slot: MealCardSlot = toMealType(data.slot, mealForHour(new Date(now).getHours()));

  const rawItems = Array.isArray(data.items) ? data.items : [];
  if (rawItems.length === 0) return null;

  const validatedItems: MealCardItem[] = [];
  let duplicateWarning: string | undefined = undefined;

  for (const item of rawItems) {
    if (!item || !item.name) continue;

    const name = String(item.name).trim().slice(0, 80);
    const unit = String(item.unit || 'portion')
      .trim()
      .slice(0, 30);
    const qty = item.qty == null ? 1 : Number(item.qty);
    const isSmallMetricUnit = /^(ml|millilit(?:er|re)s?|g|grams?|grammes?)$/i.test(unit);
    const maxQty = isSmallMetricUnit ? 5000 : 20;
    // Reject implausible quantities rather than changing them independently of calories.
    if (!Number.isFinite(qty) || qty <= 0 || qty > maxQty) return null;

    let carbs = Math.max(0, Math.min(300, Math.round(Number(item.carbs) || 0)));
    let protein = Math.max(0, Math.min(200, Math.round(Number(item.protein) || 0)));
    let fat = Math.max(0, Math.min(200, Math.round(Number(item.fat) || 0)));
    let reportedKcal = Math.max(5, Math.min(3000, Math.round(Number(item.kcal) || 0)));

    ({
      kcal: reportedKcal,
      protein,
      carbs,
      fat,
    } = reconcileAtwater({
      kcal: reportedKcal,
      protein,
      carbs,
      fat,
    }));

    if (!duplicateWarning && currentLog?.meals) {
      const dupCheck = RiaDuplicateChecker.check(name, currentLog.meals, slot, now);
      if (dupCheck.isDuplicate) {
        duplicateWarning = `You logged ${dupCheck.matchedMealName} ${dupCheck.minutesAgo}m ago. Add again?`;
      }
    }

    validatedItems.push({
      id: `meal_item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      qty,
      unit,
      kcal: reportedKcal,
      protein,
      carbs,
      fat,
      source: item.source === 'catalog' ? 'catalog' : 'estimate',
    });
  }

  if (validatedItems.length === 0) return null;

  const assumption = data.assumption ? String(data.assumption).trim().slice(0, 100) : undefined;

  const mealCard: MealCardData = {
    slot,
    items: validatedItems,
    assumption,
    state: 'proposed',
    duplicateWarning,
  };

  return { type: 'meal', data: mealCard };
}

/**
 * Builds and validates SuggestionCardData with thermodynamic checks.
 */
export function buildSuggestionCard(data: RawAction): RiaCard | null {
  const rawOptions = Array.isArray(data.options) ? data.options : [];
  if (rawOptions.length === 0) return null;

  const validated = rawOptions.slice(0, 3).map((opt: any) => {
    let carbs = Math.max(0, Math.min(250, Math.round(Number(opt.carbs) || 0)));
    let protein = Math.max(0, Math.min(150, Math.round(Number(opt.protein) || 0)));
    let fat = Math.max(0, Math.min(150, Math.round(Number(opt.fat) || 0)));
    let reportedKcal = Math.max(10, Math.min(2000, Math.round(Number(opt.kcal) || 0)));

    ({
      kcal: reportedKcal,
      protein,
      carbs,
      fat,
    } = reconcileAtwater({
      kcal: reportedKcal,
      protein,
      carbs,
      fat,
    }));

    return {
      name: String(opt.name || 'Nutritious Option')
        .trim()
        .slice(0, 60),
      kcal: reportedKcal,
      protein,
      carbs,
      fat,
      portion: opt.portion ? String(opt.portion).trim().slice(0, 30) : undefined,
      tag: opt.tag ? String(opt.tag).trim().slice(0, 25) : undefined,
    };
  });

  if (validated.length === 0) return null;

  const cardData: SuggestionCardData = { options: validated };
  return { type: 'suggestion', data: cardData };
}

export function buildWaterCard(data: RawAction): RiaCard | null {
  const rawAmount = Number(data.amountMl ?? data.ml ?? 250);
  const amountMl = Math.max(50, Math.min(2000, Math.round(rawAmount)));

  const cardData: WaterCardData = {
    amountMl,
    state: 'proposed',
  };

  return { type: 'water', data: cardData };
}

/**
 * Builds and validates WeightCardData with sanity delta check (>3 kg).
 */
export function buildWeightCard(data: RawAction, { userGoals }: CardBuildContext): RiaCard | null {
  const rawWeight = Number(data.weightKg ?? data.kg);
  if (isNaN(rawWeight) || rawWeight < WEIGHT_KG_RANGE.min || rawWeight > WEIGHT_KG_RANGE.max) {
    return null;
  }

  const weightKg = Math.round(rawWeight * 10) / 10;
  const previousWeightKg = userGoals?.currentWeightKg;
  let deltaKg: number | undefined = undefined;
  let needsSanityConfirm = false;

  if (previousWeightKg !== undefined) {
    deltaKg = Math.round((weightKg - previousWeightKg) * 10) / 10;
    if (Math.abs(deltaKg) > 3.0) {
      needsSanityConfirm = true;
    }
  }

  const cardData: WeightCardData = {
    weightKg,
    previousWeightKg,
    deltaKg,
    needsSanityConfirm,
    state: 'proposed',
  };

  return { type: 'weight', data: cardData };
}

/**
 * Builds DayReviewCardData with targets and model win/focus observations.
 */
export function buildDayReviewCard(
  data: RawAction,
  { currentLog, userGoals }: CardBuildContext
): RiaCard | null {
  const meals = currentLog?.meals || [];
  const totals = sumMeals(meals);
  const caloriesConsumed = Math.round(totals.calories);
  const proteinConsumed = totals.protein;
  const carbsConsumed = totals.carbs;
  const fatConsumed = totals.fat;

  const goals = resolveGoals(userGoals);
  const calorieTarget = Math.round(goals.dailyCalorieBudget);
  const proteinTarget = Math.round(goals.targetProtein);
  const carbsTarget = Math.round(goals.targetCarbs);
  const fatTarget = Math.round(goals.targetFat);

  const win = data.win
    ? String(data.win).trim().slice(0, 160)
    : 'Solid commitment to tracking and mindful choices today.';
  const focus = data.focus
    ? String(data.focus).trim().slice(0, 160)
    : 'Aim for a balanced whole-food source to hit your upcoming targets.';

  const cardData: DayReviewCardData = {
    caloriesConsumed,
    calorieTarget,
    proteinConsumed,
    proteinTarget,
    carbsConsumed,
    carbsTarget,
    fatConsumed,
    fatTarget,
    win,
    focus,
  };

  return { type: 'day_review', data: cardData };
}

/**
 * Builds PlanChangeCardData enforcing clinical safety floor and minor protection.
 */
export function buildPlanChangeCard(
  data: RawAction,
  { userGoals }: CardBuildContext
): RiaCard | null {
  const age = userGoals?.age;
  if (typeof age === 'number' && !isAdult(age)) {
    return null;
  }

  const goals = resolveGoals(userGoals);
  const currentCalories = Math.round(goals.dailyCalorieBudget);
  const currentProtein = Math.round(goals.targetProtein);
  const currentCarbs = Math.round(goals.targetCarbs);
  const currentFat = Math.round(goals.targetFat);

  // Unspecified sex uses the male floor (the stricter one); minors were rejected above
  const isFemale = userGoals?.gender?.toLowerCase() === 'female';
  const floor = calorieFloor(isFemale ? 'female' : 'male');

  let targetCalories = Math.round(Number(data.calories) || currentCalories);

  if (targetCalories < floor) {
    return null;
  }

  const maxChange = currentCalories * 0.15;
  if (Math.abs(targetCalories - currentCalories) > maxChange) {
    targetCalories =
      targetCalories > currentCalories
        ? Math.round(currentCalories + maxChange)
        : Math.round(currentCalories - maxChange);
  }

  const protein = Math.round(Number(data.protein) || currentProtein);
  const carbs = Math.round(Number(data.carbs) || currentCarbs);
  const fat = Math.round(Number(data.fat) || currentFat);
  const reason = String(data.reason || 'Personalized plan optimization')
    .trim()
    .slice(0, 140);

  const cardData: PlanChangeCardData = {
    calories: targetCalories,
    protein,
    carbs,
    fat,
    currentCalories,
    currentProtein,
    currentCarbs,
    currentFat,
    reason,
    state: 'proposed',
  };

  return { type: 'plan_change', data: cardData };
}

/**
 * Builds VisualMacroSplitCardData with Atwater macro consistency and goal comparison.
 */
export function buildVisualMacroSplitCard(
  data: RawAction,
  { userGoals }: CardBuildContext
): RiaCard | null {
  const title = String(data.title || 'Macro Balance & Split')
    .trim()
    .slice(0, 60);
  const subtitle = data.subtitle ? String(data.subtitle).trim().slice(0, 80) : undefined;

  let proteinGrams = Math.max(
    0,
    Math.min(300, Math.round(Number(data.proteinGrams ?? data.protein) || 0))
  );
  let carbsGrams = Math.max(
    0,
    Math.min(500, Math.round(Number(data.carbsGrams ?? data.carbs) || 0))
  );
  let fatGrams = Math.max(0, Math.min(200, Math.round(Number(data.fatGrams ?? data.fat) || 0)));
  let totalKcal = Math.max(0, Math.min(5000, Math.round(Number(data.totalKcal ?? data.kcal) || 0)));

  totalKcal = reconcileAtwater(
    { kcal: totalKcal, protein: proteinGrams, carbs: carbsGrams, fat: fatGrams },
    { estimateMacros: false }
  ).kcal;

  const cardData: VisualMacroSplitCardData = {
    title,
    subtitle,
    totalKcal,
    targetKcal: userGoals?.dailyCalorieBudget
      ? Math.round(userGoals.dailyCalorieBudget)
      : undefined,
    proteinGrams,
    targetProteinGrams: userGoals?.targetProtein ? Math.round(userGoals.targetProtein) : undefined,
    carbsGrams,
    targetCarbsGrams: userGoals?.targetCarbs ? Math.round(userGoals.targetCarbs) : undefined,
    fatGrams,
    targetFatGrams: userGoals?.targetFat ? Math.round(userGoals.targetFat) : undefined,
    insight: data.insight ? String(data.insight).trim().slice(0, 160) : undefined,
  };

  return { type: 'visual_macro_split', data: cardData };
}

/**
 * Builds PlateDistributionCardData ensuring percentages normalize to 100% and balance score is clamped.
 */
export function buildPlateDistributionCard(
  data: RawAction,
  { now }: CardBuildContext
): RiaCard | null {
  const mealName = String(data.mealName || data.name || 'Balanced Plate')
    .trim()
    .slice(0, 60);
  const slot: MealCardSlot = toMealType(data.slot, mealForHour(new Date(now).getHours()));

  let proteinPct = Math.max(
    0,
    Math.min(100, Math.round(Number(data.proteinPct ?? data.protein) || 25))
  );
  let carbsPct = Math.max(0, Math.min(100, Math.round(Number(data.carbsPct ?? data.carbs) || 35)));
  let veggiesPct = Math.max(
    0,
    Math.min(100, Math.round(Number(data.veggiesPct ?? data.veggies) || 25))
  );
  let fatsPct = Math.max(0, Math.min(100, Math.round(Number(data.fatsPct ?? data.fat) || 15)));

  const sumPct = proteinPct + carbsPct + veggiesPct + fatsPct;
  if (sumPct > 0 && sumPct !== 100) {
    proteinPct = Math.round((proteinPct / sumPct) * 100);
    carbsPct = Math.round((carbsPct / sumPct) * 100);
    veggiesPct = Math.round((veggiesPct / sumPct) * 100);
    fatsPct = Math.max(0, 100 - (proteinPct + carbsPct + veggiesPct));
  }

  const totalKcal = Math.max(
    50,
    Math.min(2500, Math.round(Number(data.totalKcal ?? data.kcal) || 450))
  );
  const balanceScore = Math.max(1, Math.min(100, Math.round(Number(data.balanceScore) || 82)));
  const recommendation = String(
    data.recommendation || 'Aim for half your plate in fibrous veggies and lean protein.'
  )
    .trim()
    .slice(0, 160);

  const cardData: PlateDistributionCardData = {
    mealName,
    slot,
    proteinPct,
    carbsPct,
    veggiesPct,
    fatsPct,
    totalKcal,
    balanceScore,
    recommendation,
  };

  return { type: 'plate_distribution', data: cardData };
}

/** Reps text kept to a sane range: "8-12", "10", "AMRAP" or a hold like "30s" (5-600 s). */
function sanitizeWorkoutReps(raw: unknown): string {
  const text = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (text.includes('amrap')) return 'AMRAP';
  const timed = text.match(/^(\d+)\s*(?:s|sec|secs|seconds)$/);
  if (timed) return `${Math.max(5, Math.min(600, Number(timed[1])))}s`;
  const nums = (text.match(/\d+/g) ?? []).map(Number).filter(n => n > 0);
  if (nums.length === 0) return '8-12';
  const clamp = (n: number) => Math.max(1, Math.min(50, n));
  const lo = clamp(nums[0]);
  const hi = nums.length > 1 ? clamp(nums[1]) : lo;
  if (hi <= lo) return String(lo);
  return `${lo}-${hi}`;
}

/**
 * Validates and clamps a model-proposed strength workout card (up to 10 exercises, 1–8 sets, 15–300s rest).
 */
export function buildWorkoutCard(data: RawAction): RiaCard | null {
  const rawList = Array.isArray(data.exercises) ? data.exercises : [];
  if (rawList.length === 0) return null;

  const exercises: WorkoutCardExercise[] = [];
  for (const item of rawList.slice(0, 10)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const rawId = String(rec.exerciseId || rec.id || rec.slug || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-');
    const name = String(rec.name || rawId || 'Exercise')
      .trim()
      .slice(0, 60);
    if (!rawId && !name) continue;
    let exerciseId = rawId || name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    let displayName = name;
    // Resolve against the catalogue (id, slug, name, alias); unknown exercises would be dropped
    // later and leave an empty workout, so drop them here. Without a registered catalogue the
    // proposal cannot be checked and is passed through.
    if (hasExerciseCatalogue()) {
      const ref = resolveExerciseRef({
        id: rec.exerciseId || rec.id,
        slug: rec.slug,
        name: rec.name,
      });
      if (!ref) continue;
      exerciseId = ref.id;
      displayName = ref.name.slice(0, 60);
    }
    const sets = Math.max(1, Math.min(8, Math.round(Number(rec.sets) || 3)));
    const reps = sanitizeWorkoutReps(rec.reps);
    const restSec = Math.max(15, Math.min(300, Math.round(Number(rec.restSec) || 90)));
    exercises.push({ exerciseId, name: displayName, sets, reps, restSec });
  }

  if (exercises.length === 0) return null;

  // A "full body" session needs at least three exercises; a thinner proposal falls back to text.
  const rawTitle = String(data.title || 'Suggested Workout').trim();
  if (/full[\s-]*body/i.test(rawTitle) && exercises.length < 3) return null;
  // The card shows its own "~N min" chip, so a "(35 min)" in the title would only duplicate it.
  const title =
    rawTitle
      .replace(/\s*\(\s*~?\d+\s*(?:min|mins|minutes)\s*\)\s*$/i, '')
      .trim()
      .slice(0, 60) || 'Suggested Workout';
  // Plausible duration: about 45 s of work per set plus the rest, plus a few minutes of setup.
  const computedMin = Math.max(
    10,
    Math.min(
      180,
      Math.round(3 + exercises.reduce((a, e) => a + (e.sets * (45 + e.restSec)) / 60, 0))
    )
  );
  const claimed = Math.round(Number(data.estMinutes) || 0);
  const estMinutes =
    claimed >= computedMin * 0.6 && claimed <= computedMin * 1.6
      ? Math.max(10, Math.min(180, claimed))
      : computedMin;

  return {
    type: 'workout',
    data: {
      id: `ai_wo_${Date.now().toString(36)}`,
      title,
      estMinutes,
      exercises,
      state: 'proposed',
    },
  };
}
