import type { GoalType } from '@/services/domain/plan';

export type GoalIntent = 'lose' | 'maintain' | 'build' | 'understand';
export type FoodStyle = 'vegetarian' | 'eggetarian' | 'non_veg' | 'vegan' | 'no_preference';
export type Struggle =
  | 'home_cooked'
  | 'portions'
  | 'eating_out'
  | 'consistency'
  | 'protein'
  | 'late_snacking'
  | 'not_sure';

export type OnboardingStep =
  | 'name'
  | 'goal'
  | 'struggles'
  | 'about_you'
  | 'height'
  | 'weight'
  | 'target_weight'
  | 'activity'
  | 'pace'
  | 'food_style'
  | 'building_plan'
  | 'plan'
  | 'save_plan'
  | 'paywall'
  | 'permissions';

/** The answers that decide which steps are asked. */
export interface StepContext {
  goal: GoalType;
  goalIntent: GoalIntent;
  age: number;
  weightKg: number;
  targetWeightKg?: number;
}
