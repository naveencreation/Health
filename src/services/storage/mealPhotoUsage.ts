import type { DailyLog, FoodItem } from '@/types';

export interface MealPhotoUsage {
  logs: Record<string, DailyLog>;
  customFoods: FoodItem[];
  /** A meal to ignore, e.g. the one being removed when `logs` still contains it. */
  exceptMealId?: string;
}

/**
 * True when a meal or a custom food other than the one being removed still shows this photo.
 * A meal logged from a custom food, or repeated from another day, shares the photo's URL, so the
 * photo file must outlive the meal that happened to be removed first.
 */
export function isMealPhotoStillUsed(
  imageUrl: string | undefined,
  { logs, customFoods, exceptMealId }: MealPhotoUsage
): boolean {
  if (!imageUrl) return false;
  if (customFoods.some(f => f.imageUrl === imageUrl)) return true;
  return Object.values(logs).some(log =>
    (log.meals ?? []).some(m => m.imageUrl === imageUrl && m.id !== exceptMealId)
  );
}
