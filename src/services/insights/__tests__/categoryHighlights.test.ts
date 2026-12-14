import {
  buildHighlights,
  bucketWording,
  buildWeightHighlights,
  summarizeDrinkMix,
} from '../categoryHighlights';
import { buildPeriodRange } from '../periodRange';
import type { CalorieSeries, WaterSeries } from '../metricSeries.types';
import type { SeriesSummary } from '../seriesSummary';

const TODAY = '2026-11-19'; // Thursday
const week = buildPeriodRange('weekly', 0, TODAY, {});

const summary = (over: Partial<SeriesSummary> = {}): SeriesSummary => ({
  avg: 2000,
  diff: 0,
  hits: 2,
  elapsed: 4,
  logged: 3,
  completeBuckets: 3,
  partialToday: false,
  max: 2300,
  min: 1700,
  ...over,
});

const calories = (over: Partial<CalorieSeries> = {}): CalorieSeries =>
  ({
    metric: 'calories',
    values: [1700, 2300, 2000, 900, 0, 0, 0],
    goal: 2000,
    elapsed: 4,
    hasData: true,
    summary: summary(),
    ...over,
  }) as CalorieSeries;

const water = (over: Partial<WaterSeries> = {}): WaterSeries =>
  ({
    metric: 'water',
    values: [1500, 2600, 2500, 400, 0, 0, 0],
    goal: 2500,
    elapsed: 4,
    hasData: true,
    summary: summary({ hits: 2, max: 2600, min: 1500 }),
    ...over,
  }) as WaterSeries;

describe('buildHighlights', () => {
  it('returns nothing without a summary', () => {
    expect(buildHighlights(calories({ summary: null }), week.days, 'weekly', TODAY)).toEqual([]);
  });

  it('lists best, lowest, logged and zone days for eating, leaving the open day out', () => {
    const rows = buildHighlights(calories(), week.days, 'weekly', TODAY);
    expect(rows).toEqual([
      { key: 'best', label: 'Best day', value: 'Tuesday · 2,300 kcal' },
      { key: 'lowest', label: 'Lowest logged day', value: 'Monday · 1,700 kcal' },
      { key: 'logged', label: 'Days logged', value: '3 of 3' },
      { key: 'goal', label: 'Days in your zone', value: '2 of 3' },
    ]);
  });

  it('words the hydration goal row and formats litres', () => {
    const rows = buildHighlights(water(), week.days, 'weekly', TODAY);
    expect(rows[0]).toEqual({ key: 'best', label: 'Best day', value: 'Tuesday · 2.6 L' });
    expect(rows[1].value).toBe('Monday · 1.5 L');
    expect(rows[3]).toEqual({ key: 'goal', label: 'Days you hit your goal', value: '2 of 3' });
  });

  it('labels month buckets as "Tue 17"', () => {
    const month = buildPeriodRange('monthly', 0, TODAY, {});
    const values = month.days.map((_, i) => (i === 16 ? 2200 : i === 9 ? 1800 : 0));
    const rows = buildHighlights(
      calories({ values, elapsed: 19, summary: summary({ logged: 2, completeBuckets: 18 }) }),
      month.days,
      'monthly',
      TODAY
    );
    expect(rows[0].value).toBe('Tue 17 · 2,200 kcal');
    expect(rows[1].value).toBe('Tue 10 · 1,800 kcal');
    expect(rows[2].value).toBe('2 of 18');
  });

  it('labels yearly buckets by month name and counts months', () => {
    const year = buildPeriodRange('yearly', 0, TODAY, {});
    const values = year.days.map((_, i) => (i === 2 ? 2100 : i === 5 ? 1900 : 0));
    const rows = buildHighlights(
      calories({
        values,
        elapsed: 11,
        summary: summary({ logged: 2, completeBuckets: 11, hits: 2 }),
      }),
      year.days,
      'yearly',
      TODAY
    );
    expect(rows[0]).toEqual({ key: 'best', label: 'Best month', value: 'March · 2,100 kcal' });
    expect(rows[1].label).toBe('Lowest logged month');
    expect(rows[2]).toEqual({ key: 'logged', label: 'Months logged', value: '2 of 11' });
    expect(rows[3].label).toBe('Months in your zone');
  });

  it('counts only today while it is the only logged day', () => {
    const rows = buildHighlights(
      calories({
        values: [0, 0, 0, 1400, 0, 0, 0],
        summary: summary({
          partialToday: true,
          logged: 1,
          completeBuckets: 3,
          hits: 0,
          max: 1400,
          min: 1400,
        }),
      }),
      week.days,
      'weekly',
      TODAY
    );
    expect(rows).toEqual([
      { key: 'best', label: 'Best day', value: 'Thursday · 1,400 kcal' },
      { key: 'logged', label: 'Days logged', value: '1 of 4' },
    ]);
  });
});

