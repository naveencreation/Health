import { buildOverviewTrend, buildPeriodChange } from '../metricTrend';
import type { CalorieSeries, StepSeries, WaterSeries, WeightSeries } from '../metricSeries.types';

const sum = (hits: number, elapsed: number, avg = 1800) => ({
  avg,
  diff: 0,
  hits,
  elapsed,
  max: avg,
  min: avg,
});

const calories = (hits: number, elapsed: number): CalorieSeries => ({
  metric: 'calories',
  values: [],
  goal: 1850,
  summary: sum(hits, elapsed),
  hasData: true,
  elapsed,
  protein: { avg: 0, target: 0 },
  macroKcal: [],
  macroAvg: { protein: 0, carbs: 0, fat: 0, targets: { protein: 0, carbs: 0, fat: 0 } },
});

const steps = (avg: number): StepSeries => ({
  metric: 'steps',
  values: [],
  goal: 8000,
  summary: sum(4, 7, avg),
  hasData: true,
  elapsed: 7,
  movement: { totalSteps: 56000, distanceKm: 40.04, burnedKcal: 2240 },
});

const water = (values: number[], topDrink: WaterSeries['water']['topDrink']): WaterSeries => ({
  metric: 'water',
  values,
  goal: 2000,
  summary: sum(values.filter(v => v >= 2000).length, values.length, 2000),
  hasData: true,
  elapsed: values.length,
  waterSplit: [],
  water: { totalMl: values.reduce((a, b) => a + b, 0), topDrink },
});

const weight = (over: Partial<WeightSeries['weight']>): WeightSeries => ({
  metric: 'weight',
  values: [],
  goal: null,
  summary: null,
  hasData: true,
  elapsed: 7,
  weight: {
    unit: 'kg',
    unitFactor: 1,
    currentKg: 80,
    netChangeKg: -1,
    targetKg: 75,
    loggedCount: 3,
    ...over,
  },
});

