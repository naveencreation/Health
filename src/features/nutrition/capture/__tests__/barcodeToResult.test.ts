import { productToMealPhotoResult } from '../barcodeToResult';
import type { NormalizedFoodItem } from '../../services/barcodeTypes';

const base: NormalizedFoodItem = {
  id: '8901234567890',
  name: 'Oat biscuit',
  brand: 'Crunch',
  servingSize: '30 g',
  servingSizeGrams: 30,
  caloriesPer100g: 450,
  proteinGrams: 8,
  carbsGrams: 70,
  fatGrams: 15,
  fiberGrams: 5,
  source: 'barcode',
};

describe('productToMealPhotoResult', () => {
  it('turns a product into one item with the nutrition of its serving', () => {
    const result = productToMealPhotoResult(base);
    expect(result.name).toBe('Oat biscuit (Crunch)');
    expect(result.confidence).toBe('high');
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      qty: 1,
      unit: '30 g',
      grams: 30,
      calories: 135,
      protein: 2.4,
      carbs: 21,
      fat: 4.5,
      fiber: 1.5,
      confidence: 'high',
    });
  });

  it('falls back to a 100 g serving when the label gives no weight', () => {
    const { servingSize: _s, servingSizeGrams: _g, brand: _b, ...rest } = base;
    const item = productToMealPhotoResult(rest as NormalizedFoodItem).items[0];
    expect(item.unit).toBe('serving');
    expect(item.grams).toBe(100);
    expect(item.calories).toBe(450);
  });

  it('uses "serving" for a long label and treats missing fibre as zero', () => {
    const item = productToMealPhotoResult({
      ...base,
      servingSize: '1 packet (about thirty grams of biscuits)',
      fiberGrams: undefined,
    }).items[0];
    expect(item.unit).toBe('serving');
    expect(item.fiber).toBe(0);
  });
});
