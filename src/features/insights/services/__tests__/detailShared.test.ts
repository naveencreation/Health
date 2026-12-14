import {
  barSlots,
  changeValue,
  countedFlags,
  extremes,
  fullDateLabel,
  HYDRATION_CHART,
  MOVEMENT_CHART,
  numberWord,
  periodWords,
  showsAxisLabel,
  stepAxis,
  valueY,
  waterAxis,
} from '../detailShared';
import { buildPeriodRange } from '@/services/insights/periodRange';

describe('waterAxis', () => {
  it('scales to the goal and ticks on whole litres', () => {
    const a = waterAxis(1200, 3300);
    expect(a.top).toBe(3300);
    expect(a.ticks.map(t => t.label)).toEqual(['0 L', '1 L', '2 L', '3 L']);
  });

  it('scales to a taller bar than the goal', () => {
    expect(waterAxis(4000, 2500).top).toBe(4000);
  });

  it('uses half litres for a small top', () => {
    expect(waterAxis(500, 1500).ticks.map(t => t.label)).toEqual(['0 L', '0.5 L', '1 L', '1.5 L']);
  });
});

describe('stepAxis', () => {
  it('rounds up to four steps of 3k like the design', () => {
    const a = stepAxis(9881, 6000);
    expect(a.top).toBe(12000);
    expect(a.ticks.map(t => t.label)).toEqual(['0', '3k', '6k', '9k', '12k']);
  });

  it('keeps the goal on the plot when the bars are short', () => {
    expect(stepAxis(2000, 8000).top).toBe(8000);
  });
});

describe('bar geometry', () => {
  it('matches the design numbers for a week', () => {
    const slots = barSlots(7, HYDRATION_CHART);
    expect(slots[0]).toMatchObject({ x: 38, width: 22 });
    expect(slots[6].x).toBe(278);
    expect(barSlots(7, MOVEMENT_CHART)[0]).toMatchObject({ x: 39, width: 23 });
  });

  it('spreads thin bars across a month', () => {
    const slots = barSlots(30, HYDRATION_CHART);
    expect(slots).toHaveLength(30);
    expect(slots[0].width).toBeLessThan(10);
    expect(slots[29].x + slots[29].width).toBeLessThanOrEqual(HYDRATION_CHART.plotRight);
  });

  it('maps values to y with the baseline at zero and the top at the axis top', () => {
    expect(valueY(0, 3300, HYDRATION_CHART)).toBe(154);
    expect(valueY(3300, 3300, HYDRATION_CHART)).toBe(22);
    expect(valueY(1000, 3300, HYDRATION_CHART)).toBeCloseTo(114, 0);
  });
});

describe('labels', () => {
  const month = buildPeriodRange('monthly', 0, '2026-12-14', {});
  it('labels every fifth day of a month, plus the first', () => {
    const shown = month.days.map((_, i) => showsAxisLabel(month, i)).map((s, i) => (s ? i + 1 : 0));
    expect(shown.filter(Boolean)).toEqual([1, 5, 10, 15, 20, 25, 30]);
  });

  it('names a day in full and a month with its year', () => {
    const week = buildPeriodRange('weekly', 0, '2026-12-13', {});
    expect(fullDateLabel(week.days[6], 'weekly')).toBe('Sunday, 13 Dec');
    const year = buildPeriodRange('yearly', 0, '2026-12-13', {});
    expect(fullDateLabel(year.days[11], 'yearly')).toBe('December 2026');
  });
});

describe('counting', () => {
  const week = buildPeriodRange('weekly', 0, '2026-12-13', {});
  it('leaves out today while it is in progress', () => {
    const values = [0, 0, 0, 0, 300, 0, 1200];
    const summary = { partialToday: false } as never;
    expect(countedFlags(values, week.days, 7, '2026-12-13', summary)).toEqual([
      false,
      false,
      false,
      false,
      true,
      false,
      false,
    ]);
  });

  it('keeps today when it is the only logged day', () => {
    const summary = { partialToday: true } as never;
    expect(countedFlags([0, 0, 0, 0, 0, 0, 1200], week.days, 7, '2026-12-13', summary)[6]).toBe(
      true
    );
  });

  it('finds the highest and lowest counted bucket, ties to the earliest', () => {
    const e = extremes([5, 9, 2, 9, 2], [true, true, true, true, true]);
    expect(e?.high.index).toBe(1);
    expect(e?.low.index).toBe(2);
    expect(extremes([5], [false])).toBeNull();
  });
});

describe('wording', () => {
  it('spells small numbers', () => {
    expect(numberWord(4)).toBe('four');
    expect(numberWord(20)).toBe('20');
  });

  it('adapts the period words', () => {
    expect(periodWords('yearly')).toMatchObject({
      period: 'year',
      buckets: 'months',
      lastPeriod: 'last year',
    });
    expect(periodWords('weekly').thisPeriod).toBe('This week');
  });

  it('turns a comparison line into a signed value', () => {
    expect(changeValue('Up 12% vs last week', 'up')).toBe('+12%');
    expect(changeValue('Down 8% vs last week', 'down')).toBe('−8%');
    expect(changeValue('Same as last week', 'same')).toBe('0%');
  });
});
