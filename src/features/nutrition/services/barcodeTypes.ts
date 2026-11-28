import type { FoodItem } from '@/types';
import { scaleNutrition } from '@/services/domain/nutritionMath';

export interface NormalizedFoodItem {
  id: string; // Barcode number (e.g. '012345678901')
  name: string;
  brand?: string;
  imageUrl?: string;
  servingSize?: string;
  servingSizeGrams?: number;
  caloriesPer100g: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  fiberGrams?: number;
  sodiumGrams?: number;
  sugarGrams?: number;
  source: 'barcode';
  isEstimated?: boolean;
  estimatedCategory?: string;
}

/** Why a lookup produced no product. */
export type BarcodeFailure =
  { status: 'invalid' } | { status: 'not_found' } | { status: 'network'; message: string };

export type BarcodeLookup = { status: 'ok'; product: NormalizedFoodItem } | BarcodeFailure;

export const INVALID_BARCODE_MESSAGE = 'Invalid barcode format. Please re-align the scanner.';

/** Text for a failure the user can only retry; a missing product has its own screen copy. */
export function barcodeFailureMessage(failure: BarcodeFailure): string | null {
  switch (failure.status) {
    case 'invalid':
      return INVALID_BARCODE_MESSAGE;
    case 'network':
      return failure.message;
    case 'not_found':
      return null;
  }
}

/** Grams in one serving; 100 g when the label gives no gram weight. Nutrients are stored per 100 g. */
export function servingGrams(item: NormalizedFoodItem): number {
  return item.servingSizeGrams && item.servingSizeGrams > 0 ? item.servingSizeGrams : 100;
}

/**
 * Converts a scanned product into a FoodItem whose values are for ONE serving.
 */
export function normalizedFoodToFoodItem(item: NormalizedFoodItem): FoodItem {
  const per100g = {
    calories: item.caloriesPer100g,
    protein: item.proteinGrams,
    carbs: item.carbsGrams,
    fat: item.fatGrams,
    fiber: item.fiberGrams,
  };
  return {
    id: `barcode_${item.id}`,
    name: item.brand ? `${item.name} (${item.brand})` : item.name,
    category: 'snacks',
    categoryLabel: 'Packaged Food',
    // Without a gram weight the serving is 100 g, so a label like "1 cup" would mislead
    servingUnit: item.servingSizeGrams ? item.servingSize || `${item.servingSizeGrams} g` : '100 g',
    defaultServingSize: 1,
    ...scaleNutrition(per100g, servingGrams(item) / 100),
    imageUrl: item.imageUrl,
    icon: '🏷️',
    isCustom: true,
    description: item.brand ? `Brand: ${item.brand} • UPC: ${item.id}` : `UPC: ${item.id}`,
  };
}
