import type { DailyLog, FoodItem, LoggedMealItem, MealType } from '@/types';
import {
  HIGH_PROTEIN_MIN_G,
  POPULAR_BY_MEAL,
  RECENT_DAYS,
  type FoodFilterId,
} from '@/data/foodCatalog';
import { FULL_DAY_NAMES, SHORT_MONTHS, parseDateString, shiftDateClamped } from '@/utils/dateUtils';

export const CUSTOM_FOOD_ICON = '🍱';

type LogsByDate = Readonly<Record<string, Pick<DailyLog, 'meals'> | undefined>>;

const daysBefore = (date: string, days: number): string => shiftDateClamped(date, -days, date);

/** What was logged for `meal` on the day before `date`. */
export function mealItemsOnPreviousDay(
  logs: LogsByDate,
  date: string | null | undefined,
  meal: MealType
): LoggedMealItem[] {
  if (!date) return [];
  const log = logs[daysBefore(date, 1)];
  return Array.isArray(log?.meals) ? log.meals.filter(m => m.mealType === meal) : [];
}

/** Ids of foods logged for `meal` in the RECENT_DAYS days before `date`. */
export function recentFoodIds(logs: LogsByDate, date: string, meal: MealType): Set<string> {
  const ids = new Set<string>();
  for (let i = 1; i <= RECENT_DAYS; i++) {
    logs[daysBefore(date, i)]?.meals
      ?.filter(m => m.mealType === meal)
      .forEach(m => ids.add(m.foodId));
  }
  return ids;
}

/** Ids of foods logged in any meal in the RECENT_DAYS days before `date`. */
export function recentFoodIdsAnyMeal(logs: LogsByDate, date: string): Set<string> {
  const ids = new Set<string>();
  for (let i = 1; i <= RECENT_DAYS; i++) {
    logs[daysBefore(date, i)]?.meals?.forEach(m => ids.add(m.foodId));
  }
  return ids;
}

function popularFoods(foods: readonly FoodItem[], meal: MealType): FoodItem[] {
  const rule = POPULAR_BY_MEAL[meal];
  const picked = foods.filter(f => rule.ids.includes(f.id) || rule.categories.includes(f.category));
  return rule.ordered
    ? picked.sort((a, b) => rule.ids.indexOf(a.id) - rule.ids.indexOf(b.id))
    : picked;
}

export interface FoodListQuery {
  foods: readonly FoodItem[];
  query: string;
  filter: FoodFilterId;
  meal: MealType;
  logs: LogsByDate;
  /** The day being logged; Recent and Yesterday are empty without it */
  selectedDate: string | null | undefined;
}

/** The foods to list: a text search over name and category, otherwise the chosen chip. */
export function filterFoods({
  foods,
  query,
  filter,
  meal,
  logs,
  selectedDate,
}: FoodListQuery): FoodItem[] {
  const q = query.trim().toLowerCase();
  if (q) {
    return foods.filter(
      f => f.name.toLowerCase().includes(q) || f.categoryLabel.toLowerCase().includes(q)
    );
  }

  switch (filter) {
    case 'yesterday': {
      const ids = mealItemsOnPreviousDay(logs, selectedDate, meal).map(m => m.foodId);
      return foods.filter(f => ids.includes(f.id));
    }
    case 'recent': {
      if (!selectedDate) return [];
      // Anything logged lately, whichever meal; this meal's foods come first
      const forMeal = recentFoodIds(logs, selectedDate, meal);
      const anyMeal = recentFoodIdsAnyMeal(logs, selectedDate);
      const pick = (f: FoodItem) => anyMeal.has(f.id);
      const slotFirst = foods.filter(f => pick(f) && forMeal.has(f.id));
      return [...slotFirst, ...foods.filter(f => pick(f) && !forMeal.has(f.id))];
    }
    case 'popular':
      return popularFoods(foods, meal);
    case 'all':
      return [...foods];
    case 'custom':
      return foods.filter(f => f.isCustom);
    case 'high_protein':
      return foods.filter(f => f.protein >= HIGH_PROTEIN_MIN_G);
    default:
      return foods.filter(f => f.category === filter);
  }
}

/** Total quantity logged per food id in a meal. */
export function loggedQuantities(
  items: readonly LoggedMealItem[] | undefined
): Map<string, number> {
  const map = new Map<string, number>();
  (items ?? []).forEach(m => map.set(m.foodId, (map.get(m.foodId) || 0) + m.quantity));
  return map;
}

/**
 * A catalog food to re-log a past meal row: the live catalog entry when it still exists,
 * otherwise rebuilt from the row's per-quantity values.
 */
export function foodFromLoggedItem(item: LoggedMealItem, catalog: readonly FoodItem[]): FoodItem {
  const existing = catalog.find(f => f.id === item.foodId);
  if (existing) return existing;
  const qty = item.quantity || 1;
  return {
    id: item.foodId,
    name: item.name,
    category: 'snacks',
    categoryLabel: 'Meal Item',
    servingUnit: item.servingUnit,
    defaultServingSize: 1,
    calories: Math.round(item.calories / qty),
    protein: (item.protein || 0) / qty,
    carbs: (item.carbs || 0) / qty,
    fat: (item.fat || 0) / qty,
    fiber: 0,
    icon: CUSTOM_FOOD_ICON,
  };
}

export interface CustomFoodForm {
  name: string;
  unit: string;
  calories: string;
  carbs: string;
  protein: string;
  fat: string;
  fiber: string;
  photoUri: string | null;
}

export function customFoodCalories(form: Pick<CustomFoodForm, 'calories'>): number {
  return parseInt(form.calories, 10);
}

/** A custom food needs a name and a positive calorie count. */
export function canSaveCustomFood(form: Pick<CustomFoodForm, 'name' | 'calories'>): boolean {
  return form.name.trim().length > 0 && customFoodCalories(form) > 0;
}

/** The food to save for the form, filed under `category`. */
export function buildCustomFood(
  form: CustomFoodForm,
  category: FoodItem['category']
): Omit<FoodItem, 'id'> {
  return {
    name: form.name.trim(),
    category,
    categoryLabel: 'Custom',
    servingUnit: form.unit.trim() || 'serving',
    defaultServingSize: 1,
    calories: customFoodCalories(form),
    carbs: parseFloat(form.carbs) || 0,
    protein: parseFloat(form.protein) || 0,
    fat: parseFloat(form.fat) || 0,
    fiber: parseFloat(form.fiber) || 0,
    icon: CUSTOM_FOOD_ICON,
    imageUrl: form.photoUri || undefined,
  };
}

/** Header label of the logging screens: "Monday, 5 Nov". */
export function logDayLabel(date: string): string {
  const d = parseDateString(date);
  return `${FULL_DAY_NAMES[d.getDay()]}, ${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
}
