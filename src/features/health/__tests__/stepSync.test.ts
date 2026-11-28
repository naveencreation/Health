import { Platform } from 'react-native';
import { syncSteps, syncStepsForDay } from '../stepSync';
import * as healthService from '../healthService';
import * as healthPermissions from '../healthPermissions';

jest.mock('../healthService');
jest.mock('../healthPermissions');

const svc = healthService as jest.Mocked<typeof healthService>;
const perms = healthPermissions as jest.Mocked<typeof healthPermissions>;

const rolling = (todaySteps: number, yesterdaySteps: number) => ({
  today: { dateStr: '2026-11-10', steps: todaySteps, records: [] },
  yesterday: { dateStr: '2026-11-09', steps: yesterdaySteps, records: [] },
});

describe('syncSteps', () => {
  const originalOS = Platform.OS;
  let applied: unknown[][];
  let logs: Record<string, { steps: number }>;
  const target = () => ({
    getLogs: () => logs,
    applyUpdates: (u: unknown[]) => {
      applied.push(u);
    },
  });

  beforeEach(() => {
    jest.resetAllMocks();
    Platform.OS = 'android';
    applied = [];
    logs = {};
    svc.isBackfillCompleted.mockResolvedValue(true);
    svc.connectHealth.mockResolvedValue({ success: true, reason: null });
    perms.hasStepsPermission.mockResolvedValue(true);
  });

  afterEach(() => {
    Platform.OS = originalOS;
  });

  test('is unsupported off Android', async () => {
    Platform.OS = 'ios';
    expect(await syncSteps('connect', target())).toEqual({ status: 'unsupported' });
    expect(svc.connectHealth).not.toHaveBeenCalled();
  });

  test('connect maps the failure reasons', async () => {
    svc.connectHealth.mockResolvedValueOnce({
      success: false,
      reason: 'HEALTH_CONNECT_UNAVAILABLE',
    });
    expect(await syncSteps('connect', target())).toEqual({ status: 'unavailable' });

    svc.connectHealth.mockResolvedValueOnce({ success: false, reason: 'STEPS_PERMISSION_DENIED' });
    expect(await syncSteps('connect', target())).toEqual({ status: 'no_permission' });
  });

  test('resume does not sync without permission', async () => {
    perms.hasStepsPermission.mockResolvedValue(false);
    expect(await syncSteps('resume', target())).toEqual({ status: 'no_permission' });
    expect(svc.syncRolling48Hours).not.toHaveBeenCalled();
  });

  test('stores today, and yesterday only when it grew', async () => {
    svc.syncRolling48Hours.mockResolvedValue(rolling(800, 500));
    logs['2026-11-09'] = { steps: 500 };
    expect(await syncSteps('resume', target())).toEqual({
      status: 'synced',
      todaySteps: 800,
      backfilledDays: 0,
    });
    expect(applied[0]).toHaveLength(1);

    svc.syncRolling48Hours.mockResolvedValue(rolling(800, 900));
    await syncSteps('resume', target());
    expect(applied[1]).toHaveLength(2);
  });

  test('compares yesterday with the logs at the time of the sync, not at the call', async () => {
    svc.syncRolling48Hours.mockImplementation(async () => {
      logs['2026-11-09'] = { steps: 1000 }; // changed while the read was in flight
      return rolling(10, 600);
    });
    await syncSteps('resume', target());
    expect(applied[0]).toHaveLength(1);
  });

  test('backfills once and reports how many days', async () => {
    svc.isBackfillCompleted.mockResolvedValue(false);
    svc.backfillPastSevenDays.mockResolvedValue([
      { dateStr: '2026-11-08', steps: 4000, records: [] },
      { dateStr: '2026-11-07', steps: 3000, records: [] },
    ]);
    svc.syncRolling48Hours.mockResolvedValue(rolling(0, 0));
    const outcome = await syncSteps('connect', target());
    expect(outcome).toEqual({ status: 'synced', todaySteps: 0, backfilledDays: 2 });
    expect(applied[0]).toHaveLength(2);
  });

  test('a failed backfill does not stop the sync', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    svc.isBackfillCompleted.mockResolvedValue(false);
    svc.backfillPastSevenDays.mockRejectedValue(new Error('boom'));
    svc.syncRolling48Hours.mockResolvedValue(rolling(300, 0));
    expect((await syncSteps('resume', target())).status).toBe('synced');
  });

  test('a failed rolling read falls back to today and still reports synced', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    svc.syncRolling48Hours.mockRejectedValue(new Error('boom'));
    svc.getStepsForDate.mockResolvedValue({ steps: 640, records: [] });
    const outcome = await syncSteps('connect', target());
    expect(outcome).toEqual({ status: 'synced', todaySteps: 640, backfilledDays: 0 });
    expect(applied).toHaveLength(1);
  });

  test('a failed rolling read and a failed today read is an error with permission confirmed', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    svc.syncRolling48Hours.mockRejectedValue(new Error('boom'));
    svc.getStepsForDate.mockRejectedValue(new Error('boom'));
    expect(await syncSteps('connect', target())).toEqual({ status: 'error', connected: true });
    expect(applied).toHaveLength(0);
  });
});

describe('syncStepsForDay', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    Platform.OS = 'android';
  });

  test('stores a day that has steps', async () => {
    svc.getStepsForDate.mockResolvedValue({ steps: 1200, records: [] });
    const applyUpdates = jest.fn();
    await syncStepsForDay('2026-11-01', { applyUpdates });
    expect(applyUpdates).toHaveBeenCalledWith([
      { dateStr: '2026-11-01', steps: 1200, records: [] },
    ]);
  });

  test('stores nothing for an empty day or a failed read', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const applyUpdates = jest.fn();
    svc.getStepsForDate.mockResolvedValueOnce({ steps: 0, records: [] });
    await syncStepsForDay('2026-11-01', { applyUpdates });
    svc.getStepsForDate.mockRejectedValueOnce(new Error('boom'));
    expect((await syncStepsForDay('2026-11-01', { applyUpdates })).status).toBe('error');
    expect(applyUpdates).not.toHaveBeenCalled();
  });
});
