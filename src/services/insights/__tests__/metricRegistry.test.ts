import {
  GOAL_RULE,
  INSIGHT_METRICS,
  METRICS,
  buildDetailTiles,
  buildTotalLine,
  type DetailContext,
  formatBucketValue,
} from '../metricRegistry';
import type { CalorieSeries, MetricSeries, StepSeries, WeightSeries } from '../metricSeries.types';
import { CALORIE_ZONE_FRACTION, meetsGoal } from '../seriesSummary';

const summary = {
  avg: 1800,
  diff: -50,
  hits: 3,
  elapsed: 5,
  logged: 4,
  completeBuckets: 5,
  partialToday: false,
  max: 2000,
  min: 1500,
};

const calories: CalorieSeries = {
  metric: 'calories',
  values: [1800, 0],
  goal: 1850,
  summary,
  hasData: true,
  elapsed: 5,
  protein: { avg: 80, target: 100 },
  macroKcal: [],
  macroAvg: { protein: 80, carbs: 200, fat: 60, targets: { protein: 100, carbs: 250, fat: 70 } },
};

const steps: StepSeries = {
  metric: 'steps',
  values: [8000, 12000],
  goal: 8000,
  summary: { ...summary, avg: 10000, max: 12000 },
  hasData: true,
  elapsed: 2,
  movement: { totalSteps: 20000, distanceKm: 14, burnedKcal: 800 },
};

const weight: WeightSeries = {
  metric: 'weight',
  values: [80.2, null, 79.6],
  goal: null,
  summary: null,
  hasData: true,
  elapsed: 3,
  weight: {
    unit: 'kg',
    unitFactor: 1,
    currentKg: 79.6,
    netChangeKg: -0.6,
    targetKg: 75,
    loggedCount: 2,
    lastWeighIn: null,
  },
};

describe('metric registry', () => {
  it('describes every metric completely', () => {
    expect(Object.keys(METRICS).sort()).toEqual([...INSIGHT_METRICS].sort());
    INSIGHT_METRICS.forEach(id => {
      const m = METRICS[id];
      expect(m.id).toBe(id);
      expect(m.title).toBeTruthy();
      expect(m.noun).toBeTruthy();
      expect(m.color).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(m.empty.message).toBeTruthy();
      expect(m.empty.hint).toBeTruthy();
      expect(m.noValueLabel).toBeTruthy();
      expect(m.formatValue(1234.5, 'kg')).toBeTruthy();
      expect(typeof m.risingIsGood).toBe('boolean');
    });
  });

  it('gives every metric with a daily goal a rule, and weight none', () => {
    expect(METRICS.calories.goalRule).toBe(GOAL_RULE.calories);
    expect(METRICS.steps.goalRule).toBe('floor');
    expect(METRICS.water.goalRule).toBe('floor');
    expect(METRICS.weight.goalRule).toBeNull();
  });

  it('uses distinct chart colours', () => {
    const colours = INSIGHT_METRICS.map(id => METRICS[id].color);
    expect(new Set(colours).size).toBe(colours.length);
  });

  it('formats a bucket value, or says nothing is logged', () => {
    expect(formatBucketValue('calories', 1850)).toBe('1,850 kcal');
    expect(formatBucketValue('steps', 9000)).toBe('9,000 steps');
    expect(formatBucketValue('water', 1500)).toBe('1.5 L');
    expect(formatBucketValue('weight', 79.64, 'lbs')).toBe('79.6 lbs');
    expect(formatBucketValue('calories', 0)).toBe('No meals');
    expect(formatBucketValue('water', null)).toBe('No drinks logged');
    expect(formatBucketValue('weight', null)).toBe('No weigh-in');
  });
});

