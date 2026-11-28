/** What the wizard has collected so far, and the shapes it hands on. Pure: no React. */
import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';
import {
  toGender,
  type ActivityLevel,
  type CalculatedHealthPlan,
  type GoalType,
  type Pace,
  type Sex,
  type UserBiometricsInput,
} from '@/services/domain/plan';
import type { HeightUnit, WeightUnit } from '@/utils/units';
import type { FoodStyle, GoalIntent, StepContext, Struggle } from './onboarding.types';

export interface MealTimes {
  breakfast: string;
  lunch: string;
  dinner: string;
}

export interface OnboardingAnswers {
  name: string;
  goal: GoalType;
  goalIntent: GoalIntent;
  struggles: Struggle[];
  sex: Sex;
  age: number;
  heightCm: number;
  heightUnit: HeightUnit;
  weightKg: number;
  weightUnit: WeightUnit;
  targetWeightKg?: number;
  activityLevel: ActivityLevel;
  pace: Pace;
  foodStyle: FoodStyle;
  mealTimes: MealTimes;
  skipsBreakfast: boolean;
  snacks: boolean;
}

export interface OnboardingCompleteData {
  biometrics: UserBiometricsInput & {
    weightUnit?: WeightUnit;
    heightUnit?: HeightUnit;
    name?: string;
    goalIntent?: GoalIntent;
    struggles?: Struggle[];
    foodStyle?: FoodStyle;
    mealTimes?: MealTimes;
    skipsBreakfast?: boolean;
    snacks?: boolean;
  };
  plan: CalculatedHealthPlan;
}

/** What the caller already knows before the first question. */
export type InitialBiometrics = Partial<
  Pick<
    OnboardingAnswers,
    | 'name'
    | 'sex'
    | 'age'
    | 'heightCm'
    | 'heightUnit'
    | 'weightKg'
    | 'weightUnit'
    | 'targetWeightKg'
    | 'activityLevel'
    | 'pace'
    | 'goal'
  >
>;

export const DEFAULT_MEAL_TIMES: MealTimes = {
  breakfast: '08:30',
  lunch: '13:00',
  dinner: '20:00',
};

export const initialAnswers = (initial?: InitialBiometrics): OnboardingAnswers => ({
  name: initial?.name ?? '',
  goal: initial?.goal ?? 'lose_weight',
  goalIntent: 'lose',
  struggles: [],
  sex: initial?.sex ?? 'female',
  age: initial?.age ?? ONBOARDING_START_AGE,
  heightCm: initial?.heightCm ?? NEUTRAL_START_HEIGHT_CM,
  heightUnit: initial?.heightUnit ?? 'cm',
  weightKg: initial?.weightKg ?? BIOMETRIC_DEFAULTS.currentWeightKg,
  weightUnit: initial?.weightUnit ?? 'kg',
  targetWeightKg: initial?.targetWeightKg,
  activityLevel: initial?.activityLevel ?? 'moderately_active',
  pace: initial?.pace ?? 'steady',
  foodStyle: 'no_preference',
  mealTimes: DEFAULT_MEAL_TIMES,
  skipsBreakfast: false,
  snacks: true,
});

export const toBiometricsInput = (a: OnboardingAnswers): UserBiometricsInput => ({
  age: a.age,
  sex: a.sex,
  gender: toGender(a.sex),
  heightCm: a.heightCm,
  weightKg: a.weightKg,
  targetWeightKg: a.targetWeightKg,
  goal: a.goal,
  activityLevel: a.activityLevel,
  pace: a.pace,
});

export const toStepContext = (a: OnboardingAnswers): StepContext => ({
  goal: a.goal,
  goalIntent: a.goalIntent,
  age: a.age,
  weightKg: a.weightKg,
  targetWeightKg: a.targetWeightKg,
});

export const buildCompleteData = (
  a: OnboardingAnswers,
  plan: CalculatedHealthPlan
): OnboardingCompleteData => ({
  biometrics: {
    ...toBiometricsInput(a),
    weightUnit: a.weightUnit,
    heightUnit: a.heightUnit,
    name: a.name,
    goalIntent: a.goalIntent,
    struggles: a.struggles,
    foodStyle: a.foodStyle,
    mealTimes: a.mealTimes,
    skipsBreakfast: a.skipsBreakfast,
    snacks: a.snacks,
  },
  plan,
});

// Wheel start values before the user picks a sex or age.
export const ONBOARDING_START_AGE = 25;
const NEUTRAL_START_HEIGHT_CM = 170;
// Rough adult-average starting heights for the wheel until the user picks one.
const AVG_HEIGHT_CM_FEMALE = 162;
const AVG_HEIGHT_CM_MALE = 176;
// The weight wheel starts at the weight giving this BMI for the chosen height.
const TYPICAL_BMI = 24;

export const defaultHeightCm = (sex: Sex): number => {
  if (sex === 'female') return AVG_HEIGHT_CM_FEMALE;
  if (sex === 'male') return AVG_HEIGHT_CM_MALE;
  return NEUTRAL_START_HEIGHT_CM;
};

export const defaultWeightKg = (heightCm: number): number =>
  Math.round(TYPICAL_BMI * (heightCm / 100) ** 2);
