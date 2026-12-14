import type { DailyLog, LoggedMealItem as Meal, UserGoals } from '@/types';
import { buildPeriodRange } from '@/services/insights/periodRange';
import { buildNutritionDetail, calorieAxis, nutritionHeadline } from '../nutritionDetail';

const TODAY = '2026-12-13'; // Sunday; the week is Mon 7 - Sun 13

const goals = {
  dailyCalorieBudget: 2000,
  targetProtein: 100,
  targetCarbs: 250,
  targetFat: 60,
} as unknown as UserGoals;

const meal = (calories: number, protein = 0, carbs = 0, fat = 0): Meal =>
  ({ id: `m${calories}`, name: 'Meal', calories, protein, carbs, fat }) as unknown as Meal;

const day = (date: string, meals: Meal[]): DailyLog =>
  ({ date, meals, waterMl: 0, steps: 0, activities: [] }) as unknown as DailyLog;

const build = (
  logs: Record<string, DailyLog>,
  opts: {
    offset?: number;
    timeframe?: 'weekly' | 'monthly' | 'yearly';
    userGoals?: UserGoals;
    todayStr?: string;
  } = {}
) => {
  const { offset = 0, timeframe = 'weekly', userGoals = goals, todayStr = TODAY } = opts;
  return buildNutritionDetail({
    timeframe,
    range: buildPeriodRange(timeframe, offset, todayStr, logs),
    prevRange: buildPeriodRange(timeframe, offset - 1, todayStr, logs),
    dailyLogs: logs,
    userGoals,
    todayStr,
  });
};

describe('nutritionHeadline', () => {
  const base = { elapsed: 7, timeframe: 'weekly' as const };

  it('invites a first log with nothing recorded', () => {
    expect(nutritionHeadline({ ...base, logged: 0 }).headline).toBe('Nothing recorded yet.');
  });

  it('asks for more complete logs below half coverage', () => {
    expect(nutritionHeadline({ ...base, logged: 3 })).toEqual({
      headline: 'Every entry adds clarity.',
      body: 'Three days have food records. More complete logs will help you understand your eating patterns.',
    });
  });

  it('uses the past wording for a past period', () => {
    expect(nutritionHeadline({ ...base, logged: 7, isCurrent: false }).body).toMatch(
      /^Every day that week/
    );
  });
});

