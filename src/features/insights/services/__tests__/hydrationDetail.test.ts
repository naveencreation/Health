import type { DailyLog, UserGoals } from '@/types';
import { buildPeriodRange } from '@/services/insights/periodRange';
import { buildHydrationDetail, hydrationHeadline } from '../hydrationDetail';

const TODAY = '2026-12-13'; // Sunday; the week is Mon 7 - Sun 13

const goals = { waterGoalMl: 3300, stepGoal: 6000 } as unknown as UserGoals;

const log = (date: string, over: Partial<DailyLog>): DailyLog =>
  ({ date, meals: [], waterMl: 0, steps: 0, activities: [], ...over }) as DailyLog;

const entry = (id: string, amountMl: number, beverageType: string) => ({
  id,
  amountMl,
  beverageType,
  loggedAt: '2026-12-11T09:00:00.000Z',
});

const build = (
  logs: Record<string, DailyLog>,
  offset = 0,
  timeframe: 'weekly' | 'monthly' | 'yearly' = 'weekly'
) =>
  buildHydrationDetail({
    timeframe,
    range: buildPeriodRange(timeframe, offset, TODAY, logs),
    prevRange: buildPeriodRange(timeframe, offset - 1, TODAY, logs),
    dailyLogs: logs,
    userGoals: goals,
    todayStr: TODAY,
  }).detail;

describe('hydrationHeadline', () => {
  const base = { elapsed: 7, avgMl: 800, goalMl: 3300, timeframe: 'weekly' as const };

  it('asks for consistency when fewer than half the days are recorded', () => {
    expect(hydrationHeadline({ ...base, logged: 2 })).toEqual({
      headline: 'A little more consistency.',
      body: 'Two days have drink records. Regular logging will help reveal your hydration patterns.',
    });
  });

  it('uses the singular for one day', () => {
    expect(hydrationHeadline({ ...base, logged: 1 }).body).toMatch(/^One day has a drink record/);
  });

  it('is calm with no records', () => {
    expect(hydrationHeadline({ ...base, logged: 0 }).headline).toBe('Nothing recorded yet.');
  });

  it('separates a mid coverage that reaches the goal from one that does not', () => {
    expect(hydrationHeadline({ ...base, logged: 4, avgMl: 3500 }).headline).toBe(
      'On track with your goal.'
    );
    expect(hydrationHeadline({ ...base, logged: 4 }).headline).toBe('Building a good habit.');
  });

  it('celebrates full coverage', () => {
    expect(hydrationHeadline({ ...base, logged: 7, avgMl: 3500 }).headline).toBe(
      'Beautifully hydrated.'
    );
    const steady = hydrationHeadline({ ...base, logged: 7, avgMl: 1650 });
    expect(steady.headline).toBe('Steady and consistent.');
    expect(steady.body).toContain('50% of your goal');
  });

  it('counts months in the year view', () => {
    const y = hydrationHeadline({ ...base, logged: 2, elapsed: 12, timeframe: 'yearly' });
    expect(y.body).toMatch(/^Two months have drink records/);
  });
});

