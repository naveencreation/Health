import type { MealPhotoItem, MealPhotoResult } from '@/services/ai/types/ai.types';
import {
  formatPortion,
  gramChoices,
  itemGrams,
  resultItemToFoodItem,
  resultTotals,
  scaleItem,
  toResultItems,
  unitChoices,
} from '../mealPhotoMath';

const roti: MealPhotoItem = {
  name: 'Roti',
  qty: 2,
  unit: 'piece',
  grams: 80,
  calories: 170,
  protein: 6,
  carbs: 34,
  fat: 2,
  fiber: 4,
  confidence: 'high',
};
const dal: MealPhotoItem = {
  ...roti,
  name: 'Dal',
  qty: 1,
  unit: 'katori',
  grams: 150,
  calories: 150,
};
const result: MealPhotoResult = { name: 'Roti & dal', confidence: 'high', items: [roti, dal] };

describe('mealPhotoMath', () => {
  it('builds result items with keys and base qty', () => {
    const items = toResultItems(result);
    expect(items.map(i => i.key)).toEqual(['item_0', 'item_1']);
    expect(items[0].qty).toBe(2);
  });

  it('scales per unit and rounds', () => {
    expect(scaleItem(roti, 3).calories).toBe(255);
    expect(scaleItem(roti, 1).protein).toBe(3);
    expect(itemGrams(roti, 3)).toBe(120);
  });

  it('adds totals', () => {
    const items = toResultItems(result);
    expect(resultTotals(items).calories).toBe(320);
    items[0].qty = 3;
    expect(resultTotals(items).calories).toBe(405);
  });

  it('unit choices include the base qty, sorted and unique', () => {
    const c = unitChoices({ ...roti, qty: 7 });
    expect(c).toContain(7);
    expect([...c].sort((a, b) => a - b)).toEqual(c);
    expect(new Set(c).size).toBe(c.length);
    expect(unitChoices(roti)).toContain(2);
    expect(unitChoices(roti).filter(n => n === 2)).toHaveLength(1);
  });

  it('gram choices are multiples of 25, capped, and include the base grams', () => {
    const c = gramChoices({ ...roti, grams: 80 });
    expect(c).toContain(80);
    expect(c[0]).toBe(25);
    expect(Math.max(...c)).toBeLessThanOrEqual(1000);
    expect(gramChoices({ ...roti, grams: 900 })).toContain(1000);
  });

  it('formats portions', () => {
    expect(formatPortion(2, 'piece')).toBe('2 pieces');
    expect(formatPortion(1, 'katori')).toBe('1 katori');
    expect(formatPortion(0.5, 'bowl')).toBe('½ bowl');
    expect(formatPortion(1.5, 'glass')).toBe('1½ glasses');
    expect(formatPortion(2, 'slice')).toBe('2 slices');
    expect(formatPortion(2, 'serving')).toBe('2 servings');
    expect(formatPortion(3, 'g')).toBe('3 g');
    expect(formatPortion(250, 'ml')).toBe('250 ml');
  });

  it('turns a row into a one-unit FoodItem that reproduces the scaled calories', () => {
    const item = { key: 'item_0', base: roti, qty: 3 };
    const { food, quantity } = resultItemToFoodItem(item, 'photo_1', 'file://x.jpg');
    expect(food.servingUnit).toBe('piece (40 g)');
    expect(food.defaultServingSize).toBe(1);
    expect(food.isCustom).toBe(true);
    expect(food.imageUrl).toBe('file://x.jpg');
    expect(quantity).toBe(3);
    expect(Math.abs(food.calories * quantity - scaleItem(roti, 3).calories)).toBeLessThanOrEqual(2);
  });
});

describe('formatPortion labels', () => {
  it('reads naturally for one and a half', () => {
    expect(formatPortion(1, 'piece')).toBe('1 piece');
    expect(formatPortion(0.5, 'piece')).toBe('½ piece');
    expect(formatPortion(2, 'piece')).toBe('2 pieces');
  });
});

describe('latestMealPhotoUri', () => {
  const meal = (loggedAt: string, imageUrl?: string) => ({ loggedAt, imageUrl }) as any;
  it('picks the newest local photo across dates and skips http(s)', () => {
    const { latestMealPhotoUri } = require('../mealPhotoMath');
    expect(
      latestMealPhotoUri({
        '2026-12-15': { meals: [meal('2026-12-15T08:00:00Z', 'file://old.jpg')] },
        '2026-12-16': {
          meals: [
            meal('2026-12-16T09:00:00Z', 'file://new.jpg'),
            meal('2026-12-16T10:00:00Z', 'https://img/x.jpg'),
            meal('2026-12-16T11:00:00Z'),
          ],
        },
      })
    ).toBe('file://new.jpg');
  });
  it('handles empty and undefined', () => {
    const { latestMealPhotoUri } = require('../mealPhotoMath');
    expect(latestMealPhotoUri(undefined)).toBeUndefined();
    expect(latestMealPhotoUri({})).toBeUndefined();
    expect(
      latestMealPhotoUri({ a: { meals: [meal('2026-01-01T00:00:00Z', 'http://x')] } })
    ).toBeUndefined();
  });
});
