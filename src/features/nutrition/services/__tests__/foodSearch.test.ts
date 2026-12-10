import type { FoodItem, LoggedMealItem } from '@/types';
import { MEAL_FILTERS, categoryOfFilter, defaultCategoryForMeal } from '@/data/foodCatalog';
import {
  buildCustomFood,
  canSaveCustomFood,
  filterFoods,
  foodFromLoggedItem,
  logDayLabel,
  loggedQuantities,
  mealItemsOnPreviousDay,
  recentFoodIds,
  type CustomFoodForm,
  type FoodListQuery,
} from '../foodSearch';

const food = (over: Partial<FoodItem> & { id: string }): FoodItem => ({
  name: over.id,
  category: 'snacks',
  categoryLabel: 'Snacks',
  servingUnit: 'piece',
  defaultServingSize: 1,
  calories: 100,
  protein: 2,
  carbs: 10,
  fat: 3,
  fiber: 1,
  ...over,
});

const logged = (
  foodId: string,
  mealType: LoggedMealItem['mealType'],
  quantity = 1
): LoggedMealItem => ({
  id: `l_${foodId}`,
  foodId,
  name: foodId,
  mealType,
  servingUnit: 'piece',
  quantity,
  calories: 200,
  carbs: 20,
  protein: 4,
  fat: 6,
  fiber: 0,
  loggedAt: '2026-01-01T00:00:00.000Z',
});

const foods: FoodItem[] = [
  food({
    id: 'idli_steamed',
    name: 'Idli',
    category: 'south_indian',
    categoryLabel: 'South Indian',
  }),
  food({ id: 'poha', name: 'Poha', category: 'rice', categoryLabel: 'Rice' }),
  food({ id: 'plain_dosa', name: 'Dosa', category: 'south_indian', protein: 9 }),
  food({ id: 'dal', name: 'Dal tadka', category: 'curries', categoryLabel: 'Curries' }),
  food({ id: 'apple', name: 'Apple', category: 'fruits', categoryLabel: 'Fruits' }),
  food({ id: 'mine', name: 'My bowl', category: 'snacks', isCustom: true }),
];

const base: FoodListQuery = {
  foods,
  query: '',
  filter: 'popular',
  meal: 'breakfast',
  logs: {},
  selectedDate: '2026-03-10',
};
const ids = (list: FoodItem[]) => list.map(f => f.id);

describe('filterFoods', () => {
  it('searches name and category label, ignoring the chip', () => {
    expect(ids(filterFoods({ ...base, query: ' idli ', filter: 'custom' }))).toEqual([
      'idli_steamed',
    ]);
    expect(ids(filterFoods({ ...base, query: 'curries' }))).toEqual(['dal']);
  });

  it('lists breakfast popular foods in the hand-picked order', () => {
    expect(ids(filterFoods(base))).toEqual(['idli_steamed', 'plain_dosa', 'poha']);
  });

  it('adds whole categories to lunch and snack popular lists', () => {
    expect(ids(filterFoods({ ...base, meal: 'lunch' }))).toContain('dal');
    expect(ids(filterFoods({ ...base, meal: 'snacks' }))).toEqual(['apple', 'mine']);
  });

  it('filters by category, custom and high protein', () => {
    expect(ids(filterFoods({ ...base, filter: 'south_indian' }))).toEqual([
      'idli_steamed',
      'plain_dosa',
    ]);
    expect(ids(filterFoods({ ...base, filter: 'custom' }))).toEqual(['mine']);
    expect(ids(filterFoods({ ...base, filter: 'high_protein' }))).toEqual(['plain_dosa']);
    expect(filterFoods({ ...base, filter: 'all' })).toHaveLength(foods.length);
  });

  it('uses the same meal from yesterday and the last 7 days', () => {
    const logs = {
      '2026-03-09': { meals: [logged('dal', 'breakfast'), logged('apple', 'lunch')] },
      '2026-03-04': { meals: [logged('poha', 'breakfast')] },
      '2026-03-02': { meals: [logged('idli_steamed', 'breakfast')] },
    };
    expect(ids(filterFoods({ ...base, logs, filter: 'yesterday' }))).toEqual(['dal']);
    // Recent spans every meal, with this meal's foods first
    expect(ids(filterFoods({ ...base, logs, filter: 'recent' }))).toEqual(['poha', 'dal', 'apple']);
  });

  it('has no recent or yesterday foods without a selected date', () => {
    const logs = { '2026-03-09': { meals: [logged('dal', 'breakfast')] } };
    expect(filterFoods({ ...base, logs, selectedDate: null, filter: 'recent' })).toEqual([]);
    expect(filterFoods({ ...base, logs, selectedDate: undefined, filter: 'yesterday' })).toEqual(
      []
    );
  });
});

