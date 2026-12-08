import AsyncStorage from '@react-native-async-storage/async-storage';
import { scopedKey, scopedPrefix } from './keys';

/**
 * Universal Scoped Storage Client.
 * Automatically namespaces local device storage keys by user identifier (uid),
 * preventing data cross-contamination when multiple users sign in/out on the same device.
 */
export class ScopedStorage {
  /**
   * Generates a deterministic, user-isolated storage key.
   * e.g., getKey('water_cup_pref', 'user123') -> '@calori_user123_water_cup_pref'
   */
  public static getKey(baseKey: string, uid?: string): string {
    return scopedKey(baseKey, uid);
  }

  /**
   * Reads the raw string for a per-user key. If the scoped key is absent, moves the old
   * device-global key into the scoped key once: the old key is removed after the copy succeeds,
   * so later accounts on the device do not inherit it. If the copy fails the old key stays,
   * so nothing is lost and the move is retried on the next read.
   */
  public static async getRawWithLegacy(
    baseKey: string,
    uid: string | undefined,
    legacyKey: string
  ): Promise<string | null> {
    try {
      const fullKey = this.getKey(baseKey, uid);
      const raw = await AsyncStorage.getItem(fullKey);
      if (raw !== null && raw !== undefined) return raw;
      const legacy = await AsyncStorage.getItem(legacyKey);
      if (legacy === null || legacy === undefined) return null;
      try {
        await AsyncStorage.setItem(fullKey, legacy);
      } catch {
        // The old key stays, so the value is migrated again on the next read
        return legacy;
      }
      try {
        await AsyncStorage.removeItem(legacyKey);
      } catch {
        // The copy succeeded; a leftover old key is retried by the next account's read
      }
      return legacy;
    } catch (err) {
      console.warn(`[ScopedStorage] Failed to read key ${baseKey}:`, err);
      return null;
    }
  }

  public static async getItem<T>(
    baseKey: string,
    uid?: string,
    fallback: T | null = null
  ): Promise<T | null> {
    try {
      const fullKey = this.getKey(baseKey, uid);
      const raw = await AsyncStorage.getItem(fullKey);
      if (raw === null || raw === undefined) {
        return fallback;
      }
      try {
        return JSON.parse(raw) as T;
      } catch {
        // Not JSON: the value was stored as a raw string
        return raw as unknown as T;
      }
    } catch (err) {
      console.warn(`[ScopedStorage] Failed to read key ${baseKey}:`, err);
      return fallback;
    }
  }

  public static async setItem<T>(baseKey: string, value: T, uid?: string): Promise<void> {
    try {
      const fullKey = this.getKey(baseKey, uid);
      const payload = typeof value === 'string' ? value : JSON.stringify(value);
      await AsyncStorage.setItem(fullKey, payload);
    } catch (err) {
      console.warn(`[ScopedStorage] Failed to set key ${baseKey}:`, err);
    }
  }

  /** Like setItem, but throws on failure so callers that must not lose data can react. */
  public static async setItemStrict<T>(baseKey: string, value: T, uid?: string): Promise<void> {
    const fullKey = this.getKey(baseKey, uid);
    const payload = typeof value === 'string' ? value : JSON.stringify(value);
    await AsyncStorage.setItem(fullKey, payload);
  }

  public static async removeItem(baseKey: string, uid?: string): Promise<void> {
    try {
      const fullKey = this.getKey(baseKey, uid);
      await AsyncStorage.removeItem(fullKey);
    } catch (err) {
      console.warn(`[ScopedStorage] Failed to remove key ${baseKey}:`, err);
    }
  }

  /**
   * Clears all keys belonging strictly to a specific user id.
   * Leaves system or other users' keys untouched.
   */
  public static async clearUserScope(uid: string): Promise<void> {
    try {
      if (!uid) return;
      const prefix = scopedPrefix(uid);
      const allKeys = await AsyncStorage.getAllKeys();
      const userKeys = allKeys.filter(k => k.startsWith(prefix));
      if (userKeys.length > 0) {
        await AsyncStorage.multiRemove(userKeys);
      }
    } catch (err) {
      console.warn(`[ScopedStorage] Failed to clear user scope ${uid}:`, err);
    }
  }
}
