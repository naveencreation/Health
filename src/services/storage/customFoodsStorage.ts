import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FoodItem } from '@/types';
import { GlobalKeys, getUserCustomFoodsKey } from './keys';

/** Merges lists, first occurrence of an id wins (so the first list takes precedence). */
export function mergeFoodsById(...lists: FoodItem[][]): FoodItem[] {
  const seen = new Set<string>();
  const out: FoodItem[] = [];
  for (const list of lists) {
    for (const food of list) {
      if (!food || seen.has(food.id)) continue;
      seen.add(food.id);
      out.push(food);
    }
  }
  return out;
}

async function readFoods(key: string): Promise<FoodItem[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Loads the on-device custom foods.
 *
 * Signed-in users: only their own key (`getUserCustomFoodsKey(uid)`).
 * Guests (and no session): the per-guest key (`getUserCustomFoodsKey(guestId | 'guest')`) and the
 * pre-uid `@calori_custom_foods_v1` key are read and merged by id. If the old key held anything,
 * the merged list is written to the per-guest key first and only then is the old key removed, so a
 * food the guest deletes does not come back from it on the next launch.
 */
export async function loadLocalCustomFoods(
  uid: string | undefined,
  isRealUser: boolean
): Promise<FoodItem[]> {
  if (isRealUser && uid) return readFoods(getUserCustomFoodsKey(uid));

  const ownKey = getUserCustomFoodsKey(uid || 'guest');
  const own = await readFoods(ownKey);
  const old = await readFoods(GlobalKeys.customFoodsMirror);
  const merged = mergeFoodsById(own, old);
  if (old.length > 0) {
    try {
      await AsyncStorage.setItem(ownKey, JSON.stringify(merged));
      await AsyncStorage.removeItem(GlobalKeys.customFoodsMirror);
    } catch {
      // Leave the old key in place; it is merged again on the next launch
    }
  }
  return merged;
}