describe('history helpers', () => {
  it('reads the previous day across a month boundary', () => {
    const logs = { '2026-02-28': { meals: [logged('dal', 'dinner')] } };
    expect(mealItemsOnPreviousDay(logs, '2026-03-01', 'dinner')).toHaveLength(1);
    expect(mealItemsOnPreviousDay(logs, '2026-03-01', 'lunch')).toEqual([]);
  });

  it('collects recent ids only for the asked meal', () => {
    const logs = { '2026-03-08': { meals: [logged('a', 'lunch'), logged('b', 'dinner')] } };
    expect([...recentFoodIds(logs, '2026-03-10', 'lunch')]).toEqual(['a']);
  });

  it('sums logged quantity per food', () => {
    const map = loggedQuantities([
      logged('a', 'lunch', 1.5),
      logged('a', 'lunch', 0.5),
      logged('b', 'lunch'),
    ]);
    expect(map.get('a')).toBe(2);
    expect(map.get('b')).toBe(1);
    expect(loggedQuantities(undefined).size).toBe(0);
  });

  it('rebuilds a food from a logged row when it left the catalog', () => {
    const row = { ...logged('gone', 'lunch', 2), calories: 301 };
    expect(foodFromLoggedItem(row, foods)).toMatchObject({
      id: 'gone',
      calories: 151,
      categoryLabel: 'Meal Item',
    });
    expect(foodFromLoggedItem(logged('dal', 'lunch'), foods)).toBe(foods[3]);
  });

  it('formats the day label', () => {
    expect(logDayLabel('2026-03-10')).toBe('Tuesday, 10 Mar');
  });
});

describe('custom food', () => {
  const form: CustomFoodForm = {
    name: '  Besan chilla ',
    unit: '',
    calories: '180',
    carbs: '20',
    protein: '',
    fat: 'x',
    fiber: '2.5',
    photoUri: null,
  };

  it('needs a name and positive calories', () => {
    expect(canSaveCustomFood(form)).toBe(true);
    expect(canSaveCustomFood({ ...form, name: '   ' })).toBe(false);
    expect(canSaveCustomFood({ ...form, calories: '0' })).toBe(false);
    expect(canSaveCustomFood({ ...form, calories: '' })).toBe(false);
  });

  it('is filed under the category it is given, not always snacks', () => {
    expect(buildCustomFood(form, 'south_indian')).toMatchObject({
      name: 'Besan chilla',
      category: 'south_indian',
      categoryLabel: 'Custom',
      servingUnit: 'serving',
      calories: 180,
      carbs: 20,
      protein: 0,
      fat: 0,
      fiber: 2.5,
    });
  });

  it('defaults each meal to its first category chip', () => {
    expect(defaultCategoryForMeal('breakfast')).toBe('south_indian');
    expect(defaultCategoryForMeal('lunch')).toBe('curries');
    expect(defaultCategoryForMeal('dinner')).toBe('curries');
    expect(defaultCategoryForMeal('snacks')).toBe('snacks');
  });

  it('knows which chips are real categories', () => {
    expect(categoryOfFilter('breads')).toBe('breads');
    expect(categoryOfFilter('popular')).toBeNull();
    expect(categoryOfFilter('custom')).toBeNull();
    Object.values(MEAL_FILTERS).forEach(chips =>
      expect(chips.map(c => c.id)).toEqual(expect.arrayContaining(['popular', 'all']))
    );
  });
});
