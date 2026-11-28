import type { FoodItem, MealType } from '@/types';

/** The facts about the food catalog that screens read: which filter chips exist and what "Popular" means per meal. */

export type FoodCategory = FoodItem['category'];

/** Chip ids that are not catalog categories. */
export type SmartFilterId = 'popular' | 'recent' | 'yesterday' | 'all' | 'high_protein' | 'custom';

export type FoodFilterId = SmartFilterId | FoodCategory;

export interface FoodFilter {
  id: FoodFilterId;
  label: string;
}

export const DEFAULT_FOOD_FILTER: FoodFilterId = 'popular';

/** "High protein" keeps foods with at least this many grams of protein per serving. */
export const HIGH_PROTEIN_MIN_G = 8;

/** "Recent" looks back this many days (not counting the selected day). */
export const RECENT_DAYS = 7;

const COMMON_HEAD: FoodFilter[] = [
  { id: 'popular', label: 'Popular' },
  { id: 'recent', label: 'Recent' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'all', label: 'All' },
];
const HIGH_PROTEIN: FoodFilter = { id: 'high_protein', label: 'High protein' };
const MY_FOODS: FoodFilter = { id: 'custom', label: 'My foods' };

/** Meal-specific chips keep the list short for the slot the user is logging. */
export const MEAL_FILTERS: Readonly<Record<MealType, readonly FoodFilter[]>> = {
  breakfast: [
    ...COMMON_HEAD,
    { id: 'south_indian', label: 'South Indian' },
    { id: 'breads', label: 'Breads & toast' },
    HIGH_PROTEIN,
    MY_FOODS,
    { id: 'fruits', label: 'Fruits & nuts' },
  ],
  lunch: [
    ...COMMON_HEAD,
    { id: 'curries', label: 'Dals & curries' },
    { id: 'rice', label: 'Rice & grains' },
    { id: 'breads', label: 'Breads & rotis' },
    HIGH_PROTEIN,
    MY_FOODS,
  ],
  dinner: [
    ...COMMON_HEAD,
    { id: 'curries', label: 'Dals & curries' },
    { id: 'breads', label: 'Breads' },
    { id: 'south_indian', label: 'South Indian' },
    HIGH_PROTEIN,
    MY_FOODS,
  ],
  snacks: [
    ...COMMON_HEAD,
    { id: 'snacks', label: 'Snacks' },
    { id: 'fruits', label: 'Fruits & nuts' },
    HIGH_PROTEIN,
    MY_FOODS,
  ],
};

const SMART_FILTER_IDS: ReadonlySet<string> = new Set<SmartFilterId>([
  'popular',
  'recent',
  'yesterday',
  'all',
  'high_protein',
  'custom',
]);

/** True for the chips that are not catalog categories (Popular, Recent, ...). */
export function isSmartFilter(id: FoodFilterId): id is SmartFilterId {
  return SMART_FILTER_IDS.has(id);
}

/** Category for a meal whose chip list has no category chip. */
const FALLBACK_CATEGORY: FoodCategory = 'snacks';

/** The catalog category a new food belongs to when made from this meal (its first category chip). */
export function defaultCategoryForMeal(meal: MealType): FoodCategory {
  for (const chip of MEAL_FILTERS[meal]) {
    if (!isSmartFilter(chip.id)) return chip.id;
  }
  return FALLBACK_CATEGORY;
}

/** The catalog category behind a chip, or null for the smart chips (Popular, Recent, ...). */
export function categoryOfFilter(filter: FoodFilterId): FoodCategory | null {
  return isSmartFilter(filter) ? null : filter;
}

export interface PopularRule {
  /** Hand-picked foods; shown in this order when `ordered` */
  ids: readonly string[];
  /** Every food in these categories is popular too */
  categories: readonly FoodCategory[];
  ordered: boolean;
}

export const POPULAR_BY_MEAL: Readonly<Record<MealType, PopularRule>> = {
  breakfast: {
    ids: [
      'idli_steamed',
      'plain_dosa',
      'aloo_paratha',
      'bread_omelette',
      'upma',
      'ven_pongal',
      'poha',
      'apple_medium',
      'banana_medium',
      'raw_almonds',
    ],
    categories: [],
    ordered: true,
  },
  lunch: {
    ids: [
      'roti_chapati',
      'paneer_butter_masala',
      'chicken_curry',
      'chicken_biryani',
      'chole_rice',
      'rajma_chawal',
      'veg_thali',
      'curd_rice',
      'lemon_rice',
    ],
    categories: ['curries', 'rice'],
    ordered: false,
  },
  dinner: {
    ids: [
      'roti_chapati',
      'paratha',
      'paneer_butter_masala',
      'veg_thali',
      'chicken_curry',
      'idli_steamed',
      'moong_dal_khichdi',
      'curd_rice',
    ],
    categories: ['curries', 'breads'],
    ordered: false,
  },
  snacks: { ids: [], categories: ['snacks', 'fruits'], ordered: false },
};