describe('buildNutritionDetail', () => {
  it('has a calm empty state with no logs', () => {
    const d = build({});
    expect(d.hasData).toBe(false);
    expect(d.avgText).toBe('–');
    expect(d.headline).toBe('Nothing recorded yet.');
    expect(d.chart.bars.every(b => !b.logged)).toBe(true);
    expect(d.highest).toBeNull();
    expect(d.zone).toBeNull();
    expect(d.comparison.value).toBe('—');
    expect(d.macros.hasMacros).toBe(false);
    expect(d.macros.shares).toBeNull();
  });

  it('averages one logged day and flags limited data', () => {
    const d = build({ '2026-12-10': day('2026-12-10', [meal(550, 30, 60, 15)]) });
    expect(d.hasData).toBe(true);
    expect(d.avgText).toBe('550');
    expect(d.limited).toBe(true);
    expect(d.coverage.text).toBe('1 of 7 days');
    expect(d.highest?.value).toBe('550');
    expect(d.lowest).toBeNull();
    expect(d.chart.bars[3].readout).toBe('Thu 10 Dec · 550 kcal recorded');
  });

  it('averages recorded kcal over the days with food records', () => {
    const d = build({
      '2026-12-10': day('2026-12-10', [meal(550)]),
      '2026-12-11': day('2026-12-11', [meal(640)]),
      '2026-12-12': day('2026-12-12', [meal(135)]),
    });
    expect(d.avgText).toBe('442');
    expect(d.coverage.flags).toEqual([false, false, false, true, true, true, false]);
    expect(d.highest).toEqual({ value: '640', caption: 'Friday, 11 Dec' });
    expect(d.lowest).toEqual({ value: '135', caption: 'Saturday, 12 Dec' });
    expect(d.headline).toBe('Every entry adds clarity.');
  });

  it('treats a recorded zero as logged and a missing day as a gap', () => {
    const d = build({
      '2026-12-08': day('2026-12-08', [meal(0)]),
      '2026-12-09': day('2026-12-09', []),
      '2026-12-10': day('2026-12-10', [meal(1000)]),
    });
    expect(d.chart.bars[1].logged).toBe(true);
    expect(d.chart.bars[1].kcal).toBe(0);
    expect(d.chart.bars[1].readout).toBe('Tue 8 Dec · 0 kcal recorded');
    expect(d.chart.bars[2].logged).toBe(false);
    expect(d.chart.bars[2].readout).toBe('Wed 9 Dec · No entries');
    expect(d.avgText).toBe('500'); // (0 + 1000) / 2 logged days
    expect(d.coverage.text).toBe('2 of 7 days');
  });

  it('draws nothing for future days of the current period', () => {
    const d = build({ '2026-12-08': day('2026-12-08', [meal(900)]) }, { todayStr: '2026-12-09' });
    const started = d.chart.bars.map(b => b.started);
    expect(started).toEqual([true, true, true, false, false, false, false]);
    expect(d.coverage.text).toBe('1 of 3 days');
    expect(d.chart.bars[5].readout).toMatch(/No entries/);
  });

  it('leaves today out of the average while it is in progress', () => {
    const d = build({
      '2026-12-11': day('2026-12-11', [meal(2000)]),
      '2026-12-13': day('2026-12-13', [meal(300)]),
    });
    expect(d.avgText).toBe('2,000');
    expect(d.chart.bars[6].kcal).toBe(300);
  });

  it('uses today when it is the only logged day', () => {
    const d = build({ '2026-12-13': day('2026-12-13', [meal(300)]) });
    expect(d.avgText).toBe('300');
  });

  describe('goal', () => {
    it('hides the goal chip, zone and zone row without a calorie goal', () => {
      const d = build(
        { '2026-12-10': day('2026-12-10', [meal(2000)]) },
        { userGoals: { ...goals, dailyCalorieBudget: 0 } as UserGoals }
      );
      expect(d.goal).toBeNull();
      expect(d.goalText).toBeNull();
      expect(d.chart.band).toBeNull();
      expect(d.chart.zoneText).toBeNull();
      expect(d.zone).toBeNull();
      expect(d.avgText).toBe('2,000');
    });

    it('draws a ±10% zone around the goal', () => {
      const d = build({ '2026-12-10': day('2026-12-10', [meal(2000)]) });
      expect(d.goalText).toBe('2,000 kcal');
      expect(d.chart.band?.low).toBeCloseTo(1800, 6);
      expect(d.chart.band?.high).toBeCloseTo(2200, 6);
      expect(d.chart.zoneText).toBe('Target range · 1,800–2,200 kcal');
    });

    it('counts the zone edges as inside and one kcal beyond as outside', () => {
      const d = build({
        '2026-12-07': day('2026-12-07', [meal(1800)]),
        '2026-12-08': day('2026-12-08', [meal(2200)]),
        '2026-12-09': day('2026-12-09', [meal(1799)]),
        '2026-12-10': day('2026-12-10', [meal(2201)]),
        '2026-12-11': day('2026-12-11', [meal(2000)]),
      });
      expect(d.zone).toEqual({ hits: 3, evaluated: 5, text: '3/5' });
    });
  });

  describe('comparison', () => {
    const fullWeek = (start: number, kcal: number, n: number) =>
      Object.fromEntries(
        Array.from({ length: n }, (_, i) => {
          const date = `2026-12-${String(start + i).padStart(2, '0')}`;
          return [date, day(date, [meal(kcal)])];
        })
      );

    it('compares weeks that each have at least three logged days', () => {
      const logs = { ...fullWeek(7, 2200, 6), ...fullWeek(30, 2000, 0) };
      const prevLogs = Object.fromEntries(
        [30, 1, 2, 3].map(n => {
          const date = n === 30 ? '2026-11-30' : `2026-12-0${n}`;
          return [date, day(date, [meal(2000)])];
        })
      );
      const d = build({ ...logs, ...prevLogs });
      expect(d.comparison.value).toBe('+10%');
      expect(d.comparison.caption).toBe('Up 10% vs the same days last week');
    });

    it('is suppressed with fewer than three logged days in the current period', () => {
      const d = build({ ...fullWeek(7, 2000, 2), ...fullWeek(30, 2000, 0) });
      expect(d.comparison).toEqual({ value: '—', caption: 'More complete logs needed' });
    });

    it('is suppressed with fewer than three logged days in the previous period', () => {
      const prev = {
        '2026-11-30': day('2026-11-30', [meal(2000)]),
        '2026-12-01': day('2026-12-01', [meal(2000)]),
      };
      const d = build({ ...fullWeek(7, 2000, 6), ...prev });
      expect(d.comparison.value).toBe('—');
    });

    it('is suppressed when the previous average is zero', () => {
      const prev = Object.fromEntries(
        ['2026-11-30', '2026-12-01', '2026-12-02'].map(date => [date, day(date, [meal(0)])])
      );
      const d = build({ ...fullWeek(7, 2000, 6), ...prev });
      expect(d.comparison).toEqual({ value: '—', caption: 'More complete logs needed' });
    });
  });

  describe('macros', () => {
    it('averages grams per logged day with targets and shares that sum to 100', () => {
      const d = build({
        '2026-12-09': day('2026-12-09', [meal(500, 30, 50, 10)]),
        '2026-12-10': day('2026-12-10', [meal(500, 20, 70, 20)]),
      });
      const [p, c, f] = d.macros.rows;
      expect([p.grams, c.grams, f.grams]).toEqual([25, 60, 15]);
      expect(p.targetText).toBe('/ 100 g');
      expect(p.progress).toBeCloseTo(0.25, 6);
      const sum = d.macros.shares!.protein + d.macros.shares!.carbs + d.macros.shares!.fat;
      expect(sum).toBe(100);
      // 100 : 240 : 135 kcal
      expect(d.macros.shares).toEqual({ protein: 21, carbs: 51, fat: 28 });
    });

    it('keeps shares summing to 100 when rounding would not', () => {
      const d = build({ '2026-12-10': day('2026-12-10', [meal(300, 10, 10, 10)]) });
      // 40 : 40 : 90 kcal -> 23.5 / 23.5 / 52.9
      const s = d.macros.shares!;
      expect(s.protein + s.carbs + s.fat).toBe(100);
    });

    it('hides the target text and track without a target', () => {
      const d = build(
        { '2026-12-10': day('2026-12-10', [meal(500, 30, 50, 10)]) },
        { userGoals: { dailyCalorieBudget: 2000 } as UserGoals }
      );
      expect(d.macros.rows.every(r => r.targetText === null && r.progress === null)).toBe(true);
    });

    it('hides the energy share when no macros were recorded', () => {
      const d = build({ '2026-12-10': day('2026-12-10', [meal(500)]) });
      expect(d.macros.hasMacros).toBe(false);
      expect(d.macros.shares).toBeNull();
      expect(d.macros.rows.every(r => r.sharePct === null)).toBe(true);
    });
  });

  describe('year', () => {
    it('averages each month per logged day and the year from its days', () => {
      const logs = {
        '2026-01-05': day('2026-01-05', [meal(1000)]),
        '2026-01-06': day('2026-01-06', [meal(2000)]),
        '2026-02-01': day('2026-02-01', [meal(3000)]),
      };
      const d = build(logs, { timeframe: 'yearly' });
      expect(d.chart.bars).toHaveLength(12);
      expect(d.chart.bars[0].kcal).toBe(1500);
      expect(d.chart.bars[1].kcal).toBe(3000);
      expect(d.chart.bars[0].readout).toBe('January · 1,500 kcal a day on average');
      // (1000 + 2000 + 3000) / 3 days, not (1500 + 3000) / 2 months
      expect(d.avgText).toBe('2,000');
      expect(d.chart.unit).toBe('kcal a day');
      expect(d.chart.note).toMatch(/average per logged day/);
      expect(d.highestLabel).toBe('Highest monthly average');
      expect(d.highest).toEqual({ value: '3,000', caption: 'February 2026' });
      expect(d.coverage.text).toBe('2 of 12 months');
    });
  });

  it('says that week for a past period', () => {
    const past = buildPeriodRange('weekly', -1, TODAY, {});
    const logs = Object.fromEntries(past.allDates.map(date => [date, day(date, [meal(900)])]));
    const d = build(logs, { offset: -1 });
    expect(d.headline).toBe('A clear picture.');
    expect(d.body).toMatch(/^Every day that week/);
  });
});

describe('calorieAxis', () => {
  it('keeps the goal zone inside the plot', () => {
    const a = calorieAxis(600, 2200);
    expect(a.top).toBe(3000);
    expect(a.ticks.map(t => t.label)).toEqual(['0', '1,000', '2,000', '3,000']);
  });

  it('has a usable axis with nothing recorded', () => {
    expect(calorieAxis(0, 0).top).toBe(1000);
  });
});
