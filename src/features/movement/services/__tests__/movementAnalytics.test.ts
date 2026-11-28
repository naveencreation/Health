import { computeAllTimeStepSummary, computeMovementAnalytics } from '../movementAnalytics';
import { buildPeriodRange, toReportBuckets } from '@/services/insights/periodRange';
import { DailyLog } from '@/types';
import { PeriodDay } from '@/services/insights/periodRange';

// Test buckets only spell out the fields the analytics read
type DayBucketItem = Partial<PeriodDay>;

describe('movementAnalytics', () => {
  it('computes steps, distance, calories, duration and summaries for single-day logs', () => {
    const days: DayBucketItem[] = [
      {
        dateStr: '2026-03-30',
        dayNum: 30,
        dayName: 'Mon',
        log: {
          date: '2026-03-30',
          steps: 10000,
        } as unknown as DailyLog,
      },
    ];

    const res = computeMovementAnalytics(days as PeriodDay[], {}, 10000);
    expect(res.stepDays).toHaveLength(1);
    expect(res.stepDays[0].steps).toBe(10000);
    expect(res.stepDays[0].goalSteps).toBe(10000);
    expect(res.stepDays[0].completionPct).toBe(100);

    expect(res.stepSummary.totalSteps).toBe(10000);
    expect(res.stepSummary.totalCalories).toBeGreaterThan(0);
    expect(res.stepSummary.totalDistanceKm).toBeGreaterThan(0);
    expect(res.stepSummary.totalDurationMinutes).toBe(100); // ~100 steps/min, not body weight
    expect(res.timeDays[0].durationMinutes).toBe(100);
  });

  it('aggregates step counts over bucket dates and averages them', () => {
    const dailyLogs: Record<string, DailyLog> = {
      '2026-03-01': { date: '2026-03-01', steps: 6000 } as unknown as DailyLog,
      '2026-03-02': { date: '2026-03-02', steps: 8000 } as unknown as DailyLog,
    };

    const days: DayBucketItem[] = [
      {
        dateStr: '2026-03-01',
        dayNum: 1,
        dayName: 'W1',
        monthDates: ['2026-03-01', '2026-03-02'],
      },
    ];

    const res = computeMovementAnalytics(days as PeriodDay[], dailyLogs, 10000);
    expect(res.stepDays[0].steps).toBe(7000); // (6000 + 8000) / 2
    expect(res.stepDays[0].completionPct).toBe(70);
    expect(res.stepSummary.totalSteps).toBe(14000); // real sum, not the bucket average
  });

  it('reports zero duration for days without steps', () => {
    const days: DayBucketItem[] = [
      { dateStr: '2026-03-31', dayNum: 31, dayName: 'Tue', log: undefined },
    ];
    const res = computeMovementAnalytics(days as PeriodDay[], {}, 10000);
    expect(res.timeDays[0].durationMinutes).toBe(0);
    expect(res.stepSummary.totalDurationMinutes).toBe(0);
  });
});

describe('movementAnalytics on report buckets', () => {
  const logs = {
    '2026-11-01': { date: '2026-11-01', steps: 6000 },
    '2026-11-03': { date: '2026-11-03', steps: 10000 },
    '2026-11-09': { date: '2026-11-09', steps: 4000 },
  } as unknown as Record<string, DailyLog>;

  const range = buildPeriodRange('monthly', 0, '2026-11-10', logs);
  const buckets = toReportBuckets(range);

  it('averages a block over its logged days, not its calendar days', () => {
    const res = computeMovementAnalytics(buckets, logs, 8000);
    expect(res.stepDays[0].steps).toBe(8000); // (6000 + 10000) / 2, not / 7
    expect(res.stepDays[0].dayNum).toBe('W1');
    expect(res.stepDays[1].steps).toBe(4000);
    expect(res.stepDays[2].steps).toBe(0); // the days ahead stay empty, they are not averaged in
    expect(res.stepDays[0].completionPct).toBe(100);
  });

  it('keeps real totals and averages the period over logged days only', () => {
    const res = computeMovementAnalytics(buckets, logs, 8000);
    expect(res.stepSummary.totalSteps).toBe(20000);
    expect(res.periodAverages.loggedDays).toBe(3);
    expect(res.periodAverages.avgSteps).toBe(6667);
    expect(res.periodAverages.avgDurationMinutes).toBe(67); // 200 min / 3 days, no floor for empty days
  });

  it('shows no minutes for a day without steps', () => {
    const res = computeMovementAnalytics(buckets, logs, 8000);
    expect(res.timeDays[2].durationMinutes).toBe(0);
    expect(res.calorieBurnDays[2].calories).toBe(0);
  });

  it('has zero averages when nothing is logged', () => {
    const res = computeMovementAnalytics(buckets, {}, 8000);
    expect(res.periodAverages).toEqual({
      loggedDays: 0,
      avgSteps: 0,
      avgCalories: 0,
      avgDistanceKm: 0,
      avgDurationMinutes: 0,
    });
  });

  it('sums every step ever logged for the all-time card', () => {
    const all = computeAllTimeStepSummary(logs);
    expect(all.totalSteps).toBe(20000);
    expect(all.totalDurationMinutes).toBe(200);
    expect(computeAllTimeStepSummary({}).totalDurationMinutes).toBe(0);
  });
});