describe('buildOverviewTrend', () => {
  it('has nothing to say without data', () => {
    expect(buildOverviewTrend({ ...calories(0, 0), summary: null }, null, true)).toEqual({
      trend: null,
    });
    expect(buildOverviewTrend({ ...weight({}), hasData: false }, null, true)).toEqual({
      trend: null,
    });
  });

  describe('calories', () => {
    it('compares zone days with last week', () => {
      const up = buildOverviewTrend(calories(5, 7), calories(3, 7), true);
      expect(up.trend).toEqual({
        text: '5 of 7 days in your zone',
        tone: 'good',
        icon: 'trending-up',
      });
      expect(up.note).toBe('Up from 3 of 7 last week');
      expect(buildOverviewTrend(calories(2, 7), calories(3, 7), true).note).toBe(
        'Down from 3 of 7 last week'
      );
      expect(buildOverviewTrend(calories(3, 7), calories(3, 7), true).note).toBe(
        'Same as 3 of 7 last week'
      );
    });

    it('judges on half the elapsed days when there is no previous week', () => {
      expect(buildOverviewTrend(calories(2, 4), null, true).trend?.tone).toBe('good');
      const low = buildOverviewTrend(calories(1, 4), null, true);
      expect(low.trend?.tone).toBe('neutral');
      expect(low.note).toBe('Your zone is your goal, give or take 10%');
    });
  });

  describe('steps', () => {
    it('reports the percent change in the average', () => {
      expect(buildOverviewTrend(steps(11000), steps(10000), true).trend).toEqual({
        text: 'Trending up 10% this week',
        tone: 'good',
        icon: 'trending-up',
      });
      expect(buildOverviewTrend(steps(9000), steps(10000), true).trend).toMatchObject({
        text: 'Trending down 10% this week',
        tone: 'neutral',
      });
      expect(buildOverviewTrend(steps(10000), steps(10000), true).trend?.text).toBe(
        'Holding steady this week'
      );
    });

    it('falls back to goal days without a previous week', () => {
      const o = buildOverviewTrend(steps(10000), null, true);
      expect(o.trend?.text).toBe('4 of 7 days at goal');
      expect(o.note).toBe('40.0 km walked · 2,240 kcal burned');
    });
  });

  describe('water', () => {
    const week = [2000, 2200, 2100, 1500, 2000, 2400, 1000];

    it('names a goal streak of two days or more', () => {
      const o = buildOverviewTrend(water([500, 2000, 2000, 2000], null), null, false);
      expect(o.trend).toEqual({ text: '3-day goal streak', tone: 'good', icon: 'flame' });
      expect(o.note).toBe('6.5 L total');
    });

    it('does not break a streak on today when it is still in progress', () => {
      const values = [2000, 2000, 2000, 900];
      expect(buildOverviewTrend(water(values, null), null, true).trend?.text).toBe(
        '3-day goal streak'
      );
      expect(buildOverviewTrend(water(values, null), null, false).trend?.text).toBe(
        '3 of 4 days at goal'
      );
    });

    it('mentions the top drink in the note', () => {
      const o = buildOverviewTrend(water(week, { name: 'Tea', pct: 40 }), null, true);
      expect(o.note).toContain('mostly tea (40%)');
    });
  });

  describe('weight', () => {
    it('is good when moving toward the target, in the user unit', () => {
      const o = buildOverviewTrend(
        weight({ unit: 'lbs', unitFactor: 2.2, netChangeKg: -1, currentKg: 80, targetKg: 75 }),
        null,
        true
      );
      expect(o.trend).toEqual({
        text: 'Down 2.2 lbs this week',
        tone: 'good',
        icon: 'trending-down',
      });
      expect(o.note).toBe('11.0 lbs to go');
    });

    it('is neutral when moving away, or when there is no target', () => {
      expect(buildOverviewTrend(weight({ netChangeKg: 1 }), null, true).trend?.tone).toBe(
        'neutral'
      );
      expect(buildOverviewTrend(weight({ targetKg: undefined }), null, true).trend?.tone).toBe(
        'neutral'
      );
    });

    it('treats tiny changes as steady and a single weigh-in as no change yet', () => {
      expect(buildOverviewTrend(weight({ netChangeKg: 0.04 }), null, true).trend?.text).toBe(
        'Holding steady this week'
      );
      expect(buildOverviewTrend(weight({ netChangeKg: null }), null, true).trend?.text).toBe(
        '1 weigh-in this week'
      );
    });

    it('says when the goal weight is reached', () => {
      expect(buildOverviewTrend(weight({ currentKg: 75 }), null, true).note).toBe(
        'You are at your goal weight'
      );
    });
  });
});

describe('buildPeriodChange', () => {
  it('is null with nothing to compare', () => {
    expect(buildPeriodChange('steps', null, 100, 'last week')).toBeNull();
    expect(buildPeriodChange('steps', 100, null, 'last week')).toBeNull();
  });

  it('words an up and a down change', () => {
    expect(buildPeriodChange('steps', 110, 100, 'last week')).toEqual({
      text: 'Up 10% vs last week',
      direction: 'up',
      tone: 'good',
    });
    expect(buildPeriodChange('steps', 90, 100, 'last week')).toEqual({
      text: 'Down 10% vs last week',
      direction: 'down',
      tone: 'neutral',
    });
  });

  it('only calls a rise good where more is better', () => {
    expect(buildPeriodChange('water', 110, 100, 'last month')?.tone).toBe('good');
    expect(buildPeriodChange('calories', 110, 100, 'last month')?.tone).toBe('neutral');
    expect(buildPeriodChange('weight', 110, 100, 'last month')?.tone).toBe('neutral');
  });

  it('says same for an unchanged average', () => {
    expect(buildPeriodChange('water', 100, 100, 'last week')).toEqual({
      text: 'Same as last week',
      direction: 'same',
      tone: 'neutral',
    });
  });
});
