import { changedGoalKeys, withGoalKeys } from '../goalsEdit';
import { DEFAULT_GOALS } from '@/context/authAdapter';

describe('changedGoalKeys', () => {
  it('ignores a streak-only change and a missing baseline', () => {
    expect(changedGoalKeys(DEFAULT_GOALS, { ...DEFAULT_GOALS, streakDays: 9 })).toEqual([]);
    expect(changedGoalKeys(null, DEFAULT_GOALS)).toEqual([]);
  });

  it('lists exactly the keys that changed', () => {
    const next = {
      ...DEFAULT_GOALS,
      dailyCalorieBudget: DEFAULT_GOALS.dailyCalorieBudget + 1,
      waterGoalMl: DEFAULT_GOALS.waterGoalMl + 250,
      streakDays: 4,
    };
    expect(changedGoalKeys(DEFAULT_GOALS, next).sort()).toEqual(
      ['dailyCalorieBudget', 'waterGoalMl'].sort()
    );
  });
});

describe('withGoalKeys', () => {
  it('overlays only the named keys', () => {
    const base = { ...DEFAULT_GOALS, dailyCalorieBudget: 1800, waterGoalMl: 2000 };
    const source = { ...DEFAULT_GOALS, dailyCalorieBudget: 1500, waterGoalMl: 3000 };
    const out = withGoalKeys(base, source, ['waterGoalMl']);
    expect(out.waterGoalMl).toBe(3000);
    expect(out.dailyCalorieBudget).toBe(1800);
  });
});
