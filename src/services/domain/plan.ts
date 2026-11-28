/**
 * The calorie plan engine: Mifflin-St Jeor BMR, TDEE, goal and pace adjustment, macro, water and
 * step targets, plus the safety rules every calorie target must respect (floor, teen rule,
 * minimum healthy weight). Pure: no React.
 */
import { SHORT_MONTHS } from '@/utils/dateUtils';
import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';
import type { UserGoals } from '@/types';
import { ATWATER } from './nutritionMath';
import { resolveGoals } from './goals';

/** Sex as asked in onboarding. */
export type Sex = 'female' | 'male' | 'prefer_not_to_say';
/** Stored `gender` value: a Sex, or the legacy 'other' older accounts may carry. */
export type GenderType = Sex | 'other';
export type GoalType = 'lose_weight' | 'maintain' | 'gain_muscle';
export type Pace = 'gentle' | 'steady' | 'faster';
export type ActivityLevel = 'sedentary' | 'lightly_active' | 'moderately_active' | 'very_active';

export const STEP_GOALS: Record<ActivityLevel, number> = {
  sedentary: 6000,
  lightly_active: 8000,
  moderately_active: 10000,
  very_active: 12000,
};

/** Sex → stored gender value. An unset sex counts as male, as before. */
export const toGender = (sex?: Sex | null): GenderType => sex ?? 'male';

/** Gender used by plan, BMR and floor maths when a profile has none (averaged BMR). */
export const PLAN_GENDER_FALLBACK: GenderType = 'prefer_not_to_say';

/** Body weight and height a plan, a form or an AI card accepts. */
export const WEIGHT_KG_RANGE = { min: 30, max: 300 } as const;
export const HEIGHT_CM_RANGE = { min: 100, max: 250 } as const;

/** Kilocalories in one kilogram of body weight change. */
export const KCAL_PER_KG = 7700;

/** Teens are 13 to 17: they never get a deficit goal and have a higher calorie floor. */
export const TEEN_MIN_AGE = 13;
export const TEEN_MAX_AGE = 17;
export const isTeen = (age?: number | null): boolean =>
  typeof age === 'number' && age >= TEEN_MIN_AGE && age <= TEEN_MAX_AGE;

export const ADULT_AGE = 18;
export const isAdult = (age?: number | null): boolean =>
  typeof age === 'number' && age >= ADULT_AGE;

/** Lowest daily calorie target considered safe: 1200 female, 1500 male, 1350 otherwise, 1600 teens. */
export function calorieFloor(gender?: string | null, age?: number | null): number {
  if (isTeen(age)) return 1600;
  return gender === 'female' ? 1200 : gender === 'male' ? 1500 : 1350;
}

/** Daily water target: 35 ml per kg of body weight, at least 2000 ml. */
export function waterTargetMl(weightKg: number): number {
  return Math.max(2000, Math.round((weightKg * 35) / 100) * 100);
}

/** Maps a stored goal string ('lose', 'lose_weight', 'gain', ...) to a GoalType. */
export const toGoalType = (goal?: string | null): GoalType =>
  goal === 'lose' || goal === 'lose_weight'
    ? 'lose_weight'
    : goal === 'gain' || goal === 'gain_muscle'
      ? 'gain_muscle'
      : 'maintain';

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  lightly_active: 1.375,
  moderately_active: 1.55,
  very_active: 1.725,
};

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Sedentary',
  lightly_active: 'Lightly active',
  moderately_active: 'Moderately active',
  very_active: 'Very active',
};

/** Mifflin-St Jeor BMR in kcal/day; 'other' and 'prefer_not_to_say' use the midpoint constant. */
export function calculateBmr(p: {
  weightKg: number;
  heightCm: number;
  age: number;
  gender?: string | null;
}): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  const constant = p.gender === 'female' ? -161 : p.gender === 'male' ? 5 : -78;
  return Math.round(base + constant);
}

/** BMR times the activity multiplier (moderately active when unset). */
export function calculateTdee(bmr: number, activity: ActivityLevel = 'moderately_active'): number {
  return Math.round(bmr * (ACTIVITY_MULTIPLIERS[activity] || 1.55));
}

export interface UserBiometricsInput {
  age: number;
  gender: GenderType;
  sex?: Sex;
  heightCm: number;
  weightKg: number;
  targetWeightKg?: number;
  goal: GoalType;
  activityLevel?: ActivityLevel;
  pace?: Pace;
}

export interface CalculatedHealthPlan {
  bmr: number;
  tdee: number;
  dailyCalorieBudget: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  targetFiberG: number;
  targetWaterMl: number;
  stepGoal: number;
  estimatedWeeksToGoal?: number;
  goalDate?: string;
  /** Signed kg per week (negative = loss). Undefined for maintain. */
  weeklyChangeKg?: number;
  pace?: Pace;
  isAtSafeFloor?: boolean;
}

export interface AgePolicyResult {
  allowed: boolean;
  forceMaintain: boolean;
  message?: string;
}

