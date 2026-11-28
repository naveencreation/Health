import { MEALS, DEFAULT_MEAL, mealForHour, mealTarget, slotLabel, toMealType } from '../meals';

describe('meals', () => {
  it('lists the four slots with shares that add up to one', () => {
    expect(MEALS.map(m => m.id)).toEqual(['breakfast', 'lunch', 'snacks', 'dinner']);
    expect(MEALS.reduce((s, m) => s + m.share, 0)).toBeCloseTo(1, 5);
    expect(DEFAULT_MEAL).toBe('lunch');
  });

  it('picks the slot from the local hour, with the small hours counting as dinner', () => {
    expect(mealForHour(8)).toBe('breakfast');
    expect(mealForHour(13)).toBe('lunch');
    expect(mealForHour(17)).toBe('snacks');
    expect(mealForHour(20)).toBe('dinner');
    expect(mealForHour(2)).toBe('dinner');
    expect(mealForHour(4)).toBe('breakfast');
    expect(mealForHour(11)).toBe('lunch');
    expect(mealForHour(16)).toBe('snacks');
    expect(mealForHour(19)).toBe('dinner');
  });

  it('normalises slot wording and falls back when unknown', () => {
    expect(toMealType('snack')).toBe('snacks');
    expect(toMealType('Snacks')).toBe('snacks');
    expect(toMealType('Breakfast')).toBe('breakfast');
    expect(toMealType('dinner')).toBe('dinner');
    expect(toMealType('brunch')).toBe('lunch');
    expect(toMealType(undefined, 'dinner')).toBe('dinner');
  });

  it('labels slots and splits the allowance', () => {
    expect(slotLabel('snack')).toBe('Snack');
    expect(slotLabel('lunch')).toBe('Lunch');
    expect(mealTarget(2000, 'lunch')).toBe(700);
    expect(mealTarget(-50, 'lunch')).toBe(0);
  });
});
