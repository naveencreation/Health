import type { DailyLog, UserGoals } from '@/types';
import { buildPeriodRange } from '@/services/insights/periodRange';
import { calculateStepMetrics } from '@/services/domain/stepMetrics';
import { buildMovementDetail, movementHeadline } from '../movementDetail';

const TODAY = '2026-12-14'; // Monday; the week before is Mon 7 - Sun 13

const goals = { stepGoal: 6000, waterGoalMl: 2000 } as unknown as UserGoals;

const log = (date: string, steps: number): DailyLog =>
  ({ date, meals: [], waterMl: 0, steps, activities: [] }) as DailyLog;

// The design's week
const WEEK: Record<string, DailyLog> = Object.fromEntries(
  [3670, 9579, 7150, 6820, 9881, 5490, 4947].map((s, i) => {
    const date = `2026-12-${String(7 + i).padStart(2, '0')}`;
    return [date, log(date, s)];
  })
);

const build = (
  logs: Record<string, DailyLog>,
  offset = -1,
  timeframe: 'weekly' | 'monthly' | 'yearly' = 'weekly'
) =>
  buildMovementDetail({
    timeframe,
    range: buildPeriodRange(timeframe, offset, TODAY, logs),
    prevRange: buildPeriodRange(timeframe, offset - 1, TODAY, logs),
    dailyLogs: logs,
    userGoals: goals,
    todayStr: TODAY,
  }).detail;

describe('movementHeadline', () => {
  it('matches the design for four of seven days', () => {
    expect(movementHeadline({ hits: 4, logged: 7, timeframe: 'weekly' })).toEqual({
      headline: 'Finding your rhythm.',
      body: 'You reached your step goal on four days this week. Movement is becoming a consistent part of your recorded routine.',
    });
  });

  it('has a variant for each share of goal days', () => {
    expect(movementHeadline({ hits: 0, logged: 5, timeframe: 'weekly' }).headline).toBe(
      'Every step counts.'
    );
    expect(movementHeadline({ hits: 1, logged: 7, timeframe: 'weekly' }).headline).toBe(
      'A gentle start.'
    );
    expect(movementHeadline({ hits: 6, logged: 7, timeframe: 'weekly' }).headline).toBe(
      'Moving with purpose.'
    );
    expect(movementHeadline({ hits: 7, logged: 7, timeframe: 'weekly' }).headline).toBe(
      'A strong stride.'
    );
    expect(movementHeadline({ hits: 0, logged: 0, timeframe: 'weekly' }).headline).toBe(
      'Ready when you are.'
    );
  });

  it('uses the singular and the period word', () => {
    expect(movementHeadline({ hits: 1, logged: 2, timeframe: 'monthly' }).body).toContain(
      'on one day this month'
    );
    expect(movementHeadline({ hits: 3, logged: 5, timeframe: 'yearly' }).body).toContain(
      'in three months this year'
    );
  });
});

describe('buildMovementDetail (the design week)', () => {
  const d = build(WEEK);

  it('summarises the hero', () => {
    expect(d.hasData).toBe(true);
    expect(d.avgText).toBe('6,791');
    expect(d.pill).toBe('7 days logged');
    expect(d.delta?.text).toBe('13% above daily goal');
    expect(d.goalText).toBe('6,000 steps');
    expect(d.headline).toBe('Finding your rhythm.');
    expect(d.body).toContain('four days that week');
  });

  it('colours each bar and builds the readouts', () => {
    const bars = d.chart.bars;
    expect(bars.map(b => b.status)).toEqual([
      'below',
      'hit',
      'hit',
      'hit',
      'hit',
      'below',
      'below',
    ]);
    expect(bars[0].readout).toBe('Mon 7 Dec · 3,670 steps · Below daily goal');
    expect(bars[1].readout).toBe('Tue 8 Dec · 9,579 steps · Goal reached');
    expect(d.chart.axis.top).toBe(12000);
  });

  it('counts the goal days', () => {
    expect(d.consistency).toMatchObject({
      hits: 4,
      logged: 7,
      countText: '4',
      ofText: '/ 7 days',
      shareText: '57% of recorded days',
      percent: 57,
      ringCaption: 'Goal days',
      strip: 'row',
    });
    expect(d.consistency.cells.map(c => c.status)).toEqual([
      'miss',
      'hit',
      'hit',
      'hit',
      'hit',
      'miss',
      'miss',
    ]);
  });

  it('totals the steps with the shared step formulas', () => {
    const total = 3670 + 9579 + 7150 + 6820 + 9881 + 5490 + 4947;
    expect(d.totals.stepsText).toBe(total.toLocaleString());
    expect(d.totals.periodTag).toBe('That week');
    expect(d.totals.kcalText).toBe(calculateStepMetrics(total).calories.toLocaleString());
    expect(d.totals.distanceText).toBe(calculateStepMetrics(total).distanceKm.toFixed(1));
  });

  it('names the most and fewest steps', () => {
    expect(d.most).toEqual({ value: '9,881', caption: 'Friday, 11 Dec' });
    expect(d.fewest).toEqual({ value: '3,670', caption: 'Monday, 7 Dec' });
    expect(d.coverageValue).toBe('7/7');
    expect(d.coverageTitle).toBe('Days with step records');
  });

  it('has no comparison without a previous week', () => {
    expect(d.comparison).toEqual({ value: '—', caption: 'No comparison data available' });
  });
});

describe('buildMovementDetail edge cases', () => {
  it('compares with last week', () => {
    const logs = {
      ...WEEK,
      '2026-12-01': log('2026-12-01', 3000),
      '2026-12-02': log('2026-12-02', 3000),
    };
    expect(build(logs).comparison.value).toMatch(/^\+\d+%$/);
  });

  it('reports an empty period', () => {
    const d = build({});
    expect(d.hasData).toBe(false);
    expect(d.avgText).toBe('–');
    expect(d.delta).toBeNull();
    expect(d.most).toBeNull();
  });

  it('has a month calendar and a year without a strip', () => {
    const m = build(WEEK, -1, 'monthly');
    expect(m.consistency.strip).toBe('calendar');
    expect(m.consistency.cells).toHaveLength(30);
    // 1 Nov 2026 is a Sunday: six empty cells in a Monday-first grid
    expect(m.consistency.leadingBlanks).toBe(6);
    const y = build(WEEK, 0, 'yearly');
    expect(y.consistency.strip).toBe('none');
    expect(y.consistency.ringCaption).toBe('Goal months');
    expect(y.totals.periodTag).toBe('This year');
    expect(y.mostLabel).toBe('Highest monthly average');
    expect(y.coverageTitle).toBe('Months with step records');
    expect(y.chart.bars).toHaveLength(12);
  });
});

describe('movementHeadline for a past period', () => {
  it("says 'that week' instead of 'this week'", () => {
    const h = movementHeadline({ hits: 4, logged: 7, timeframe: 'weekly', isCurrent: false });
    expect(h.body).toContain('that week');
    expect(h.body).not.toContain('this week');
  });
});

