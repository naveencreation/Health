import {
  cancelScheduledNotificationAsync,
  scheduleNotificationAsync,
} from '@/services/notifications/expoNotifications';
import { RestNotificationService } from '../restNotifications';

jest.mock('@/services/notifications/expoNotifications', () => ({
  cancelScheduledNotificationAsync: jest.fn(() => Promise.resolve()),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('rest_s1')),
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

describe('RestNotificationService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('cancels a notification whose schedule resolves after cancelRestEnd', async () => {
    let resolveSchedule: (id: string) => void = () => {};
    (scheduleNotificationAsync as jest.Mock).mockImplementationOnce(
      () => new Promise<string>(resolve => (resolveSchedule = resolve))
    );
    const scheduling = RestNotificationService.scheduleRestEnd({
      sessionId: 's1',
      restEndsAtMs: Date.now() + 60_000,
      exerciseName: 'Squat',
      enabled: true,
    });
    await new Promise(r => setTimeout(r, 0));
    await RestNotificationService.cancelRestEnd('s1');
    (cancelScheduledNotificationAsync as jest.Mock).mockClear();
    resolveSchedule('rest_s1');
    await scheduling;
    expect(cancelScheduledNotificationAsync).toHaveBeenCalledWith('rest_s1');
  });

  it('keeps a notification that was not cancelled', async () => {
    await RestNotificationService.scheduleRestEnd({
      sessionId: 's1',
      restEndsAtMs: Date.now() + 60_000,
      exerciseName: 'Squat',
      enabled: true,
    });
    (cancelScheduledNotificationAsync as jest.Mock).mockClear();
    expect(scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(cancelScheduledNotificationAsync).not.toHaveBeenCalled();
  });
});
