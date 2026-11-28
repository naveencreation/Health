import type { UserGoals } from '@/types';
import { calorieFloor, HEIGHT_CM_RANGE, minSafeTargetKg, WEIGHT_KG_RANGE } from './plan';
import { macroKcal } from './nutritionMath';
import { displayToKg, kgToDisplay } from '@/utils/units';

export type GoalsField =
  | 'budget'
  | 'protein'
  | 'carbs'
  | 'fat'
  | 'fiber'
  | 'water'
  | 'steps'
  | 'weight'
  | 'target'
  | 'height';
export type GoalsFormValues = Record<GoalsField, string>;
export type GoalsFormErrors = Partial<Record<GoalsField | 'macros', string>>;

/** Parses a typed number, accepting a comma decimal mark. NaN when empty, negative or not a number. */
export const parseDecimal = (s: string): number => {
  const t = s.trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(t) ? parseFloat(t) : NaN;
};

const fmtWeight = (kg: number | undefined, unit: 'kg' | 'lbs') =>
  typeof kg === 'number' && kg > 0 ? String(kgToDisplay(kg, unit)) : '';

export const toGoalsForm = (g: UserGoals, unit: 'kg' | 'lbs'): GoalsFormValues => ({
  budget: String(g.dailyCalorieBudget || ''),
  protein: String(g.targetProtein ?? ''),
  carbs: String(g.targetCarbs ?? ''),
  fat: String(g.targetFat ?? ''),
  fiber: String(g.targetFiber ?? ''),
  water: String(g.waterGoalMl || ''),
  steps: String(g.stepGoal || ''),
  weight: fmtWeight(g.currentWeightKg, unit),
  target: fmtWeight(g.targetWeightKg, unit),
  height: g.heightCm ? String(Math.round(g.heightCm)) : '',
});

/** Daily water goal bounds in mL, shared by the goals form and the water goal modal */
export const WATER_GOAL_RANGE_ML: readonly [number, number] = [500, 6000];

const RANGES: Record<
  Exclude<GoalsField, 'weight' | 'target' | 'height' | 'budget'>,
  readonly [number, number]
> = {
  protein: [0, 400],
  carbs: [0, 900],
  fat: [0, 300],
  fiber: [0, 150],
  water: WATER_GOAL_RANGE_ML,
  steps: [500, 50000],
};

export interface ValidatedGoals {
  dailyCalorieBudget: number;
  targetProtein: number;
  targetCarbs: number;
  targetFat: number;
  targetFiber: number;
  waterGoalMl: number;
  stepGoal: number;
  currentWeightKg: number;
  targetWeightKg: number;
  heightCm?: number;
}

const MAX_BUDGET_KCAL = 6000;

/** Error text for a calorie budget, or undefined when it is allowed. */
const budgetError = (budget: number, floor: number): string | undefined => {
  if (Number.isNaN(budget)) return 'Enter a number';
  if (budget < floor) return `At least ${floor} kcal for safety`;
  if (budget > MAX_BUDGET_KCAL) return `At most ${MAX_BUDGET_KCAL} kcal`;
  return undefined;
};

