/**
 * Energy maths shared by the logger, the dashboard and Ria's safety checks: Atwater factors,
 * the Atwater consistency check, meal totals with one rounding rule, and the day's allowance.
 * Pure: no React.
 */

/** kcal per gram */
export const ATWATER = Object.freeze({ protein: 4, carbs: 4, fat: 9 });

/** A reported kcal figure is rebalanced when it is off the macro energy by more than this. */
export const ATWATER_TOLERANCE_PERCENT = 18;

export interface Macros {
  protein: number;
  carbs: number;
  fat: number;
}

/** Energy in kcal of a set of macro grams (4/4/9). */
export function macroKcal(m: Macros): number {
  return m.protein * ATWATER.protein + m.carbs * ATWATER.carbs + m.fat * ATWATER.fat;
}

/** Grams of carbs that fill the budget left after protein and fat. Never negative. */
export function balancedCarbsG(budgetKcal: number, proteinG: number, fatG: number): number {
  return Math.max(
    0,
    Math.round((budgetKcal - proteinG * ATWATER.protein - fatG * ATWATER.fat) / ATWATER.carbs)
  );
}

export type AtwaterOutcome = 'ok' | 'kcal_from_macros' | 'macros_from_kcal';

export interface AtwaterResult extends Macros {
  kcal: number;
  outcome: AtwaterOutcome;
}

/** Split used when kcal is known but the macros were left out: 50% carbs, 25% protein, 25% fat. */
const FALLBACK_SPLIT = { carbs: 0.5, protein: 0.25, fat: 0.25 } as const;

/**
 * Checks a reported kcal against its macros.
 * - macros and kcal present, more than 18% apart: kcal becomes the macro energy
 * - kcal 0 and macros present: kcal becomes the macro energy
 * - kcal present, macros all zero: macros are estimated from a balanced split (unless
 *   `estimateMacros` is false)
 */
export function reconcileAtwater(
  input: Macros & { kcal: number },
  opts: { estimateMacros?: boolean } = {}
): AtwaterResult {
  const { estimateMacros = true } = opts;
  let { kcal, protein, carbs, fat } = input;
  let outcome: AtwaterOutcome = 'ok';
  const expected = macroKcal({ protein, carbs, fat });

  if (expected > 0 && kcal > 0) {
    const discrepancy = Math.abs(kcal - expected) / kcal;
    if (discrepancy > ATWATER_TOLERANCE_PERCENT / 100) {
      kcal = expected;
      outcome = 'kcal_from_macros';
    }
  } else if (expected > 0 && kcal === 0) {
    kcal = expected;
    outcome = 'kcal_from_macros';
  } else if (kcal > 0 && expected === 0 && estimateMacros) {
    carbs = Math.round((kcal * FALLBACK_SPLIT.carbs) / ATWATER.carbs);
    protein = Math.round((kcal * FALLBACK_SPLIT.protein) / ATWATER.protein);
    fat = Math.round((kcal * FALLBACK_SPLIT.fat) / ATWATER.fat);
    outcome = 'macros_from_kcal';
  }
  return { kcal, protein, carbs, fat, outcome };
}

export interface MealTotals {
  /** Unrounded, as logged */
  calories: number;
  /** Macros and fiber are rounded to whole grams */
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

interface MealLike {
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  fiber?: number;
}

/** Day totals of logged meals: calories as summed, macros rounded to whole grams (or `gramDecimals` places). */
export function sumMeals(
  meals: readonly MealLike[] | undefined | null,
  gramDecimals = 0
): MealTotals {
  const list = meals ?? [];
  const sum = (key: keyof MealLike) => list.reduce((acc, m) => acc + (m[key] || 0), 0);
  const factor = 10 ** gramDecimals;
  const grams = (key: keyof MealLike) => Math.round(sum(key) * factor) / factor;
  return {
    calories: sum('calories'),
    protein: grams('protein'),
    carbs: grams('carbs'),
    fat: grams('fat'),
    fiber: grams('fiber'),
  };
}

/** What the user may eat today: the budget plus what they burned. */
export function allowanceKcal(budgetKcal: number, burnedKcal: number): number {
  return budgetKcal + burnedKcal;
}

/** Remaining = budget - eaten + burned (negative when over). */
export function remainingKcal(budgetKcal: number, eatenKcal: number, burnedKcal: number): number {
  return allowanceKcal(budgetKcal, burnedKcal) - eatenKcal;
}

/** Per-unit nutrition of one serving; any field may be missing on old or partial records. */
export interface NutritionPerUnit {
  calories?: number;
  carbs?: number;
  protein?: number;
  fat?: number;
  fiber?: number;
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

/**
 * Nutrition of `quantity` servings: calories as whole numbers, macros and fiber to one decimal.
 * The one place the quantity math lives (logging a meal and editing its quantity both use it).
 */
export function scaleNutrition(per: NutritionPerUnit, quantity: number) {
  return {
    calories: Math.round((per.calories || 0) * quantity),
    carbs: round1((per.carbs || 0) * quantity),
    protein: round1((per.protein || 0) * quantity),
    fat: round1((per.fat || 0) * quantity),
    fiber: round1((per.fiber || 0) * quantity),
  };
}