/**
 * Calculates the minimum safe target weight (kg) at BMI 18.5 for a given height.
 */
export function minSafeTargetKg(heightCm: number): number {
  const heightM = Math.max(1, heightCm) / 100;
  const minKg = 18.5 * heightM * heightM;
  return Math.round(minKg * 10) / 10;
}

/**
 * Evaluates age policy:
 * - Under 13: block onboarding with a friendly message.
 * - 13 to 17: force goal to 'maintain' (skip weight-loss deficit).
 * - 18+: standard personalized calculations.
 */
export function evaluateAgePolicy(age: number): AgePolicyResult {
  if (age < 13) {
    return {
      allowed: false,
      forceMaintain: false,
      message: 'Nomzo is for ages 13 and up.',
    };
  }
  if (isTeen(age)) {
    return {
      allowed: true,
      forceMaintain: true,
      message:
        "Since you're still growing, I'll keep your plan at maintenance to support your energy.",
    };
  }
  return {
    allowed: true,
    forceMaintain: false,
  };
}

/**
 * Formats a target date from weeks into human-readable e.g. "14 Dec"
 * (year appended when it differs from fromDate's, e.g. "12 Mar 2027")
 */
export function calculateGoalDate(weeks: number, fromDate: Date = new Date()): string {
  const target = new Date(fromDate.getTime() + weeks * 7 * 24 * 60 * 60 * 1000);
  const day = target.getDate();
  const base = `${day} ${SHORT_MONTHS[target.getMonth()]}`;
  return target.getFullYear() === fromDate.getFullYear() ? base : `${base} ${target.getFullYear()}`;
}

/**
 * Calculates scientifically grounded BMR, TDEE, Calorie Budget, and Macronutrient targets
 * based on the validated Mifflin-St Jeor formula and pace parameters.
 */
export function calculateHealthPlan(input: UserBiometricsInput): CalculatedHealthPlan {
  const agePolicy = evaluateAgePolicy(input.age || BIOMETRIC_DEFAULTS.age);
  const age = Math.max(13, Math.min(100, input.age || BIOMETRIC_DEFAULTS.age));
  const weight = Math.max(
    WEIGHT_KG_RANGE.min,
    Math.min(WEIGHT_KG_RANGE.max, input.weightKg || BIOMETRIC_DEFAULTS.currentWeightKg)
  );
  const height = Math.max(
    HEIGHT_CM_RANGE.min,
    Math.min(HEIGHT_CM_RANGE.max, input.heightCm || BIOMETRIC_DEFAULTS.heightCm)
  );
  const gender = input.gender || PLAN_GENDER_FALLBACK;
  let goal = input.goal || 'maintain';
  const pace = input.pace || 'steady';
  const activity = input.activityLevel || 'moderately_active';

  // Age 13-17 safety guardrail: force maintain goal
  if (agePolicy.forceMaintain && goal === 'lose_weight') {
    goal = 'maintain';
  }
  // A lose goal at or above today's weight means no deficit.
  if (
    goal === 'lose_weight' &&
    input.targetWeightKg !== undefined &&
    input.targetWeightKg >= weight
  ) {
    goal = 'maintain';
  }

  const bmr = calculateBmr({ weightKg: weight, heightCm: height, age, gender });

  const tdee = calculateTdee(bmr, activity);

  // 3. Goal & Pace Adjustment
  let dailyCalorieBudget = tdee;
  if (goal === 'lose_weight') {
    // Deficit of TDEE: gentle 10%, steady 20%, faster 25%
    const deficitRate = pace === 'gentle' ? 0.1 : pace === 'faster' ? 0.25 : 0.2;
    dailyCalorieBudget = Math.round(tdee * (1 - deficitRate));
  } else if (goal === 'gain_muscle') {
    // Lean surplus: gentle +150, steady +300, faster +450 kcal
    const surplusKcal = pace === 'gentle' ? 150 : pace === 'faster' ? 450 : 300;
    dailyCalorieBudget = Math.round(tdee + surplusKcal);
  }

  // Safety floor by sex and age (see calorieFloor)
  const safeFloor = calorieFloor(gender, age);
  const isAtSafeFloor = dailyCalorieBudget < safeFloor;
  dailyCalorieBudget = Math.max(safeFloor, dailyCalorieBudget);

  // 4. Macronutrient Gram Targets
  // Protein: 1.8g/kg for weight loss / maintenance, 2.2g/kg for muscle gain
  const proteinFactor = goal === 'gain_muscle' ? 2.2 : 1.8;
  const targetProteinG = Math.round(weight * proteinFactor);
  const proteinKcal = targetProteinG * ATWATER.protein;

  // Fat: 28% of total daily calories (9 kcal/g)
  const fatKcal = Math.round(dailyCalorieBudget * 0.28);
  const targetFatG = Math.round(fatKcal / ATWATER.fat);

  // Carbs: Remaining calories (4 kcal/g)
  const remainingKcal = Math.max(0, dailyCalorieBudget - proteinKcal - targetFatG * ATWATER.fat);
  const targetCarbsG = Math.round(remainingKcal / ATWATER.carbs);

  // Fiber: 14g per 1000 kcal
  const targetFiberG = Math.round((dailyCalorieBudget / 1000) * 14);

  // 5. Daily Water Intake (35 mL per kg body weight, rounded to nearest 100 mL)
  const targetWaterMl = waterTargetMl(weight);

  const stepGoal = STEP_GOALS[activity] || BIOMETRIC_DEFAULTS.stepGoal;

  let estimatedWeeksToGoal: number | undefined;
  let goalDate: string | undefined;
  let weeklyChangeKg: number | undefined;

  if (goal === 'lose_weight') {
    // Weekly loss from the budget after the floor
    const actualDeficit = tdee - dailyCalorieBudget;
    if (actualDeficit > 0) weeklyChangeKg = -((actualDeficit * 7) / KCAL_PER_KG);
  } else if (goal === 'gain_muscle') {
    // Gain: fixed rates 0.15 / 0.25 / 0.35 kg per week
    weeklyChangeKg = pace === 'gentle' ? 0.15 : pace === 'faster' ? 0.35 : 0.25;
  }

  if (weeklyChangeKg !== undefined) {
    if (input.targetWeightKg && input.targetWeightKg !== weight) {
      const diffKg = Math.abs(weight - input.targetWeightKg);
      estimatedWeeksToGoal = Math.max(1, Math.round(diffKg / Math.abs(weeklyChangeKg)));
      goalDate = calculateGoalDate(estimatedWeeksToGoal);
    }
    weeklyChangeKg = Math.round(weeklyChangeKg * 100) / 100;
  }

  return {
    bmr,
    tdee,
    dailyCalorieBudget,
    targetProteinG,
    targetCarbsG,
    targetFatG,
    targetFiberG,
    targetWaterMl,
    stepGoal,
    estimatedWeeksToGoal,
    goalDate,
    weeklyChangeKg,
    pace,
    isAtSafeFloor,
  };
}