describe('detail tiles and footer', () => {
  const day: Omit<DetailContext, 'avg'> = { bucket: 'day', logged: [1800] };

  it('builds three tiles per metric', () => {
    [calories, steps, weight].forEach((s: MetricSeries) => {
      expect(buildDetailTiles(s, { ...day, avg: 1800 })).toHaveLength(3);
    });
  });

  it('shows dashes when nothing is logged', () => {
    const tiles = buildDetailTiles({ ...calories, summary: null }, { ...day, avg: null });
    expect(tiles[0]).toEqual({ label: 'Average', value: '–', unit: undefined });
    expect(tiles[1].value).toBe('–');
    // No "/0" denominator
    expect(tiles[2]).toEqual({ label: 'In zone', value: '–', unit: undefined });
  });

  it('names the bucket in the steps tiles', () => {
    const tiles = buildDetailTiles(steps, { avg: 10000, bucket: 'month', logged: [] });
    expect(tiles.map(t => t.label)).toEqual(['Average', 'Best month', 'Goal months']);
    expect(tiles[2]).toEqual({ label: 'Goal months', value: '3', unit: '/4 logged' });
  });

  it('shows the weight change with its sign and unit', () => {
    const tiles = buildDetailTiles(weight, { avg: 79.9, bucket: 'day', logged: [80.2, 79.6] });
    expect(tiles[0]).toEqual({ label: 'Latest', value: '79.6', unit: 'kg' });
    // Loss toward the 75 kg target reads as good
    expect(tiles[1]).toEqual({ label: 'Change', value: '−0.6', unit: 'kg', tone: 'good' });
    // Month view: no weekly target wording
    expect(tiles[2]).toEqual({ label: 'Weigh-ins', value: '2', unit: 'logged' });
  });

  it('shows the latest weigh-in rather than the last monthly average', () => {
    const tiles = buildDetailTiles(weight, { avg: 79.9, bucket: 'month', logged: [79.9] });
    expect(tiles[0].value).toBe('79.6');
  });

  it('tints a gain away from the goal and reads weigh-ins against the weekly target', () => {
    const gain: WeightSeries = {
      ...weight,
      weight: { ...weight.weight, netChangeKg: 6, targetKg: 75, currentKg: 87 },
    };
    const tiles = buildDetailTiles(gain, {
      avg: 85,
      bucket: 'month',
      logged: [81, 87],
      timeframe: 'weekly',
    });
    expect(tiles[1]).toMatchObject({ value: '+6.0', tone: 'bad' });
    expect(tiles[2].unit).toBe('logged');
  });

  it('puts a unit on every numeric calorie and step tile', () => {
    const cal = buildDetailTiles(calories, { ...day, avg: 1800 });
    expect(cal.map(t => t.unit)).toEqual(['kcal', 'kcal', '/4 logged']);
    const st = buildDetailTiles(steps, { ...day, avg: 10000 });
    expect(st.map(t => t.unit)).toEqual(['steps', 'steps', '/4 logged']);
  });

  it('says "So far today" when only today is logged', () => {
    const partial = { ...calories, summary: { ...summary, logged: 1, partialToday: true } };
    expect(buildDetailTiles(partial, { ...day, avg: 550 })[0].label).toBe('So far today');
  });

  it('writes the footer line per metric', () => {
    expect(buildTotalLine(steps, 'so far this week', { ...day, avg: 1 })).toBe(
      '20k steps so far this week'
    );
    expect(
      buildTotalLine(calories, 'so far this week', { bucket: 'day', avg: 1, logged: [1, 2] })
    ).toBe('Logged on 2 of 5 days this week');
    expect(buildTotalLine(weight, 'in Nov 2026', { ...day, avg: 1 })).toBe(
      '2 weigh-ins in Nov 2026'
    );
  });
});

describe('calorie zone', () => {
  it('is within 10% of the goal', () => {
    expect(CALORIE_ZONE_FRACTION).toBe(0.1);
    expect(meetsGoal(1665, 1850, 'band')).toBe(true);
    expect(meetsGoal(1664, 1850, 'band')).toBe(false);
    expect(meetsGoal(2035, 1850, 'band')).toBe(true);
    expect(meetsGoal(300, 1850, 'band')).toBe(false);
  });

  it('only needs steps and water to reach the goal', () => {
    expect(meetsGoal(8000, 8000, 'floor')).toBe(true);
    expect(meetsGoal(7999, 8000, 'floor')).toBe(false);
  });
});
