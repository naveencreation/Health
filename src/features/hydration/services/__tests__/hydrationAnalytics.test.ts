import { computeHydrationAnalytics, splitWaterByDay } from '../hydrationAnalytics';
import { buildPeriodRange, toReportBuckets } from '@/services/insights/periodRange';
import { DailyLog } from '@/types';
import { PeriodDay } from '@/services/insights/periodRange';

// Test buckets only spell out the fields the analytics read
type DayBucketItem = Partial<PeriodDay>;

jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
  MaterialCommunityIcons: 'MaterialCommunityIcons',
}));

describe('hydrationAnalytics', () => {
  it('computes water volume, completion percentage, and beverage breakdown', () => {
    const days: DayBucketItem[] = [
      {
        dateStr: '2026-03-30',
        dayNum: 30,
        dayName: 'Mon',
        log: {
          date: '2026-03-30',
          waterMl: 2000,
          waterEntries: [
            { id: '1', amountMl: 1500, beverageType: 'water', timestamp: '09:00' },
            { id: '2', amountMl: 500, beverageType: 'tea', timestamp: '14:00' },
          ],
        } as unknown as DailyLog,
      },
    ];

    const res = computeHydrationAnalytics(days as PeriodDay[], {}, 2500);
    expect(res.waterCompletionDays).toHaveLength(1);
    expect(res.waterCompletionDays[0].intakeMl).toBe(2000);
    expect(res.waterCompletionDays[0].goalMl).toBe(2500);
    expect(res.waterCompletionDays[0].completionPct).toBe(80); // (2000 / 2500) * 100

    expect(res.totalDrinkVolume).toBe(2000);
    expect(res.drinkTypesBreakdown).toHaveLength(2);
    expect(res.drinkTypesBreakdown[0].id).toBe('water');
    expect(res.drinkTypesBreakdown[0].amountMl).toBe(1500);
    expect(res.drinkTypesBreakdown[0].pct).toBe(75);
    expect(res.drinkTypesBreakdown[1].id).toBe('tea');
    expect(res.drinkTypesBreakdown[1].amountMl).toBe(500);
    expect(res.drinkTypesBreakdown[1].pct).toBe(25);
  });

  it('aggregates and averages water intake across bucket dates', () => {
    const dailyLogs: Record<string, DailyLog> = {
      '2026-03-01': { date: '2026-03-01', waterMl: 2000 } as DailyLog,
      '2026-03-02': { date: '2026-03-02', waterMl: 3000 } as DailyLog,
    };

    const days: DayBucketItem[] = [
      {
        dateStr: '2026-03-01',
        dayNum: 1,
        dayName: 'W1',
        monthDates: ['2026-03-01', '2026-03-02'],
      },
    ];

    const res = computeHydrationAnalytics(days as PeriodDay[], dailyLogs, 2500);
    expect(res.waterCompletionDays[0].intakeMl).toBe(2500);
    expect(res.waterCompletionDays[0].completionPct).toBe(100);
    // Logs without entries still show up as water, not as an empty donut
    expect(res.totalDrinkVolume).toBe(5000);
    expect(res.drinkTypesBreakdown).toEqual([
      expect.objectContaining({ id: 'water', amountMl: 5000, pct: 100 }),
    ]);
  });
});

describe('hydrationAnalytics on report buckets', () => {
  const logs = {
    '2026-11-01': { date: '2026-11-01', waterMl: 2000 },
    '2026-11-02': {
      date: '2026-11-02',
      waterMl: 1000,
      waterEntries: [
        { id: 'a', amountMl: 600, beverageType: 'water', timestamp: '09:00' },
        { id: 'b', amountMl: 300, beverageType: 'tea', timestamp: '10:00' },
        { id: 'c', amountMl: 100, beverageType: 'coffee', timestamp: '11:00' },
      ],
    },
  } as unknown as Record<string, DailyLog>;
  const buckets = toReportBuckets(buildPeriodRange('monthly', 0, '2026-11-10', logs));

  it('averages a block over its logged days and labels it W1', () => {
    const res = computeHydrationAnalytics(buckets, logs, 2000);
    expect(res.waterCompletionDays[0].intakeMl).toBe(1500);
    expect(res.waterCompletionDays[0].completionPct).toBe(75);
    expect(res.waterCompletionDays[0].dayNum).toBe('W1');
    expect(res.waterCompletionDays[1].intakeMl).toBe(0);
    expect(res.hydrateDays[0].intakeMl).toBe(1500);
  });

  it('averages the period completion over buckets with intake only', () => {
    expect(computeHydrationAnalytics(buckets, logs, 2000).avgCompletionPct).toBe(75);
    expect(computeHydrationAnalytics(buckets, {}, 2000).avgCompletionPct).toBe(100);
  });

  it('splits drinks across the whole period and sums to 100%', () => {
    const res = computeHydrationAnalytics(buckets, logs, 2000);
    expect(res.totalDrinkVolume).toBe(3000);
    expect(res.drinkTypesBreakdown[0].id).toBe('water');
    expect(res.drinkTypesBreakdown.reduce((s, d) => s + d.pct, 0)).toBe(100);
  });
});

