import type { DailyLog, UserGoals } from '@/types';
import { buildMetricComparison, buildMetricSeries } from '../metricSeries';
import type { MetricSeriesContext } from '@/services/insights/metricSeries.types';
import { buildPeriodRange } from '@/services/insights/periodRange';

const TODAY = '2026-11-04';

const log = (date: string, over: Partial<DailyLog>): DailyLog => ({
  date,
  meals: [],
  waterMl: 0,
  steps: 0,
  activities: [],
  ...over,
});

const meal = (calories: number, protein: number, carbs: number, fat: number) => ({
  id: `m${calories}`,
  foodId: 'f',
  name: 'Meal',
  mealType: 'lunch' as const,
  servingUnit: 'plate',
  quantity: 1,
  calories,
  protein,
  carbs,
  fat,
  fiber: 0,
  loggedAt: '2026-11-02T12:00:00.000Z',
});

const goals: UserGoals = {
  name: 'T',
  dailyCalorieBudget: 2000,
  targetProtein: 100,
  targetCarbs: 250,
  targetFat: 70,
  targetFiber: 30,
  streakDays: 0,
  waterGoalMl: 2000,
  stepGoal: 8000,
  currentWeightKg: 80,
  targetWeightKg: 75,
  weightUnit: 'kg',
};

const logs: Record<string, DailyLog> = {
  '2026-11-02': log('2026-11-02', {
    meals: [meal(1900, 100, 200, 60)],
    steps: 9000,
    waterMl: 2000,
    waterEntries: [
      { id: 'a', amountMl: 1500, beverageType: 'water', loggedAt: '2026-11-02T08:00:00.000Z' },
      { id: 'b', amountMl: 500, beverageType: 'tea', loggedAt: '2026-11-02T09:00:00.000Z' },
    ],
    weightKg: 80,
  }),
  '2026-11-03': log('2026-11-03', { meals: [meal(500, 10, 50, 20)], steps: 3000, waterMl: 700 }),
};

const ctx = (userGoals: UserGoals = goals): MetricSeriesContext => ({
  dailyLogs: logs,
  userGoals,
  todayStr: TODAY,
});

const range = buildPeriodRange('weekly', 0, TODAY, logs);

describe('buildMetricSeries', () => {
  it('counts only eligible drinks in the total, split and top drink', () => {
    const datedLogs = { '2026-11-02': log('2026-11-02', {
      waterMl: 1300,
      waterEntries: [
        { id: 'a', amountMl: 500, beverageType: 'water', loggedAt: '09:00' },
        { id: 'b', amountMl: 300, beverageType: 'tea', loggedAt: '10:00' },
        { id: 'c', amountMl: 500, beverageType: 'beer', loggedAt: '11:00' },
      ],
    }) };
    const week = buildPeriodRange('weekly', 0, TODAY, datedLogs);
    const series = buildMetricSeries('water', week.days, { ...ctx(), dailyLogs: datedLogs });
    expect(series.values[0]).toBe(800);
    expect(series.waterSplit[0]).toEqual({ waterMl: 500, otherMl: 300 });
    expect(series.water).toEqual({ totalMl: 800, topDrink: { name: 'Water', pct: 63 } });
  });

  it('counts individual annual weigh-ins while plotting monthly averages', () => {
    const datedLogs = {
      '2026-11-02': log('2026-11-02', { weightKg: 80 }),
      '2026-11-03': log('2026-11-03', { weightKg: 78 }),
    };
    const year = buildPeriodRange('yearly', 0, TODAY, datedLogs);
    const series = buildMetricSeries('weight', year.days, { ...ctx(), dailyLogs: datedLogs });
    expect(series.values[10]).toBe(79);
    expect(series.weight.loggedCount).toBe(2);
    expect(series.weight.currentKg).toBe(78);
  });

  it('uses the same completed logged days for calories and macros', () => {
    const withToday = { ...logs, [TODAY]: log(TODAY, { meals: [meal(300, 5, 20, 8)] }) };
    const s = buildMetricSeries('calories', range.days, { ...ctx(), dailyLogs: withToday });
    expect(s.summary?.avg).toBe(1200);
    expect(s.summary?.logged).toBe(2);
    expect(s.macroAvg.protein).toBe(55);
  });

  it('builds the calorie series with a zone summary and macro split', () => {
    const s = buildMetricSeries('calories', range.days, ctx());
    expect(s.metric).toBe('calories');
    expect(s.goal).toBe(2000);
    expect(s.hasData).toBe(true);
    expect(s.summary?.hits).toBe(1);
    expect(s.macroAvg.targets).toEqual({ protein: 100, carbs: 250, fat: 70 });
    expect(s.protein.target).toBe(100);
    const logged = s.macroKcal.filter(m => m !== null);
    expect(logged).toHaveLength(2);
    expect(logged[0]).toEqual({ protein: 400, carbs: 800, fat: 540 });
  });

  it('falls back to default goals when none are set', () => {
    const s = buildMetricSeries('calories', range.days, ctx({ ...goals, dailyCalorieBudget: 0 }));
    expect(s.goal).toBeGreaterThan(0);
  });

  it('counts steps at or over the goal', () => {
    const s = buildMetricSeries('steps', range.days, ctx());
    expect(s.goal).toBe(8000);
    expect(s.summary?.hits).toBe(1);
    expect(s.movement.totalSteps).toBe(12000);
  });

  it('splits plain water from other drinks per day', () => {
    const s = buildMetricSeries('water', range.days, ctx());
    const day = s.waterSplit[range.days.findIndex(d => d.dateStr === '2026-11-02')];
    expect(day).toEqual({ waterMl: 1500, otherMl: 500 });
    expect(s.waterSplit[range.days.findIndex(d => d.dateStr === '2026-11-03')]).toBeNull();
    expect(s.summary?.hits).toBe(1);
  });

  it('builds the weight series without a daily goal', () => {
    const s = buildMetricSeries('weight', range.days, ctx());
    expect(s.goal).toBeNull();
    expect(s.summary).toBeNull();
    expect(s.hasData).toBe(true);
    expect(s.weight.loggedCount).toBe(1);
    expect(s.weight.unit).toBe('kg');
    expect(s.weight.targetKg).toBe(75);
  });

  it('shows weight in pounds when the user picked them', () => {
    const s = buildMetricSeries('weight', range.days, ctx({ ...goals, weightUnit: 'lbs' }));
    expect(s.weight.unit).toBe('lbs');
    expect(s.weight.unitFactor).toBeCloseTo(2.20462, 4);
  });

  it('counts only the buckets that have started', () => {
    const s = buildMetricSeries('steps', range.days, ctx());
    expect(s.elapsed).toBe(range.days.filter(d => d.dateStr <= TODAY).length);
  });

  it('reports no data for an empty week', () => {
    const empty = buildPeriodRange('weekly', -3, TODAY, {});
    (['calories', 'steps', 'water', 'weight'] as const).forEach(metric => {
      expect(buildMetricSeries(metric, empty.days, { ...ctx(), dailyLogs: {} }).hasData).toBe(
        false
      );
    });
  });
});

