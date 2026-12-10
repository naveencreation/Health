import { scaleNutrition, type NutritionPerUnit } from '@/services/domain/nutritionMath';

/**
 * The portion policy. Every food is logged as a multiplier of ONE serving:
 * - catalog and custom foods: a serving is what `servingUnit` says ("1 katori", "100g")
 * - scanned products: a serving is the label's gram weight, or 100 g when it has none
 * - photo estimates: a serving is the whole plate Ria estimated
 * Nutrition for a multiplier always comes from scaleNutrition, the same math used when logging.
 */

export interface PortionSteps {
  step: number;
  min: number;
  max: number;
  presets: readonly number[];
}

export const CATALOG_PORTION: PortionSteps = {
  step: 0.5,
  min: 0.5,
  max: 20,
  presets: [0.5, 1, 2, 3],
};

export const PACKAGED_PORTION: PortionSteps = {
  step: 0.25,
  min: 0.25,
  max: 10,
  presets: [0.5, 1, 1.5, 2],
};

/** Quick chips for a photo estimate (no stepper). */
export const PHOTO_PORTION_PRESETS: readonly number[] = [0.5, 0.75, 1, 1.5, 2];

/** Chip text for a photo portion preset: 0.5 → "½×". */
export function photoPortionLabel(multiplier: number): string {
  const labels: Record<number, string> = {
    0.5: '½×',
    0.75: '¾×',
    1: '1×',
    1.5: '1½×',
    2: '2×',
  };
  return labels[multiplier] ?? `${multiplier}×`;
}

/** Nutrition for `multiplier` servings. */
export function portionNutrition(perServing: NutritionPerUnit, multiplier: number) {
  return scaleNutrition(perServing, multiplier);
}

/** '100g' stays '100g', 'katori' becomes '1 katori'; blank becomes '1 serving'. */
export function formatServingUnit(unit?: string): string {
  const trimmed = (unit ?? '').trim();
  if (!trimmed) return '1 serving';
  return /^\d/.test(trimmed) ? trimmed : `1 ${trimmed}`;
}

const MAX_UNIT_WORD_LENGTH = 9;

/** Unit word under the stepper value: 'katori', '× 100g', or 'serving' for long units. */
export function portionUnitLabel(unit?: string): string {
  const trimmed = (unit ?? '').trim();
  if (!trimmed) return 'serving';
  if (/^\d/.test(trimmed)) return `× ${trimmed}`;
  const firstWord = trimmed.split(/[\s(]/)[0].toLowerCase();
  return firstWord.length <= MAX_UNIT_WORD_LENGTH ? firstWord : 'serving';
}

/**
 * Amount line of a logged meal row: "1 piece", "2 katori", "1.5 × 100g". The quantity is always
 * shown so a bare unit never stands alone.
 */
export function formatLoggedServing(quantity: number, unit?: string): string {
  const qty = String(Math.round((quantity > 0 ? quantity : 1) * 100) / 100);
  const trimmed = (unit ?? '').trim();
  if (!trimmed) return `${qty} serving${qty === '1' ? '' : 's'}`;
  return /^\d/.test(trimmed) ? `${qty} × ${trimmed}` : `${qty} ${trimmed}`;
}
