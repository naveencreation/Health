import { buildPeriodRange } from '@/services/insights/periodRange';
import { buildMonthOverview } from '../monthOverview';
import { buildYearOverview } from '../yearOverview';

const goals: any = {
  dailyCalorieBudget: 2000,
  targetProtein: 90,
  targetCarbs: 230,
  targetFat: 65,
  stepGoal: 8000,
  waterGoalMl: 2500,
  currentWeightKg: 72.5,
  targetWeightKg: 68,
  heightCm: 175,
  weightUnit: 'kg',
};
const TODAY = '2026-11-18';
const meal = (calories: number) => ({ name: 'Meal', calories, protein: 10, carbs: 10, fat: 10 });
const logs: any = {
  '2026-01-05': { meals: [meal(2000)], steps: 9000, waterMl: 2600, weightKg: 80 },
  '2026-11-02': { meals: [meal(1900)], steps: 9000, waterMl: 2600, weightKg: 79 },
  '2026-11-09': { meals: [meal(1800), meal(200)], steps: 4000, waterMl: 0 },
  '2026-11-16': { meals: [meal(1700)], steps: 0, waterMl: 2000, weightKg: 78 },
  '2026-11-18': { meals: [], steps: 8500, waterMl: 0 },
};
const sessions = [
  { date: '2026-11-03', prCount: 2 },
  { date: '2026-11-04', prCount: 0 },
  { date: '2026-11-20', prCount: 5 },
  { date: '2026-02-01', prCount: 1 },
];

describe('buildMonthOverview', () => {
  const range = buildPeriodRange('monthly', 0, TODAY, logs);
  const m = buildMonthOverview({ range, dailyLogs: logs, userGoals: goals, todayStr: TODAY, sessions });
  it('builds the calendar and habit day counts up to today', () => {
    expect(m.daysInMonth).toBe(30);
    expect(m.calendar.leadingBlanks).toBe(6);
    expect(m.calendar.cells[17].flags).toEqual({ food: false, water: false, steps: true });
    expect(m.calendar.cells[18].flags).toBeNull();
    expect(m.habitDays).toEqual({ food: 3, water: 2, steps: 3, elapsed: 18 });
  });
  it('averages calories per logged day in each calendar week, leaving later weeks empty', () => {
    expect(m.nutrition.buckets.map(b => b.label)).toEqual(['1–7', '8–14', '15–21', '22–28', '29–30']);
    expect(m.nutrition.buckets.map(b => b.value)).toEqual([1900, 2000, 1700, null, null]);
    expect(m.nutrition.goal).toBe(2000);
  });
  it('sums hydration, steps and goal days', () => {
    expect(m.hydration.totalMl).toBeGreaterThan(0);
    expect(m.hydration.goalMl).toBe(2500);
    expect(m.movement.totalSteps).toBe(21500);
    expect(m.movement.elapsed).toBe(18);
    expect(m.movement.hits).toBe(2);
  });
  it('counts training weeks and personal records up to today', () => {
    expect(m.training).toEqual({ weeks: [2, 0, 0, 0, 0], weeksWithTraining: 1, personalRecords: 2 });
  });
  it('collects weigh-ins and the change', () => {
    expect(m.weight.points.map(p => p.kg)).toEqual([79, 78]);
    expect(m.weight.change).toBe(-1);
    expect(m.weight.last).toEqual({ weightKg: 78, dateStr: '2026-11-16' });
  });
  it('has no training without a provider', () => {
    expect(
      buildMonthOverview({ range, dailyLogs: logs, userGoals: goals, todayStr: TODAY, sessions: null })
        .training
    ).toBeNull();
  });
});

describe('buildYearOverview', () => {
  const range = buildPeriodRange('yearly', 0, TODAY, logs);
  const y = buildYearOverview({ range, dailyLogs: logs, userGoals: goals, todayStr: TODAY, sessions });
  it('knows the month in progress and which months started', () => {
    expect(y.year).toBe(2026);
    expect(y.partialMonth).toBe(10);
    expect(y.started.filter(Boolean)).toHaveLength(11);
    expect(y.habitDays.elapsed).toBe(322);
  });
  it('computes month coverage for each filter', () => {
    expect(y.coverage.all[10]).toMatchObject({ elapsed: 18, logged: 8, possible: 54 });
    expect(y.coverage.steps[11].ratio).toBeNull();
    expect(y.coverage.food[0]).toMatchObject({ logged: 1, possible: 31 });
  });
  it('gives monthly averages per logged day and nothing for future months', () => {
    expect(y.nutrition.values[0]).toBe(2000);
    expect(y.nutrition.values[10]).toBe(1867);
    expect(y.nutrition.values[11]).toBeNull();
    expect(y.nutrition.avg).not.toBeNull();
    expect(y.movement.totalSteps).toBe(30500);
    expect(y.movement.values[11]).toBeNull();
  });
  it('counts months trained and records', () => {
    expect(y.training?.count).toBe(3);
    expect(y.training?.monthsTrained).toBe(2);
    expect(y.training?.elapsedMonths).toBe(11);
    expect(y.training?.personalRecords).toBe(3);
    expect(y.training?.values[11]).toBeNull();
  });
  it('takes the first weigh-in of the year and the change', () => {
    expect(y.weight.first).toEqual({ date: '2026-01-05', kg: 80 });
    expect(y.weight.change).toBe(-2);
    expect(y.weight.monthly[0]?.kg).toBe(80);
    expect(y.weight.monthly[10]?.kg).toBe(78);
  });
});
