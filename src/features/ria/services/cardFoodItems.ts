import type { FoodItem } from '@/types';
import type { MealCardItem, SuggestionOption } from '@/services/ai/types/ai.types';

const LOGGED_FOOD_ICON = '🍱';

const newId = (prefix: string) =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

/**
 * The catalog entry for a meal-card item. Its kcal and macros are totals for `qty`, so the caller
 * logs one serving of it (TD-H1).
 */
export function mealCardItemToFoodItem(item: MealCardItem): FoodItem {
  return {
    id: item.id || newId('food'),
    name: item.name,
    category: 'snacks',
    categoryLabel: 'Logged Meal',
    servingUnit: `${item.qty} ${item.unit || 'portion'}`,
    defaultServingSize: 1,
    calories: item.kcal,
    carbs: item.carbs,
    protein: item.protein,
    fat: item.fat,
    fiber: 0,
    icon: LOGGED_FOOD_ICON,
  };
}

export function suggestionToFoodItem(option: SuggestionOption): FoodItem {
  return {
    id: newId('opt'),
    name: option.name,
    category: 'snacks',
    categoryLabel: 'Suggestion',
    servingUnit: option.portion || 'portion',
    defaultServingSize: 1,
    calories: option.kcal,
    carbs: option.carbs,
    protein: option.protein,
    fat: option.fat,
    fiber: 0,
    icon: LOGGED_FOOD_ICON,
  };
}
