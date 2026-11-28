import {
  MEAL_FILTERS,
  categoryOfFilter,
  defaultCategoryForMeal,
  isSmartFilter,
} from '../foodCatalog';

describe('foodCatalog filters', () => {
  it('tells smart chips from categories', () => {
    expect(isSmartFilter('popular')).toBe(true);
    expect(isSmartFilter('high_protein')).toBe(true);
    expect(isSmartFilter('fruits')).toBe(false);
  });

  it('maps a chip to its category, null for smart chips', () => {
    expect(categoryOfFilter('curries')).toBe('curries');
    expect(categoryOfFilter('recent')).toBeNull();
  });

  it('defaults a new food to the first category chip of the meal', () => {
    expect(defaultCategoryForMeal('breakfast')).toBe('south_indian');
    expect(defaultCategoryForMeal('lunch')).toBe('curries');
    expect(defaultCategoryForMeal('snacks')).toBe('snacks');
    (['breakfast', 'lunch', 'dinner', 'snacks'] as const).forEach(m =>
      expect(MEAL_FILTERS[m].some(f => !isSmartFilter(f.id))).toBe(true)
    );
  });
});
