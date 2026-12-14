import {
  dayHasRecord,
  findLatestRecordedOffset,
  goalStatus,
  periodCoverage,
  selectOverviewState,
} from '../overviewState';
import { buildPeriodRange } from '../periodRange';
import type { DailyLog } from '@/types';

const TODAY = '2026-12-14'; // Monday; the current week is 14-20 Dec

const log = (date: string, extra: Partial<DailyLog> = {}): DailyLog => ({
  date,
  meals: [],
  waterMl: 0,
  steps: 0,
  activities: [],
  ...extra,
});
const meal = { name: 'Dal', calories: 300 } as any;

const weekDates = (offset: number, logs: Record<string, DailyLog> = {}) =>
  buildPeriodRange('weekly', offset, TODAY, logs).allDates;

describe('dayHasRecord', () => {
  it('is false for no log and for an empty log', () => {
    expect(dayHasRecord(undefined)).toBe(false);
    expect(dayHasRecord(log('2026-12-01'))).toBe(false);
  });

  it.each([
    ['a meal', { meals: [meal] }],
    ['water', { waterMl: 250 }],
    ['water entries', { waterEntries: [{ id: 'w' } as any] }],
    ['steps', { steps: 100 }],
    ['a weigh-in', { weightKg: 70 }],
    ['a logged activity', { activities: [{ id: 'a' } as any] }],
  ])('is true with %s', (_n, extra) => {
    expect(dayHasRecord(log('2026-12-01', extra as Partial<DailyLog>))).toBe(true);
  });
});

describe('selectOverviewState', () => {
  const pick = (logs: Record<string, DailyLog>, sessions: any[] | null, offset = 0) =>
    selectOverviewState({ dailyLogs: logs, sessions, periodDates: weekDates(offset, logs) });

  it('is first-time when nothing was ever recorded, even with empty day logs', () => {
    expect(pick({}, null)).toBe('first-time');
    expect(pick({ [TODAY]: log(TODAY) }, [])).toBe('first-time');
    expect(pick({}, [{ date: '2026-12-01', deleted: true }])).toBe('first-time');
  });

  it('is empty-period when records exist only outside the viewed period', () => {
    const logs = { '2026-12-02': log('2026-12-02', { meals: [meal] }) };
    expect(pick(logs, null, 0)).toBe('empty-period');
    expect(pick(logs, null, -2)).toBe('normal');
  });

  it('is normal when the period has a record of any kind, a training session included', () => {
    const logs = { '2026-12-02': log('2026-12-02', { meals: [meal] }) };
    expect(pick(logs, [{ date: '2026-12-15' }], 0)).toBe('normal');
    expect(pick({ [TODAY]: log(TODAY, { steps: 5 }) }, null, 0)).toBe('normal');
  });

  it('lets a session alone end the first-time state', () => {
    expect(pick({}, [{ date: '2026-12-02' }], 0)).toBe('empty-period');
  });
});

describe('findLatestRecordedOffset', () => {
  const find = (
    timeframe: 'weekly' | 'monthly' | 'yearly',
    offset: number,
    logs: Record<string, DailyLog>,
    sessions: any[] | null = null
  ) => findLatestRecordedOffset({ timeframe, offset, todayStr: TODAY, dailyLogs: logs, sessions });

  it('returns null without any record', () => {
    expect(find('weekly', 0, {})).toBeNull();
  });

  it('finds the nearest earlier week with a record', () => {
    // 2026-11-25 is in the week 23-29 Nov: three weeks before the current one
    const logs = { '2026-11-25': log('2026-11-25', { meals: [meal] }) };
    expect(find('weekly', 0, logs)).toBe(-3);
    expect(find('weekly', -2, logs)).toBe(-3);
  });

  it('returns null when every record is in or after the viewed period', () => {
    const logs = { '2026-11-25': log('2026-11-25', { meals: [meal] }) };
    expect(find('weekly', -3, logs)).toBeNull();
    expect(find('weekly', -5, logs)).toBeNull();
  });

  it('counts training sessions', () => {
    expect(find('weekly', 0, {}, [{ date: '2026-12-01' }])).toBe(-2);
  });

  it('works for months and years', () => {
    const logs = { '2026-09-10': log('2026-09-10', { steps: 10 }) };
    expect(find('monthly', 0, logs)).toBe(-3);
    expect(find('yearly', 0, logs)).toBeNull();
    const old = { '2025-03-10': log('2025-03-10', { steps: 10 }) };
    expect(find('yearly', 0, old)).toBe(-1);
  });
});

