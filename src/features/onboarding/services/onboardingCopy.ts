/** Wording and selection rules for the onboarding screens. Pure: no React. */
import {
  STEP_GOALS,
  type ActivityLevel,
  type CalculatedHealthPlan,
  type GoalType,
  type Pace,
} from '@/services/domain/plan';
import { mealTarget } from '@/services/domain/meals';
import { kgFactor } from '@/utils/units';
import type { FoodStyle, Struggle } from './onboarding.types';

export const ACTIVITY_TITLES: Record<ActivityLevel, string> = {
  sedentary: 'Mostly sitting',
  lightly_active: 'Lightly active',
  moderately_active: 'Moderately active',
  very_active: 'Very active',
};

export const NBSP = ' ';

export const MAX_STRUGGLE_PICKS = 3;

const ACTIVITY_REPLY_LEAD: Record<ActivityLevel, string> = {
  sedentary: 'No judgement, most desk jobs look like this.',
  lightly_active: 'A good base to build on.',
  moderately_active: 'Solid routine.',
  very_active: 'I’ll make sure you eat enough to fuel that.',
};

export const activityReply = (level: ActivityLevel): string =>
  `${ACTIVITY_REPLY_LEAD[level]} Your step goal starts at ${STEP_GOALS[level].toLocaleString('en-US')}.`;

const FOOD_STYLE_REPLY_LEAD: Record<FoodStyle, string> = {
  vegetarian: 'Dal, paneer, curd and chana will carry most of your protein.',
  eggetarian: 'Eggs make protein easy: two give you about 12\u00A0g.',
  non_veg: 'Chicken, fish and eggs give you plenty of easy protein.',
  vegan: 'Dal, tofu, soy and peanuts will carry your protein.',
  no_preference: 'Got it, you’ll see a mix of everything.',
};

export const foodStyleReply = (style: FoodStyle, skipsBreakfast: boolean | null): string =>
  skipsBreakfast === true
    ? `${FOOD_STYLE_REPLY_LEAD[style]} No breakfast reminder, then.`
    : FOOD_STYLE_REPLY_LEAD[style];

const LOSE_REPLY: Record<Pace, string> = {
  gentle: 'Small changes, less hunger. Great if strict diets haven’t stuck before.',
  steady: 'The sweet spot for most people: real progress without feeling deprived.',
  faster: 'Doable, but expect more hunger. You can slow down anytime in Goals.',
};

const GAIN_REPLY: Record<Pace, string> = {
  gentle: 'Leaner gains, more slowly. Good if you want to stay sharp.',
  steady: 'A good balance: steady muscle with little extra fat.',
  faster: 'Quicker gains, with a bit more fat along the way. Pair it with training.',
};

export const paceReply = (goal: GoalType, pace: Pace): string =>
  (goal === 'gain_muscle' ? GAIN_REPLY : LOSE_REPLY)[pace];

export function planGoalLine(
  plan: CalculatedHealthPlan,
  opts: { weightUnit: 'kg' | 'lbs'; targetWeightKg?: number; weightKg?: number }
): string | null {
  const factor = kgFactor(opts.weightUnit);
  const unit = opts.weightUnit === 'lbs' ? 'lb' : 'kg';
  const weekly = plan.weeklyChangeKg;
  if (weekly === undefined) {
    return opts.weightKg ? `Staying at ${Math.round(opts.weightKg * factor)} ${unit}` : null;
  }
  if (weekly < 0 && opts.targetWeightKg && plan.goalDate) {
    return `${Math.round(opts.targetWeightKg * factor)} ${unit} by ${plan.goalDate}`;
  }
  const x = (Math.round(Math.abs(weekly) * factor * 10) / 10).toFixed(1);
  return `${weekly < 0 ? 'Losing' : 'Gaining'} ${x} ${unit} a week`;
}

export function planRiaLine(struggle: Struggle | undefined, plan: CalculatedHealthPlan): string {
  switch (struggle) {
    case 'portions':
      return 'Log in everyday servings, like 2 rotis or 1 katori dal, and I’ll do the maths. No scale needed.';
    case 'protein':
      return `Your protein target is ${plan.targetProteinG}${NBSP}g. Today shows how close you are after every meal.`;
    case 'consistency':
      return 'Small and steady wins. Turn on reminders next and I’ll nudge you around your meal times.';
    case 'home_cooked':
      return 'Dal, poha, roti and khichdi are already in the food list. Add your own recipe once and reuse it.';
    case 'eating_out':
      return 'Search restaurant dishes by name. With a Gemini key, I can estimate a plate from a photo too.';
    case 'late_snacking':
      return `About ${mealTarget(plan.dailyCalorieBudget, 'snacks')}${NBSP}kcal of your day is set aside for snacks. Plan it, and late nights won’t surprise you.`;
    default:
      return 'No pressure. Log one meal today and we’ll learn from there.';
  }
}

/** Pure selection rules; pick order is kept (first pick = main struggle). */
export function toggleStruggleSelection(prev: Struggle[], id: Struggle): Struggle[] {
  if (prev.includes(id)) return prev.filter(s => s !== id);
  if (id === 'not_sure') return ['not_sure'];
  const base = prev.filter(s => s !== 'not_sure');
  if (base.length >= MAX_STRUGGLE_PICKS) return prev;
  return [...base, id];
}

export const riaTargetMessage = (goal: GoalType, currentKg: number, targetKg: number) => {
  if (goal === 'gain_muscle') {
    return 'Slow and steady works best for muscle. I’ll pair this with a protein target.';
  }
  return (currentKg - targetKg) / currentKg <= 0.1
    ? 'A realistic goal. Even 5% can make a real difference to how you feel.'
    : 'A big goal, and you can get there. We’ll take it a week at a time.';
};