describe('buildMetricComparison', () => {
  const prevRange = buildPeriodRange('weekly', -1, TODAY, logs);

  it('compares the finished days with the same days of last week', () => {
    // Mon 2 Nov and Tue 3 Nov are finished; today (Wed) is left out
    const prevLogs = {
      ...logs,
      '2026-10-26': log('2026-10-26', { steps: 4500 }),
      '2026-10-27': log('2026-10-27', { steps: 4500 }),
      // A day after the compared span must not count
      '2026-10-30': log('2026-10-30', { steps: 20000 }),
    };
    const c = buildMetricComparison(
      'steps',
      range,
      buildPeriodRange('weekly', -1, TODAY, prevLogs),
      { ...ctx(), dailyLogs: prevLogs }
    );
    expect(c?.text).toBe('Up 33% vs the same days last week');
  });

  it('has nothing to compare when no day has finished yet', () => {
    const monday = buildPeriodRange('weekly', 0, '2026-11-02', logs);
    expect(
      buildMetricComparison('steps', monday, buildPeriodRange('weekly', -1, '2026-11-02', logs), {
        ...ctx(),
        todayStr: '2026-11-02',
      })
    ).toBeNull();
  });

  it('uses the plain label for a finished past week', () => {
    const past = buildPeriodRange('weekly', -1, TODAY, logs);
    const before = buildPeriodRange('weekly', -2, TODAY, logs);
    const c = buildMetricComparison('steps', past, before, ctx());
    expect(c === null || c.text.endsWith('previous week')).toBe(true);
    expect(prevRange.days).toHaveLength(7);
  });
});

describe('weight series last weigh-in', () => {
  it('finds the last weigh-in even from an earlier period', () => {
    const next = buildPeriodRange('weekly', 0, '2026-11-20', logs);
    const s = buildMetricSeries('weight', next.days, {
      ...ctx(),
      todayStr: '2026-11-20',
    });
    expect(s.hasData).toBe(false);
    expect(s.weight.lastWeighIn).toEqual({ weightKg: 80, dateStr: '2026-11-02' });
  });

  it('ignores weigh-ins after the viewed week when looking at a past week', () => {
    const withLater = {
      ...logs,
      '2026-11-10': log('2026-11-10', { weightKg: 77 }),
    };
    const past = buildPeriodRange('weekly', -1, '2026-11-20', withLater);
    const s = buildMetricSeries('weight', past.days, {
      ...ctx(),
      dailyLogs: withLater,
      todayStr: '2026-11-20',
    });
    expect(s.weight.lastWeighIn?.dateStr).toBe('2026-11-10');
    const earlier = buildPeriodRange('weekly', -3, '2026-11-20', withLater);
    const e = buildMetricSeries('weight', earlier.days, {
      ...ctx(),
      dailyLogs: withLater,
      todayStr: '2026-11-20',
    });
    // 26 Oct - 1 Nov: both weigh-ins come after it
    expect(e.weight.lastWeighIn).toBeNull();
  });
});