describe('periodCoverage', () => {
  it('counts only elapsed days and leaves today out while it is in progress', () => {
    // Wed 18 Nov 2026: Mon 16 and Tue 17 are over
    const dates = buildPeriodRange('weekly', 0, '2026-11-18', {}).allDates;
    const logs = {
      '2026-11-16': log('2026-11-16', { meals: [meal], steps: 10 }),
      '2026-11-18': log('2026-11-18', { meals: [meal], waterMl: 500 }),
    };
    const c = periodCoverage(logs, dates, '2026-11-18');
    expect(c).toMatchObject({ elapsed: 2, foodDays: 1, waterDays: 0, stepDays: 1 });
    // food on 1 of 2 days is half (fine), but water on 0 of 2 is under half
    expect(c.partial).toBe(true);
  });

  it('is partial when food or water appear on fewer than half of the elapsed days', () => {
    const dates = weekDates(-1); // 7-13 Dec, fully over
    const logs = {
      '2026-12-10': log('2026-12-10', { meals: [meal] }),
      '2026-12-11': log('2026-12-11', { meals: [meal] }),
      '2026-12-12': log('2026-12-12', { waterMl: 800 }),
      '2026-12-07': log('2026-12-07', { steps: 7000 }),
    };
    const c = periodCoverage(logs, dates, TODAY);
    expect(c).toMatchObject({ elapsed: 7, foodDays: 2, waterDays: 1, foodOrWaterDays: 3 });
    expect(c.partial).toBe(true);
  });

  it('is partial when only one of food or water is under half', () => {
    const dates = weekDates(-1);
    const logs: Record<string, DailyLog> = {};
    for (const d of dates) logs[d] = log(d, { meals: [meal] });
    logs[dates[0]] = log(dates[0], { meals: [meal], waterMl: 500 });
    expect(periodCoverage(logs, dates, TODAY).partial).toBe(true);
  });

  it('is not partial when food and water are both on half or more, or with no elapsed day yet', () => {
    const dates = weekDates(-1);
    const logs: Record<string, DailyLog> = {};
    for (const d of dates.slice(0, 4)) logs[d] = log(d, { meals: [meal], waterMl: 500 });
    expect(periodCoverage(logs, dates, TODAY).partial).toBe(false);
    // The current week on its first day: nothing is over yet
    expect(periodCoverage({}, weekDates(0), TODAY)).toMatchObject({ elapsed: 0, partial: false });
  });
});

describe('goalStatus', () => {
  const full = {
    dailyCalorieBudget: 2000,
    waterGoalMl: 2500,
    stepGoal: 8000,
    targetWeightKg: 68,
  };

  it('counts all five goals when every stored value is positive', () => {
    const s = goalStatus(full, 3);
    expect(s).toMatchObject({ setCount: 5, total: 5, missing: [] });
  });

  it('treats a value equal to the default as set', () => {
    expect(goalStatus({ ...full, stepGoal: 10000, waterGoalMl: 2500 }, 3).setCount).toBe(5);
  });

  it('reports absent, zero and non-numeric values as missing', () => {
    const s = goalStatus(
      { dailyCalorieBudget: 0, waterGoalMl: undefined, stepGoal: 8000, targetWeightKg: NaN } as any,
      3
    );
    expect(s.missing).toEqual(['calories', 'water', 'weight']);
    expect(s.setCount).toBe(2);
  });

  it('reports a missing weekly workout goal, but not when there is no training module', () => {
    expect(goalStatus(full, 0).missing).toEqual(['workouts']);
    expect(goalStatus(full, null).missing).toEqual([]);
    expect(goalStatus(null, null).setCount).toBe(1);
  });
});
