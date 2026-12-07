import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';
jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

const mockScheduleNotificationAsync = jest.fn().mockResolvedValue('mock_notif_id_123');
const mockCancelAllScheduledNotificationsAsync = jest.fn().mockResolvedValue(undefined);
const mockGetAllScheduledNotificationsAsync = jest.fn().mockResolvedValue([]);
const mockCancelScheduledNotificationAsync = jest.fn().mockResolvedValue(undefined);

jest.mock('../expoNotifications', () => ({
  AndroidImportance: {
    DEFAULT: 3,
    HIGH: 4,
  },
  SchedulableTriggerInputTypes: {
    TIME_INTERVAL: 'timeInterval',
    DATE: 'date',
  },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn().mockResolvedValue(undefined),
  getPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  scheduleNotificationAsync: (...args: any[]) => mockScheduleNotificationAsync(...args),
  cancelAllScheduledNotificationsAsync: (...args: any[]) =>
    mockCancelAllScheduledNotificationsAsync(...args),
  cancelScheduledNotificationAsync: (...args: any[]) =>
    mockCancelScheduledNotificationAsync(...args),
  initializeNotifications: jest.fn(),
  getAllScheduledNotificationsAsync: (...args: any[]) =>
    mockGetAllScheduledNotificationsAsync(...args),
  addNotificationResponseReceivedListener: jest.fn().mockReturnValue({ remove: jest.fn() }),
}));

jest.mock('@/services/notifications/expoNotifications', () => ({
  AndroidImportance: {
    DEFAULT: 3,
    HIGH: 4,
  },
  SchedulableTriggerInputTypes: {
    TIME_INTERVAL: 'timeInterval',
    DATE: 'date',
  },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn().mockResolvedValue(undefined),
  getPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  scheduleNotificationAsync: (...args: any[]) => mockScheduleNotificationAsync(...args),
  cancelAllScheduledNotificationsAsync: (...args: any[]) =>
    mockCancelAllScheduledNotificationsAsync(...args),
  cancelScheduledNotificationAsync: (...args: any[]) =>
    mockCancelScheduledNotificationAsync(...args),
  initializeNotifications: jest.fn(),
  getAllScheduledNotificationsAsync: (...args: any[]) =>
    mockGetAllScheduledNotificationsAsync(...args),
  addNotificationResponseReceivedListener: jest.fn().mockReturnValue({ remove: jest.fn() }),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { NotificationStorage } from '../storage/notificationStorage';
import { NotificationScheduler, buildSyncOptions } from '../notificationScheduler';

describe('NotificationService & NotificationScheduler Facade', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    mockScheduleNotificationAsync.mockResolvedValue('mock_notif_id_123');
    mockGetAllScheduledNotificationsAsync.mockResolvedValue([]);
    mockCancelScheduledNotificationAsync.mockResolvedValue(undefined);
    mockCancelAllScheduledNotificationsAsync.mockResolvedValue(undefined);
  });

  it('retrieves default notification settings when storage is empty', async () => {
    const settings = await NotificationStorage.loadSettings();
    expect(settings.water.enabled).toBe(true);
    expect(settings.steps.enabled).toBe(true);
    expect(settings.streak.enabled).toBe(true);
    expect(settings.meals.enabled).toBe(true);
    expect(settings).not.toHaveProperty('waterReminder');
  });

  it('updates and persists custom notification settings', async () => {
    const updated = await NotificationScheduler.updateSettings({
      water: { enabled: false, intervalMinutes: 60 },
    });

    expect(updated.water).toEqual({ enabled: false, intervalMinutes: 60 });

    const reloaded = await NotificationStorage.loadSettings();
    expect(reloaded.water).toEqual({ enabled: false, intervalMinutes: 60 });
  });

  it('updateSettings reschedules by itself for that user, with the last planner context', async () => {
    // The app's own sync supplies the planner context (no stored settings passed)
    await NotificationScheduler.syncSchedules({ uid: 'u1', streakDays: 3 });
    jest.clearAllMocks();
    mockScheduleNotificationAsync.mockResolvedValue('id');
    mockGetAllScheduledNotificationsAsync.mockResolvedValue([]);

    await NotificationScheduler.updateSettings({ weight: { enabled: true, time: '07:15' } }, 'u1');

    const types = mockScheduleNotificationAsync.mock.calls.map(
      c => c[0]?.content?.data?.reminderType
    );
    expect(types).toContain('weight');
    // Stored under that user, not the default key
    expect((await NotificationStorage.loadSettings('u1')).weight.enabled).toBe(true);
    expect((await NotificationStorage.loadSettings()).weight.enabled).toBe(false);
  });

  it('schedules notifications state-aware across horizon via reconciler', async () => {
    const fixedNow = new Date('2026-10-10T06:00:00');
    const res = await NotificationScheduler.syncSchedules({
      streakDays: 3,
      loggedMealSlots: ['lunch'],
      now: fixedNow,
    });

    expect(res.plannedCount).toBeGreaterThan(0);
    expect(mockScheduleNotificationAsync).toHaveBeenCalled();
    // Does NOT call blanket cancelAll
    expect(mockCancelAllScheduledNotificationsAsync).not.toHaveBeenCalled();
  });

  it('skips water notifications when water reminders are disabled in settings', async () => {
    const fixedNow = new Date('2026-10-10T06:00:00');
    await NotificationScheduler.updateSettings({ water: { enabled: false } });

    const res = await NotificationScheduler.syncSchedules({
      streakDays: 3,
      loggedMealSlots: ['lunch'],
      now: fixedNow,
    });

    expect(res.plannedCount).toBeGreaterThan(0);
    // Verify none of the scheduled calls have channelId reminders-water
    const scheduledCalls = mockScheduleNotificationAsync.mock.calls;
    const waterCalls = scheduledCalls.filter(
      call => call[0]?.content?.data?.reminderType === 'water'
    );
    expect(waterCalls.length).toBe(0);
  });

  it('allows cancelAll only via explicit cancelAllAndReset on sign-out', async () => {
    await NotificationScheduler.cancelAllAndReset();
    expect(mockCancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
  });

  it('builds the full planner context from a log', () => {
    const log = {
      date: '2026-11-06',
      meals: [{ mealType: 'lunch' }],
      waterMl: 750,
      waterEntries: [{ loggedAt: '2026-11-06T09:00:00' }, { loggedAt: '2026-11-06T11:00:00' }],
      steps: 4200,
      weightEntries: [{ id: 'w1' }],
    } as any;
    const opts = buildSyncOptions(log, { streakDays: 3, waterGoalMl: 0, stepGoal: 9000 }, 'u1');
    expect(opts).toMatchObject({
      streakDays: 3,
      loggedMealSlots: ['lunch'],
      currentWaterMl: 750,
      targetWaterMl: 2500,
      lastWaterLoggedAt: new Date('2026-11-06T11:00:00').getTime(),
      hasLoggedWeightToday: true,
      currentSteps: 4200,
      stepGoal: 9000,
      uid: 'u1',
    });
    expect(
      buildSyncOptions(undefined, { streakDays: 0, waterGoalMl: 0, stepGoal: 0 }).loggedMealSlots
    ).toEqual([]);
    expect(
      buildSyncOptions(undefined, { streakDays: 0, waterGoalMl: 0, stepGoal: 0 }, 'u1', [1, 3, 5])
        .scheduledTrainingWeekdays
    ).toEqual([1, 3, 5]);
  });
});