/** Validates the Goals form; returns kg/cm values only when every field is valid. */
export function validateGoalsForm(
  v: GoalsFormValues,
  ctx: { unit: 'kg' | 'lbs'; gender?: string; age?: number }
): { errors: GoalsFormErrors; goals?: ValidatedGoals } {
  const errors: GoalsFormErrors = {};
  const n = {} as Record<GoalsField, number>;
  for (const key of Object.keys(v) as GoalsField[]) n[key] = parseDecimal(v[key]);

  const floor = calorieFloor(ctx.gender, ctx.age);
  const budgetMsg = budgetError(n.budget, floor);
  if (budgetMsg) errors.budget = budgetMsg;

  for (const [key, [lo, hi]] of Object.entries(RANGES) as [GoalsField, [number, number]][]) {
    if (Number.isNaN(n[key])) errors[key] = 'Enter a number';
    else if (n[key] < lo || n[key] > hi) errors[key] = `Between ${lo} and ${hi}`;
  }

  const toKg = (x: number) => displayToKg(x, ctx.unit);
  const [wLo, wHi] = ctx.unit === 'lbs' ? [66, 661] : [WEIGHT_KG_RANGE.min, WEIGHT_KG_RANGE.max];
  for (const key of ['weight', 'target'] as const) {
    if (Number.isNaN(n[key])) errors[key] = 'Enter a number';
    else if (n[key] < wLo || n[key] > wHi) errors[key] = `Between ${wLo} and ${wHi} ${ctx.unit}`;
  }

  // Height is optional; when given it must be in centimetres
  const hasHeight = v.height.trim() !== '';
  if (
    hasHeight &&
    (Number.isNaN(n.height) || n.height < HEIGHT_CM_RANGE.min || n.height > HEIGHT_CM_RANGE.max)
  ) {
    errors.height = `Enter height in cm (${HEIGHT_CM_RANGE.min}-${HEIGHT_CM_RANGE.max})`;
  }
  if (!errors.target && !errors.height && hasHeight) {
    const minKg = minSafeTargetKg(n.height);
    if (toKg(n.target) < minKg) {
      const shown = ctx.unit === 'lbs' ? Math.ceil(kgToDisplay(minKg, 'lbs')) : Math.ceil(minKg);
      errors.target = `Below a healthy weight for your height (min ${shown} ${ctx.unit})`;
    }
  }

  if (!errors.budget && !errors.protein && !errors.carbs && !errors.fat) {
    const macroTotal = Math.round(macroKcal({ protein: n.protein, carbs: n.carbs, fat: n.fat }));
    if (Math.abs(macroTotal - n.budget) > 50) {
      errors.macros = `Macros add up to ${macroTotal} kcal but the budget is ${Math.round(n.budget)} kcal`;
    }
  }

  if (Object.keys(errors).length > 0) return { errors };
  const round2 = (x: number) => Math.round(x * 100) / 100;
  return {
    errors,
    goals: {
      dailyCalorieBudget: Math.round(n.budget),
      targetProtein: Math.round(n.protein),
      targetCarbs: Math.round(n.carbs),
      targetFat: Math.round(n.fat),
      targetFiber: Math.round(n.fiber),
      waterGoalMl: Math.round(n.water),
      stepGoal: Math.round(n.steps),
      currentWeightKg: round2(toKg(n.weight)),
      targetWeightKg: round2(toKg(n.target)),
      ...(hasHeight ? { heightCm: Math.round(n.height) } : {}),
    },
  };
}

export interface PlanChangeTargets {
  dailyCalorieBudget: number;
  targetProtein: number;
  targetCarbs: number;
  targetFat: number;
}

/** Applies the Goals screen's calorie floor and macro ranges to a plan proposed by Ria. */
export function validatePlanChange(
  plan: { calories: number; protein: number; carbs: number; fat: number },
  ctx: { gender?: string; age?: number }
): { ok: true; goals: PlanChangeTargets } | { ok: false; errors: GoalsFormErrors } {
  const errors: GoalsFormErrors = {};
  const budgetMsg = budgetError(plan.calories, calorieFloor(ctx.gender, ctx.age));
  if (budgetMsg) errors.budget = budgetMsg;
  for (const key of ['protein', 'carbs', 'fat'] as const) {
    const [lo, hi] = RANGES[key];
    const value = plan[key];
    if (!Number.isFinite(value) || value < lo || value > hi)
      errors[key] = `Between ${lo} and ${hi}`;
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    goals: {
      dailyCalorieBudget: Math.round(plan.calories),
      targetProtein: Math.round(plan.protein),
      targetCarbs: Math.round(plan.carbs),
      targetFat: Math.round(plan.fat),
    },
  };
}