/**
 * Returns preview plans for all three paces ('gentle', 'steady', 'faster') in one call.
 * The pace step shows these side by side.
 */
export function previewPlans(input: UserBiometricsInput): Record<Pace, CalculatedHealthPlan> {
  return {
    gentle: calculateHealthPlan({ ...input, pace: 'gentle' }),
    steady: calculateHealthPlan({ ...input, pace: 'steady' }),
    faster: calculateHealthPlan({ ...input, pace: 'faster' }),
  };
}

/** The user's plan for a goal, from their stored biometrics (same formula as onboarding). */
export function planFor(
  goals: Partial<UserGoals>,
  goal: GoalType = toGoalType(goals.goal)
): CalculatedHealthPlan {
  const g = resolveGoals(goals);
  return calculateHealthPlan({
    age: g.age,
    gender: (goals.gender || PLAN_GENDER_FALLBACK) as GenderType,
    heightCm: g.heightCm,
    weightKg: g.currentWeightKg,
    targetWeightKg: goals.targetWeightKg,
    goal,
    activityLevel: g.activityLevel,
    pace: g.pace,
  });
}

/** The plan targets that become goals; a CalculatedHealthPlan satisfies it. */
export interface PlanTargets {
  dailyCalorieBudget: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  targetFiberG?: number;
  targetWaterMl: number;
  stepGoal: number;
}

/** The answers a goals record keeps besides the plan targets. */
export interface PlanBiometrics {
  age: number;
  sex?: Sex;
  heightCm: number;
  weightKg: number;
  targetWeightKg?: number;
  goal?: string;
  activityLevel?: ActivityLevel;
  pace?: Pace;
  weightUnit?: 'kg' | 'lbs';
}

/** The one mapping from an onboarding plan to stored goals (everything but the display name). */
export function planToGoals(
  plan: PlanTargets,
  biometrics: PlanBiometrics
): Omit<UserGoals, 'name'> {
  return {
    dailyCalorieBudget: plan.dailyCalorieBudget,
    targetProtein: plan.targetProteinG,
    targetCarbs: plan.targetCarbsG,
    targetFat: plan.targetFatG,
    targetFiber: plan.targetFiberG || BIOMETRIC_DEFAULTS.targetFiber,
    waterGoalMl: plan.targetWaterMl,
    stepGoal: plan.stepGoal,
    currentWeightKg: biometrics.weightKg,
    startWeightKg: biometrics.weightKg,
    targetWeightKg: biometrics.targetWeightKg || biometrics.weightKg,
    heightCm: biometrics.heightCm,
    age: biometrics.age,
    gender: toGender(biometrics.sex),
    goal: biometrics.goal || 'maintain',
    ...(biometrics.activityLevel ? { activityLevel: biometrics.activityLevel } : {}),
    ...(biometrics.pace ? { pace: biometrics.pace } : {}),
    weightUnit: biometrics.weightUnit || 'kg',
    streakDays: 1,
  };
}
