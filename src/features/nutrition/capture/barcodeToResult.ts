import type { MealPhotoResult } from '@/services/ai/types/ai.types';
import { servingGrams, type NormalizedFoodItem } from '../services/barcodeTypes';

const MAX_UNIT_LENGTH = 24;

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Shapes a scanned product as a one-item meal result, so the barcode flow can reuse the photo
 * result screen. Values are for ONE serving (the label's, or 100 g when it gives no weight).
 */
export function productToMealPhotoResult(product: NormalizedFoodItem): MealPhotoResult {
  const grams = servingGrams(product);
  const factor = grams / 100;
  const label = product.servingSize?.trim();
  const unit = label && label.length <= MAX_UNIT_LENGTH ? label : 'serving';
  const name = product.brand ? `${product.name} (${product.brand})` : product.name;

  return {
    name,
    confidence: 'high',
    items: [
      {
        name,
        qty: 1,
        unit,
        grams,
        calories: Math.round(product.caloriesPer100g * factor),
        protein: round1(product.proteinGrams * factor),
        carbs: round1(product.carbsGrams * factor),
        fat: round1(product.fatGrams * factor),
        fiber: round1((product.fiberGrams ?? 0) * factor),
        confidence: 'high',
      },
    ],
  };
}
