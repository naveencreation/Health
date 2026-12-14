import { buildTrainingOverview, scaledWorkoutTarget } from '../trainingOverview';

describe('trainingOverview', () => {
  it('scales the target by period length', () => {
    expect(scaledWorkoutTarget(5, 7)).toBe(5);
    expect(scaledWorkoutTarget(5, 30)).toBe(21);
    expect(scaledWorkoutTarget(3, 365)).toBe(156);
    expect(scaledWorkoutTarget(0, 7)).toBe(3);
  });
  it('words the week view and draws slots', () => {
    const o = buildTrainingOverview({ count: 1, weeklyGoal: 5, timeframe: 'weekly', periodDays: 7, isCurrent: true });
    expect(o).toMatchObject({ target: 5, label: 'Weekly workouts', note: 'One session completed this week.' });
    expect(o.slots).toEqual({ total: 5, done: 1 });
  });
  it('words zero, many, month and year', () => {
    expect(
      buildTrainingOverview({ count: 0, weeklyGoal: 3, timeframe: 'weekly', periodDays: 7, isCurrent: true }).note
    ).toBe('No sessions yet this week.');
    const m = buildTrainingOverview({ count: 4, weeklyGoal: 3, timeframe: 'monthly', periodDays: 30, isCurrent: true });
    expect(m).toMatchObject({ label: 'Workouts this month', note: '4 sessions completed this month.', slots: null });
    const y = buildTrainingOverview({ count: 2, weeklyGoal: 3, timeframe: 'yearly', periodDays: 365, isCurrent: false });
    expect(y.label).toBe('Workouts that year');
  });
  it('caps slots at 7', () => {
    const o = buildTrainingOverview({ count: 9, weeklyGoal: 10, timeframe: 'weekly', periodDays: 7, isCurrent: true });
    expect(o.slots).toEqual({ total: 7, done: 7 });
  });
});