describe('buildHydrationDetail', () => {
  const logs = {
    '2026-12-11': log('2026-12-11', { waterMl: 300, waterEntries: [entry('a', 300, 'water')] }),
    '2026-12-12': log('2026-12-12', {
      waterMl: 1200,
      waterEntries: [entry('b', 1000, 'water'), entry('c', 200, 'coffee')],
    }),
  };

  it('summarises the hero from the counted days', () => {
    const d = build(logs);
    expect(d.hasData).toBe(true);
    expect(d.avgText).toBe('0.8');
    expect(d.goalText).toBe('3.3 L');
    expect(d.percentText).toBe('23%');
    expect(d.limited).toBe(true);
    expect(d.headline).toBe('A little more consistency.');
    expect(d.coverage.text).toBe('2 of 7 days');
    expect(d.coverage.flags).toEqual([false, false, false, false, true, true, false]);
    expect(d.atGoal).toBe('0/2');
  });

  it('is not limited once half the days are recorded', () => {
    const more = {
      ...logs,
      '2026-12-07': log('2026-12-07', { waterMl: 1000 }),
      '2026-12-08': log('2026-12-08', { waterMl: 1000 }),
    };
    expect(build(more).limited).toBe(false);
  });

  it('builds readouts and stubs per bar', () => {
    const d = build(logs);
    const bars = d.chart.bars;
    expect(bars[0].readout).toBe('Mon 7 Dec · No entries');
    expect(bars[0].started).toBe(true);
    expect(bars[4].readout).toBe('Fri 11 Dec · 0.3 L');
    expect(bars[5].readout).toBe('Sat 12 Dec · 1.2 L (water 1, other 0.2)');
    expect(bars[5].otherMl).toBeGreaterThan(0);
    expect(bars[5].waterMl + bars[5].otherMl).toBe(1200);
    expect(d.chart.axis.top).toBe(3300);
  });

  it('splits plain water from other drinks', () => {
    const d = build(logs);
    expect(d.mix?.totalText).toBe('1.5');
    expect(d.mix?.waterPct).toBe(Math.round((1300 / 1500) * 100));
    expect(d.mix?.otherText).toBe('0.2 L');
    expect(d.mix?.topOther).toBe('Coffee');
  });

  it('counts water without drink entries as plain water', () => {
    const d = build({ '2026-12-11': log('2026-12-11', { waterMl: 1500 }) });
    expect(d.mix).toMatchObject({ waterPct: 100, otherPct: 0, otherText: '0 L', topOther: null });
  });

  it('names the highest and lowest recorded day, leaving out today', () => {
    const d = build({
      ...logs,
      '2026-12-13': log('2026-12-13', { waterMl: 5000 }),
    });
    expect(d.highest).toEqual({ value: '1.2', caption: 'Saturday, 12 Dec' });
    expect(d.lowest).toEqual({ value: '0.3', caption: 'Friday, 11 Dec' });
  });

  it('has no lowest day with a single recorded day', () => {
    const d = build({ '2026-12-11': logs['2026-12-11'] });
    expect(d.highest?.value).toBe('0.3');
    expect(d.lowest).toBeNull();
  });

  it('asks for more logs when there is nothing to compare', () => {
    expect(build(logs).comparison).toEqual({ value: '—', caption: 'More complete logs needed' });
  });

  it('compares with last week when both have records', () => {
    const d = build({
      ...logs,
      '2026-12-05': log('2026-12-05', { waterMl: 600 }),
      '2026-12-06': log('2026-12-06', { waterMl: 600 }),
    });
    expect(d.comparison.value).toBe('+25%');
    expect(d.comparison.caption).toMatch(/^Up 25% vs/);
    expect(d.comparisonTitle).toBe('Compared with last week');
  });

  it('reports an empty period', () => {
    const d = build({});
    expect(d.hasData).toBe(false);
    expect(d.avgText).toBe('–');
    expect(d.mix).toBeNull();
    expect(d.highest).toBeNull();
  });

  it('adapts to Month and Year', () => {
    const m = build(logs, 0, 'monthly');
    expect(m.chart.bars).toHaveLength(31);
    expect(m.mixPeriod).toBe('This month');
    expect(m.coverage.text).toBe('2 of 13 days');
    const y = build(logs, 0, 'yearly');
    expect(y.chart.bars).toHaveLength(12);
    expect(y.mixPeriod).toBe('This year');
    expect(y.coverage.text).toBe('1 of 12 months');
    expect(y.highestLabel).toBe('Highest monthly average');
    expect(y.comparisonTitle).toBe('Compared with last year');
    expect(y.chart.bars[11].readout).toMatch(/^December · .* a day on average/);
  });
});
