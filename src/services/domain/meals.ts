/**
 * The four meal slots: order, labels, icons, calorie share, the time-of-day rule and the
 * vocabulary normaliser. Pure: no React. The persisted slot value for snacks is 'snacks'.
 */
import type { MealType } from '@/types';

export type { MealType };

export interface MealDef {
  id: MealType;
  label: string;
  /** Singular wording used inside Ria cards ("Snack") */
  slotLabel: string;
  /** Ionicons glyph for slot switchers */
  icon: 'partly-sunny-outline' | 'sunny-outline' | 'cafe-outline' | 'moon-outline';
  /** Emoji shown while the slot photo is unavailable */
  emoji: string;
  /** Default share of the day's calorie allowance this meal aims for */
  share: number;
}

/** Meals in switcher order: breakfast, lunch, snacks, dinner. */
export const MEALS: readonly MealDef[] = [
  {
    id: 'breakfast',
    label: 'Breakfast',
    slotLabel: 'Breakfast',
    icon: 'partly-sunny-outline',
    emoji: '🍳',
    share: 0.25,
  },
  {
    id: 'lunch',
    label: 'Lunch',
    slotLabel: 'Lunch',
    icon: 'sunny-outline',
    emoji: '🥗',
    share: 0.35,
  },
  {
    id: 'snacks',
    label: 'Snacks',
    slotLabel: 'Snack',
    icon: 'cafe-outline',
    emoji: '🍎',
    share: 0.12,
  },
  {
    id: 'dinner',
    label: 'Dinner',
    slotLabel: 'Dinner',
    icon: 'moon-outline',
    emoji: '🍲',
    share: 0.28,
  },
];

export const MEAL_BY_ID: Readonly<Record<MealType, MealDef>> = {
  breakfast: MEALS[0],
  lunch: MEALS[1],
  snacks: MEALS[2],
  dinner: MEALS[3],
};

/** Slot used when nothing says which meal the user is logging. */
export const DEFAULT_MEAL: MealType = 'lunch';

/**
 * Meal slot for a local hour of the day (0-23):
 * 04:00-10:59 breakfast, 11:00-15:59 lunch, 16:00-18:59 snacks, 19:00-03:59 dinner.
 */
export function mealForHour(hour: number): MealType {
  if (hour >= 4 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 16) return 'lunch';
  if (hour >= 16 && hour < 19) return 'snacks';
  return 'dinner';
}

/**
 * Normalises any slot wording ('snack', 'Snacks', 'Breakfast!', ...) to a MealType.
 * Returns `fallback` for anything unrecognised.
 */
export function toMealType(raw: unknown, fallback: MealType = DEFAULT_MEAL): MealType {
  const s = String(raw ?? '')
    .toLowerCase()
    .trim();
  if (s.startsWith('break')) return 'breakfast';
  if (s.startsWith('lunch')) return 'lunch';
  if (s.startsWith('snack')) return 'snacks';
  if (s.startsWith('din')) return 'dinner';
  return fallback;
}

export function mealLabel(meal: MealType): string {
  return MEAL_BY_ID[meal].label;
}

/** Label for a slot value from any source ('snack' and 'snacks' both read "Snack"). */
export function slotLabel(slot: string): string {
  return MEAL_BY_ID[toMealType(slot)].slotLabel;
}

/** Calorie target for one meal from the day's allowance (budget + burned). */
export function mealTarget(allowanceKcal: number, meal: MealType): number {
  return Math.round(Math.max(0, allowanceKcal) * MEAL_BY_ID[meal].share);
}
