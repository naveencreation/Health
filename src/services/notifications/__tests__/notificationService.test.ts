import { NotificationService } from '../notificationService';
import * as adapter from '../expoNotifications';
import { setupNotificationChannels } from '../channels';

jest.mock('../expoNotifications', () => ({
  scheduleNotificationAsync: jest.fn(),
  cancelAllScheduledNotificationsAsync: jest.fn(),
  initializeNotifications: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(),
  getLastNotificationResponseAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  SchedulableTriggerInputTypes: { TIME_INTERVAL: 'timeInterval' },
}));
jest.mock('../channels', () => ({ setupNotificationChannels: jest.fn() }));

const mocked = jest.mocked(adapter);
const channels = jest.mocked(setupNotificationChannels);

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('getPermissionStatus', () => {
  it('is true only when granted', async () => {
    mocked.getPermissionsAsync.mockResolvedValue({ status: 'granted' } as never);
    expect(await NotificationService.getPermissionStatus()).toBe(true);
    mocked.getPermissionsAsync.mockResolvedValue({ status: 'denied' } as never);
    expect(await NotificationService.getPermissionStatus()).toBe(false);
  });

  it('is false when the native call throws', async () => {
    mocked.getPermissionsAsync.mockRejectedValue(new Error('boom'));
    expect(await NotificationService.getPermissionStatus()).toBe(false);
  });
});

describe('requestPermission', () => {
  it('does not prompt again when already granted', async () => {
    mocked.getPermissionsAsync.mockResolvedValue({ status: 'granted' } as never);
    expect(await NotificationService.requestPermission()).toBe(true);
    expect(mocked.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(channels).toHaveBeenCalled();
  });

  it('prompts when undetermined and reflects the answer', async () => {
    mocked.getPermissionsAsync.mockResolvedValue({ status: 'undetermined' } as never);
    mocked.requestPermissionsAsync.mockResolvedValue({ status: 'denied' } as never);
    expect(await NotificationService.requestPermission()).toBe(false);
    mocked.requestPermissionsAsync.mockResolvedValue({ status: 'granted' } as never);
    expect(await NotificationService.requestPermission()).toBe(true);
  });

  it('returns false instead of throwing on a native error', async () => {
    mocked.getPermissionsAsync.mockRejectedValue(new Error('boom'));
    expect(await NotificationService.requestPermission()).toBe(false);
  });
});

describe('scheduleNotification', () => {
  it('schedules an interval trigger with a minimum of one second', async () => {
    mocked.scheduleNotificationAsync.mockResolvedValue('id-1');
    const id = await NotificationService.scheduleNotification({
      title: 't',
      body: 'b',
      triggerSeconds: 0.2,
    });
    expect(id).toBe('id-1');
    const arg = mocked.scheduleNotificationAsync.mock.calls[0][0];
    expect(arg.content).toMatchObject({ title: 't', body: 'b' });
    expect(arg.trigger).toMatchObject({ seconds: 1, repeats: false });
  });

  it('fires immediately (null trigger) when no delay is given', async () => {
    mocked.scheduleNotificationAsync.mockResolvedValue('id-2');
    await NotificationService.scheduleNotification({ title: 't', body: 'b' });
    expect(mocked.scheduleNotificationAsync.mock.calls[0][0].trigger).toBeNull();
  });

  it('returns null when scheduling fails', async () => {
    mocked.scheduleNotificationAsync.mockRejectedValue(new Error('boom'));
    expect(await NotificationService.scheduleNotification({ title: 't', body: 'b' })).toBeNull();
  });
});

describe('cancel and launch response', () => {
  it('cancelAll swallows native errors', async () => {
    mocked.cancelAllScheduledNotificationsAsync.mockRejectedValue(new Error('boom'));
    await expect(NotificationService.cancelAllScheduledNotifications()).resolves.toBeUndefined();
  });

  it('getLaunchResponse returns the tap, or null on error', async () => {
    const response = { notification: {} } as never;
    mocked.getLastNotificationResponseAsync.mockResolvedValue(response);
    expect(await NotificationService.getLaunchResponse()).toBe(response);
    mocked.getLastNotificationResponseAsync.mockRejectedValue(new Error('boom'));
    expect(await NotificationService.getLaunchResponse()).toBeNull();
  });

  it('addResponseListener forwards to the adapter', () => {
    const sub = { remove: jest.fn() };
    mocked.addNotificationResponseReceivedListener.mockReturnValue(sub);
    const listener = jest.fn();
    expect(NotificationService.addResponseListener(listener)).toBe(sub);
    expect(mocked.addNotificationResponseReceivedListener).toHaveBeenCalledWith(listener);
  });
});
