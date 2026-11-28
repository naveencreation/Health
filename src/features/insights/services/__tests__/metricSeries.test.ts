import type { DailyLog, UserGoals } from '@/types';
import { buildMetricSeries } from '../metricSeries';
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
