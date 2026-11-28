import { isMealPhotoStillUsed } from '../mealPhotoUsage';
import type { DailyLog, FoodItem, LoggedMealItem } from '@/types';

const meal = (id: string, imageUrl?: string) => ({ id, imageUrl }) as LoggedMealItem;
const day = (...meals: LoggedMealItem[]) => ({ date: 'd', meals }) as DailyLog;
const food = (imageUrl?: string) => ({ id: 'f', imageUrl }) as FoodItem;

describe('isMealPhotoStillUsed', () => {
  it('is false when only the removed meal referenced the photo', () => {
    expect(isMealPhotoStillUsed('p', { logs: { a: day() }, customFoods: [] })).toBe(false);
  });

  it('is true when a custom food shares the photo', () => {
    expect(isMealPhotoStillUsed('p', { logs: {}, customFoods: [food('p')] })).toBe(true);
  });

  it('is true when another meal on any day shares the photo', () => {
    const logs = { a: day(meal('m2', 'p')) };
    expect(isMealPhotoStillUsed('p', { logs, customFoods: [] })).toBe(true);
  });

  it('ignores the meal named in exceptMealId', () => {
    const logs = { a: day(meal('m1', 'p')) };
    expect(isMealPhotoStillUsed('p', { logs, customFoods: [], exceptMealId: 'm1' })).toBe(false);
  });

  it('is false without an image url', () => {
    expect(isMealPhotoStillUsed(undefined, { logs: {}, customFoods: [food(undefined)] })).toBe(
      false
    );
  });
});
