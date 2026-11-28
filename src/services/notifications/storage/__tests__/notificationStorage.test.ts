import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';
jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  NotificationStorage,
  NOTIFICATION_SETTINGS_V1_KEY,
  NOTIFICATION_SETTINGS_V2_PREFIX,
} from '../notificationStorage';
import { DEFAULT_NOTIFICATION_SETTINGS } from '../../defaults';
import { NotificationScheduler } from '../../notificationScheduler';

jest.mock('../../expoNotifications', () => ({
  AndroidImportance: { DEFAULT: 3, HIGH: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  scheduleNotificationAsync: jest.fn().mockResolvedValue('id'),
  cancelScheduledNotificationAsync: jest.fn().mockResolvedValue(undefined),
  getAllScheduledNotificationsAsync: jest.fn().mockResolvedValue([]),
}));

describe('NotificationStorage', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('loads defaults when storage is completely empty', async () => {
    const settings = await NotificationStorage.loadSettings('user_123');
    expect(settings.version).toBe(2);
    expect(settings.enabled).toBe(true);
    expect(settings.quietHours).toEqual({ start: '22:00', end: '07:00' });
    expect(settings.meals.breakfast).toBe('08:30');
    expect(settings.meals.skipsBreakfast).toBe(false);
    expect(settings.water.intervalMinutes).toBe(120);
  });

  it('saves and loads settings scoped per uid', async () => {
    await NotificationStorage.saveSettings(
      {
        ...DEFAULT_NOTIFICATION_SETTINGS,
        meals: {
          ...DEFAULT_NOTIFICATION_SETTINGS.meals,
          breakfast: '07:00',
        },
      },
      'user_A'
    );

    const userASettings = await NotificationStorage.loadSettings('user_A');
    const userBSettings = await NotificationStorage.loadSettings('user_B');

    expect(userASettings.meals.breakfast).toBe('07:00');
    expect(userBSettings.meals.breakfast).toBe('08:30');
  });

  it('deep merges partial updates without wiping other nested values', async () => {
    await NotificationScheduler.updateSettings(
      {
        meals: {
          ...DEFAULT_NOTIFICATION_SETTINGS.meals,
          lunch: '12:15',
          skipsBreakfast: true,
        },
      },
      'user_123'
    );

    const updated = await NotificationStorage.loadSettings('user_123');
    expect(updated.meals.lunch).toBe('12:15');
    expect(updated.meals.skipsBreakfast).toBe(true);
    expect(updated.meals.breakfast).toBe('08:30'); // preserved
    expect(updated.water.intervalMinutes).toBe(120); // preserved
  });

  it('migrates legacy v1 settings on first load', async () => {
    const legacyV1 = {
      waterReminder: false,
      mealReminder: true,
      stepReminder: false,
      streakReminder: true,
      waterIntervalMinutes: 60,
      quietHoursStart: '23:00',
      quietHoursEnd: '06:00',
    };
    await AsyncStorage.setItem(NOTIFICATION_SETTINGS_V1_KEY, JSON.stringify(legacyV1));

    const migrated = await NotificationStorage.loadSettings('migrated_user');
    expect(migrated.version).toBe(2);
    expect(migrated.water.enabled).toBe(false);
    expect(migrated.water.intervalMinutes).toBe(60);
    expect(migrated.meals.enabled).toBe(true);
    expect(migrated.steps.enabled).toBe(false);
    expect(migrated.streak.enabled).toBe(true);
    expect(migrated.quietHours.start).toBe('23:00');
    expect(migrated.quietHours.end).toBe('06:00');

    // Verify it was persisted to V2 key
    const rawV2 = await AsyncStorage.getItem(`${NOTIFICATION_SETTINGS_V2_PREFIX}migrated_user`);
    expect(rawV2).not.toBeNull();
  });

  it('hands the legacy v1 settings to the first user only', async () => {
    await AsyncStorage.setItem(
      NOTIFICATION_SETTINGS_V1_KEY,
      JSON.stringify({ waterReminder: false, waterIntervalMinutes: 60 })
    );

    const first = await NotificationStorage.loadSettings('first_user');
    expect(first.water.enabled).toBe(false);
    expect(await AsyncStorage.getItem(NOTIFICATION_SETTINGS_V1_KEY)).toBeNull();

    const second = await NotificationStorage.loadSettings('second_user');
    expect(second.water.enabled).toBe(true);
    expect(second.water.intervalMinutes).toBe(120);
  });

  it('seeds initial settings from userGoals flags when no v1 or v2 exists', async () => {
    const seeded = await NotificationStorage.loadSettings('seeded_user', {
      waterReminder: false,
      mealReminder: true,
      stepReminder: false,
      streakReminder: false,
    });

    expect(seeded.version).toBe(2);
    expect(seeded.water.enabled).toBe(false);
    expect(seeded.meals.enabled).toBe(true);
    expect(seeded.steps.enabled).toBe(false);
    expect(seeded.streak.enabled).toBe(false);
  });

  it('resets settings to default on resetSettings', async () => {
    await NotificationScheduler.updateSettings(
      {
        meals: {
          ...DEFAULT_NOTIFICATION_SETTINGS.meals,
          dinner: '21:00',
        },
      },
      'reset_user'
    );

    await NotificationStorage.resetSettings('reset_user');
    const fresh = await NotificationStorage.loadSettings('reset_user');
    expect(fresh.meals.dinner).toBe('19:30');
    expect(fresh.weight.enabled).toBe(false);
  });

  it('updates and persists weight reminder settings', async () => {
    await NotificationScheduler.updateSettings(
      {
        weight: {
          enabled: true,
          time: '07:15',
        },
      },
      'weight_user'
    );

    const loaded = await NotificationStorage.loadSettings('weight_user');
    expect(loaded.weight.enabled).toBe(true);
    expect(loaded.weight.time).toBe('07:15');
  });

  it('updateSettings rejects on a failed read instead of saving over stored settings', async () => {
    await NotificationStorage.saveSettings(
      {
        ...DEFAULT_NOTIFICATION_SETTINGS,
        meals: { ...DEFAULT_NOTIFICATION_SETTINGS.meals, breakfast: '07:00' },
      },
      'u_read'
    );
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('read failed'));
    await expect(
      NotificationScheduler.updateSettings({ weight: { enabled: true } }, 'u_read')
    ).rejects.toThrow('read failed');
    expect((await NotificationStorage.loadSettings('u_read')).meals.breakfast).toBe('07:00');
  });

  it('loadSettings still returns defaults when the read fails', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('read failed'));
    const settings = await NotificationStorage.loadSettings('u_read');
    expect(settings.version).toBe(2);
  });
});