describe('splitWaterByDay', () => {
  const day = (log?: Partial<DailyLog>): PeriodDay =>
    ({ dateStr: '2026-03-30', dayNum: 30, dayName: 'Mon', log }) as unknown as PeriodDay;

  it('splits plain water from other drinks, untyped entries count as water', () => {
    const [res] = splitWaterByDay([
      day({
        waterMl: 1000,
        waterEntries: [
          { id: '1', amountMl: 300, beverageType: '', loggedAt: '09:00' },
          { id: '2', amountMl: 200, beverageType: 'water', loggedAt: '10:00' },
          { id: '3', amountMl: 500, beverageType: 'tea', loggedAt: '11:00' },
        ],
      }),
    ]);
    expect(res).toEqual({ waterMl: 500, otherMl: 500 });
  });

  it('adds water not covered by entries to plain water', () => {
    const [res] = splitWaterByDay([
      day({
        waterMl: 900,
        waterEntries: [{ id: '1', amountMl: 400, beverageType: 'tea', loggedAt: '09:00' }],
      }),
    ]);
    expect(res).toEqual({ waterMl: 500, otherMl: 400 });
  });

  it('excludes alcohol from the split while preserving older untracked water', () => {
    const [result] = splitWaterByDay([
      day({
        waterMl: 1600,
        waterEntries: [
          { id: '1', amountMl: 500, beverageType: 'water', loggedAt: '09:00' },
          { id: '2', amountMl: 300, beverageType: 'tea', loggedAt: '10:00' },
          { id: '3', amountMl: 500, beverageType: 'beer', loggedAt: '11:00' },
        ],
      }),
    ]);
    expect(result).toEqual({ waterMl: 800, otherMl: 300 });
  });

  it('is null without entries', () => {
    expect(splitWaterByDay([day({ waterMl: 500 }), day()])).toEqual([null, null]);
  });
});

describe('alcohol and the water goal', () => {
  const {
    effectiveWaterMl,
    countsTowardWater,
    getHydrationFactor,
  } = require('@/services/domain/hydration');

  it('counts alcohol for 0 and every other drink fully', () => {
    ['beer', 'wine', 'liquor'].forEach(id => {
      expect(getHydrationFactor(id)).toBe(0);
      expect(countsTowardWater(id)).toBe(false);
    });
    ['water', 'coffee', 'tea', 'juice', 'soda', undefined].forEach(id => {
      expect(getHydrationFactor(id)).toBe(1);
      expect(countsTowardWater(id)).toBe(true);
    });
  });

  it('leaves alcohol out of the goal total but keeps untracked water', () => {
    expect(
      effectiveWaterMl({
        waterMl: 1100,
        waterEntries: [
          { amountMl: 300, beverageType: 'beer' },
          { amountMl: 500, beverageType: 'coffee' },
        ],
      })
    ).toBe(500 + 300); // 300 mL is not covered by any entry and counts as water
    expect(effectiveWaterMl({ waterMl: 600, waterEntries: [] })).toBe(600);
    expect(effectiveWaterMl(undefined)).toBe(0);
  });

  it('computes the completion charts from counted water only', () => {
    const { computeHydrationAnalytics } = require('../hydrationAnalytics');
    const log = {
      date: '2026-12-01',
      meals: [],
      activities: [],
      steps: 0,
      waterMl: 800,
      waterEntries: [
        { id: 'a', amountMl: 500, beverageType: 'water', loggedAt: '2026-12-01T08:00:00.000Z' },
        { id: 'b', amountMl: 300, beverageType: 'beer', loggedAt: '2026-12-01T20:00:00.000Z' },
      ],
    };
    const result = computeHydrationAnalytics(
      [{ dateStr: '2026-12-01', dayName: 'Tue', log }],
      { '2026-12-01': log },
      1000
    );
    expect(result.waterCompletionDays[0].intakeMl).toBe(500);
    expect(result.waterCompletionDays[0].completionPct).toBe(50);
  });
});