describe('bucketWording', () => {
  it('turns days into months for the year only', () => {
    expect(bucketWording('3 of 4 days in your zone.', 'yearly')).toBe(
      '3 of 4 months in your zone.'
    );
    expect(bucketWording('1 of 1 day hit your goal.', 'yearly')).toBe(
      '1 of 1 month hit your goal.'
    );
    expect(bucketWording('3 of 4 days in your zone.', 'weekly')).toBe('3 of 4 days in your zone.');
  });
});

describe('summarizeDrinkMix', () => {
  it('sums water and other drinks and rounds the water share', () => {
    expect(
      summarizeDrinkMix([{ waterMl: 1500, otherMl: 500 }, null, { waterMl: 1000, otherMl: 0 }])
    ).toEqual({ waterMl: 2500, otherMl: 500, waterPct: 83 });
  });

  it('is null when nothing was logged', () => {
    expect(summarizeDrinkMix([null, null])).toBeNull();
    expect(summarizeDrinkMix([])).toBeNull();
  });
});

describe('buildWeightHighlights', () => {
  const points = [
    { date: '2026-11-16', kg: 72.8 },
    { date: '2026-11-17', kg: 72.2 },
    { date: '2026-11-18', kg: 72.5 },
  ];

  it('is empty without weigh-ins', () => {
    expect(buildWeightHighlights([], 'weekly')).toEqual([]);
  });

  it('shows only the count for one weigh-in', () => {
    expect(buildWeightHighlights([points[0]], 'weekly')).toEqual([
      { key: 'count', label: 'Weigh-ins', value: '1' },
    ]);
  });

  it('lists count, lowest, highest and the signed change', () => {
    const rows = buildWeightHighlights(points, 'weekly');
    expect(rows.map(r => r.key)).toEqual(['count', 'lowest', 'highest', 'change']);
    expect(rows[0].value).toBe('3');
    expect(rows[1].value).toBe('72.2 kg · 17 Nov');
    expect(rows[2].value).toBe('72.8 kg · 16 Nov');
    expect(rows[3]).toEqual({ key: 'change', label: 'Change over the week', value: '−0.3 kg' });
  });

  it('words the change by period and shows a gain with a plus', () => {
    const rows = buildWeightHighlights(
      [
        { date: '2026-01-05', kg: 70 },
        { date: '2026-11-05', kg: 71.5 },
      ],
      'yearly'
    );
    expect(rows[3]).toEqual({ key: 'change', label: 'Change over the year', value: '+1.5 kg' });
  });

  it('shows values in pounds', () => {
    const rows = buildWeightHighlights(
      [
        { date: '2026-11-01', kg: 80 },
        { date: '2026-11-08', kg: 79 },
      ],
      'monthly',
      'lbs'
    );
    expect(rows[1].value).toBe('174.2 lbs · 8 Nov');
    expect(rows[2].value).toBe('176.4 lbs · 1 Nov');
    expect(rows[3].value).toBe('−2.2 lbs');
  });

  it('keeps the earliest weigh-in on a tie', () => {
    const rows = buildWeightHighlights(
      [
        { date: '2026-11-16', kg: 72 },
        { date: '2026-11-17', kg: 72 },
      ],
      'weekly'
    );
    expect(rows[1].value).toBe('72.0 kg · 16 Nov');
    expect(rows[2].value).toBe('72.0 kg · 16 Nov');
    expect(rows[3].value).toBe('0.0 kg');
  });
});
