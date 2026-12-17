/**
 * Pure maths for the photo result: scaling an AI item to a chosen amount, totals, the picker's
 * choices and the FoodItem a result row becomes when logged. No React.
 */
import type { FoodItem, LoggedMealItem } from '@/types';
import type { MealPhotoItem, MealPhotoResult } from '@/services/ai/types/ai.types';
import { CUSTOM_FOOD_ICON } from '../services';
import type { MealTotals, ResultItem } from './types';

const UNIT_STEPS = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10];
const GRAM_STEP = 25;
const GRAM_MAX = 1000;

export function toResultItems(result: MealPhotoResult): ResultItem[] {
  return result.items.map((base, i) => ({ key: `item_${i}`, base, qty: base.qty }));
}

function ratio(base: MealPhotoItem, qty: number): number {
  return base.qty > 0 ? qty / base.qty : 0;
}

/** Nutrition of `qty` units: the item's per-unit values times qty, rounded to whole numbers. */
export function scaleItem(base: MealPhotoItem, qty: number): MealTotals {
  const r = ratio(base, qty);
  return {
    calories: Math.round(base.calories * r),
    protein: Math.round(base.protein * r),
    carbs: Math.round(base.carbs * r),
    fat: Math.round(base.fat * r),
    fiber: Math.round(base.fiber * r),
  };
}

export function itemGrams(base: MealPhotoItem, qty: number): number {
  return Math.round(base.grams * ratio(base, qty));
}

export function resultTotals(items: ResultItem[]): MealTotals {
  return items.reduce<MealTotals>(
    (sum, item) => {
      const s = scaleItem(item.base, item.qty);
      return {
        calories: sum.calories + s.calories,
        protein: sum.protein + s.protein,
        carbs: sum.carbs + s.carbs,
        fat: sum.fat + s.fat,
        fiber: sum.fiber + s.fiber,
      };
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
  );
}

/** Counts offered in the picker; always contains the AI's own count. */
export function unitChoices(base: MealPhotoItem): number[] {
  return Array.from(new Set([...UNIT_STEPS, base.qty])).sort((a, b) => a - b);
}

/** Gram amounts for grams mode: multiples of 25 up to 4x the base, capped at 1000. */
export function gramChoices(base: MealPhotoItem): number[] {
  const max = Math.min(
    GRAM_MAX,
    Math.max(GRAM_STEP, Math.ceil((base.grams * 4) / GRAM_STEP) * GRAM_STEP)
  );
  const out = new Set<number>();
  for (let g = GRAM_STEP; g <= max; g += GRAM_STEP) out.add(g);
  out.add(Math.max(1, Math.round(base.grams)));
  return Array.from(out).sort((a, b) => a - b);
}

const FRACTIONS: Record<string, string> = { '0.5': '½' };

function formatCount(qty: number): string {
  const whole = Math.floor(qty);
  const frac = Math.round((qty - whole) * 10) / 10;
  if (frac === 0) return String(whole);
  const glyph = FRACTIONS[String(frac)];
  if (glyph) return whole === 0 ? glyph : `${whole}${glyph}`;
  return String(Math.round(qty * 10) / 10);
}

export function pluralUnit(unit: string, qty: number): string {
  if (qty <= 1) return unit;
  const u = unit.trim();
  if (/^glass$/i.test(u)) return `${u}es`;
  if (/s$/i.test(u) || /^(g|kg|ml|l)$/i.test(u)) return u;
  return `${u}s`;
}

/** "2 pieces", "1 katori", "½ bowl", "1½ glasses". */
export function formatPortion(qty: number, unit: string): string {
  return `${formatCount(qty)} ${pluralUnit(unit, qty)}`;
}

/** The result row as a food holding ONE unit, so food quantity = chosen units. */
export function resultItemToFoodItem(
  item: ResultItem,
  id: string,
  imageUrl?: string
): { food: FoodItem; quantity: number } {
  const { base } = item;
  const per = (v: number) => Math.round((v / (base.qty || 1)) * 10) / 10;
  const food: FoodItem = {
    id,
    name: base.name,
    category: 'curries',
    categoryLabel: 'From a photo',
    servingUnit: `${base.unit} (${Math.round(base.grams / (base.qty || 1))} g)`,
    defaultServingSize: 1,
    icon: CUSTOM_FOOD_ICON,
    isCustom: true,
    imageUrl,
    calories: per(base.calories),
    protein: per(base.protein),
    carbs: per(base.carbs),
    fat: per(base.fat),
    fiber: per(base.fiber),
  };
  return { food, quantity: item.qty };
}

/**
 * The user's most recent logged meal photo, for the camera's gallery button. Only local files
 * count: remote images (barcode products) are not the user's own photos.
 */
export function latestMealPhotoUri(
  dailyLogs: Record<string, { meals?: LoggedMealItem[] } | undefined> | undefined
): string | undefined {
  if (!dailyLogs) return undefined;
  let best: string | undefined;
  let bestAt = '';
  for (const log of Object.values(dailyLogs)) {
    for (const m of log?.meals ?? []) {
      if (!m.imageUrl || /^https?:\/\//i.test(m.imageUrl)) continue;
      if (m.loggedAt > bestAt) {
        bestAt = m.loggedAt;
        best = m.imageUrl;
      }
    }
  }
  return best;
}
