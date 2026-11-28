import { computeWeightAnalytics } from '../weightAnalytics';
import { buildPeriodRange, toReportBuckets } from '@/services/insights/periodRange';
import { DailyLog, UserGoals } from '@/types';
import { PeriodDay } from '@/services/insights/periodRange';

// Test buckets only spell out the fields the analytics read
type DayBucketItem = Partial<PeriodDay>;
import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';

describe('weightAnalytics', () => {
  it('computes trend days and weight summary in kg', () => {
    const days: DayBucketItem[] = [
      {
        dateStr: '2026-03-01',
        dayNum: 1,
        dayName: 'Sun',
        log: { date: '2026-03-01', weightKg: 72 } as unknown as DailyLog,
      },
      {
        dateStr: '2026-03-02',
        dayNum: 2,
        dayName: 'Mon',
        log: { date: '2026-03-02', weightKg: 71.5 } as unknown as DailyLog,
      },
    ];

    const goals: UserGoals = {
      ...BIOMETRIC_DEFAULTS,
      startWeightKg: 74,
      targetWeightKg: 68,
    };

    const res = computeWeightAnalytics(days as PeriodDay[], {}, 72, goals, 'kg');

    expect(res.weightTrendDays).toHaveLength(2);
    expect(res.weightTrendDays[0].weightKg).toBe(72);
    expect(res.weightTrendDays[0].displayWeight).toBe(72);
    expect(res.weightTrendDays[1].weightKg).toBe(71.5);
    expect(res.weightTrendDays[1].displayWeight).toBe(71.5);

    expect(res.weightSummary.startWeightKg).toBe(74);
    expect(res.weightSummary.currentWeightKg).toBe(71.5);
    expect(res.weightSummary.targetWeightKg).toBe(68);
    expect(res.weightSummary.netChangeKg).toBe(-0.5); // last - first weigh-in this period
    expect(res.weightSummary.avgWeightKg).toBe(71.75);
    expect(res.weightSummary.unit).toBe('kg');
  });

  it('computes trend days and unit conversions for lbs', () => {
    const days: DayBucketItem[] = [
      {
        dateStr: '2026-03-01',
        dayNum: 1,
        dayName: 'Sun',
        log: { date: '2026-03-01', weightKg: 70 } as unknown as DailyLog,
      },
    ];

    const res = computeWeightAnalytics(days as PeriodDay[], {}, 70, null, 'lbs');

    expect(res.weightTrendDays[0].displayWeight).toBe(154.3); // 70 * 2.20462
    expect(res.weightSummary.currentWeightKg).toBe(70);
    expect(res.weightSummary.targetWeightKg).toBeUndefined(); // no invented goal
    expect(res.weightSummary.unit).toBe('lbs');
  });

  it('leaves days without a weigh-in empty and averages bucket weigh-ins from logs', () => {
    const dailyLogs: Record<string, DailyLog> = {
      '2026-02-20': { date: '2026-02-20', weightKg: 75 } as unknown as DailyLog,
      '2026-03-01': { date: '2026-03-01', weightKg: 72 } as unknown as DailyLog,
      '2026-03-03': { date: '2026-03-03', weightKg: 71 } as unknown as DailyLog,
    };
    const weekly: DayBucketItem[] = [
      { dateStr: '2026-03-05', dayNum: 5, dayName: 'Thu', log: undefined },
    ];
    const buckets: DayBucketItem[] = [
      { dateStr: '2026-03-01', dayNum: 1, dayName: 'W1', monthDates: ['2026-03-01', '2026-03-03'] },
      { dateStr: '2026-03-08', dayNum: 2, dayName: 'W2', monthDates: ['2026-03-08'] },
    ];

    const empty = computeWeightAnalytics(weekly as PeriodDay[], dailyLogs, 80, null);
    expect(empty.weightTrendDays[0].displayWeight).toBeNull();
    expect(empty.weightSummary.avgWeightKg).toBeNull();
    expect(empty.weightSummary.currentWeightKg).toBe(71); // latest weigh-in before the period

    const res = computeWeightAnalytics(buckets as PeriodDay[], dailyLogs, 80, null);
    expect(res.weightTrendDays[0].weightKg).toBe(71.5);
    expect(res.weightTrendDays[1].weightKg).toBeNull();
    expect(res.weightSummary.netChangeKg).toBe(-1);
  });
});

describe('weightAnalytics on report buckets', () => {
  const logs = {
    '2026-11-02': { date: '2026-11-02', weightKg: 80 },
    '2026-11-04': { date: '2026-11-04', weightKg: 79 },
    '2026-11-10': { date: '2026-11-10', weightKg: 78 },
  } as unknown as Record<string, DailyLog>;
  const buckets = toReportBuckets(buildPeriodRange('monthly', 0, '2026-11-12', logs));

  it('averages weigh-ins per block and leaves empty blocks null', () => {
    const res = computeWeightAnalytics(buckets, logs, 90, null, 'kg');
    expect(res.weightTrendDays[0].weightKg).toBe(79.5);
    expect(res.weightTrendDays[1].weightKg).toBe(78);
    expect(res.weightTrendDays[2].weightKg).toBeNull();
    expect(res.weightTrendDays[0].dayNum).toBe('W1');
  });

  it('summarises the period from its real weigh-ins', () => {
    const { weightSummary } = computeWeightAnalytics(buckets, logs, 90, null, 'kg');
    expect(weightSummary.currentWeightKg).toBe(78);
    expect(weightSummary.netChangeKg).toBe(-2);
    expect(weightSummary.avgWeightKg).toBe(79);
  });

  it('converts to pounds from the unit alone', () => {
    const { weightTrendDays } = computeWeightAnalytics(buckets, logs, 90, null, 'lbs');
    expect(weightTrendDays[1].displayWeight).toBe(172);
  });

  it('falls back to the profile weight without weigh-ins', () => {
    const { weightSummary } = computeWeightAnalytics(buckets, {}, 90, null, 'kg');
    expect(weightSummary.currentWeightKg).toBe(90);
    expect(weightSummary.netChangeKg).toBeNull();
  });
});
