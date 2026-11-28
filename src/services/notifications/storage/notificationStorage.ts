import AsyncStorage from '@react-native-async-storage/async-storage';
import { NotificationSettings, SeedGoalsInput } from '../types';
import { DEFAULT_NOTIFICATION_SETTINGS } from '../defaults';
import { normalizeSettings } from '../settingsNormalizer';
import {
  GlobalKeys,
  NOTIFICATION_SETTINGS_V2_PREFIX,
  notificationSettingsKey,
} from '@/services/storage/keys';

export const NOTIFICATION_SETTINGS_V1_KEY = GlobalKeys.notificationSettingsV1;
export { NOTIFICATION_SETTINGS_V2_PREFIX };

/**
 * Reads and writes the per-user settings blob. Changing settings and rescheduling goes through
 * `NotificationScheduler.updateSettings`, which calls `saveSettings` and then reschedules.
 */
export class NotificationStorage {
  public static getStorageKey(uid?: string): string {
    return notificationSettingsKey(uid);
  }

  /**
   * Settings for a user: the scoped (v2) key, else the legacy global (v1) key, else `seedGoals`,
   * else defaults. Whatever was found is normalised and saved under the scoped key. The legacy
   * key is removed once consumed, so only the first user to load inherits it.
   */
  public static async loadSettings(
    uid?: string,
    seedGoals?: SeedGoalsInput
  ): Promise<NotificationSettings> {
    try {
      return await this.loadSettingsOrThrow(uid, seedGoals);
    } catch {
      // Display only: an unreadable store shows defaults; writers use loadSettingsOrThrow
      return normalizeSettings(undefined);
    }
  }

  /**
   * Like `loadSettings`, but a failed storage read or write rejects instead of returning
   * defaults, so a caller that saves the result cannot overwrite stored settings with defaults.
   * A stored blob that is not valid JSON still falls back to defaults.
   */
  public static async loadSettingsOrThrow(
    uid?: string,
    seedGoals?: SeedGoalsInput
  ): Promise<NotificationSettings> {
    const key = this.getStorageKey(uid);
    const raw = await AsyncStorage.getItem(key);
    if (raw) {
      try {
        return normalizeSettings(JSON.parse(raw));
      } catch {
        return normalizeSettings(undefined);
      }
    }

    const legacyRaw = await AsyncStorage.getItem(NOTIFICATION_SETTINGS_V1_KEY);
    let legacy: unknown;
    try {
      legacy = legacyRaw ? JSON.parse(legacyRaw) : undefined;
    } catch {
      legacy = undefined;
    }
    const migrated = normalizeSettings(legacy, seedGoals);
    await this.saveSettings(migrated, uid);
    if (legacyRaw) await AsyncStorage.removeItem(NOTIFICATION_SETTINGS_V1_KEY);
    return migrated;
  }

  /** Overwrites settings for a user (normalised, current shape only). */
  public static async saveSettings(
    settings: NotificationSettings,
    uid?: string
  ): Promise<NotificationSettings> {
    const sanitized = normalizeSettings(settings);
    await AsyncStorage.setItem(this.getStorageKey(uid), JSON.stringify(sanitized));
    return sanitized;
  }

  public static async resetSettings(uid?: string): Promise<NotificationSettings> {
    await AsyncStorage.removeItem(this.getStorageKey(uid));
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
}
