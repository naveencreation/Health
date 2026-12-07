import { ACHIEVEMENTS } from '../achievementRules';
import type { UserGoals } from '@/types';

const BASE_GOALS = {
  dailyCalorieBudget: 2000,
  targetProtein: 130,
  waterGoalMl: 2500,
  stepGoal: 8000,
  streakDays: 0,
} as UserGoals;

describe('Strength achievement rules', () => {
  it('evaluates Iron Debut, Consistent Lifter, and Record Breaker cleanly', () => {
    const first = ACHIEVEMENTS.find(a => a.id === 'strength_first_session')!;
    const ten = ACHIEVEMENTS.find(a => a.id === 'strength_10_sessions')!;
    const pr = ACHIEVEMENTS.find(a => a.id === 'strength_first_pr')!;

    expect(
      first.evaluate({
        dailyLogs: {},
        userGoals: BASE_GOALS,
        consecutiveDaysLogged: 0,
        workoutSessions: [],
      }).isUnlocked
    ).toBe(false);

    const sessions = Array.from({ length: 10 }, (_, idx) => ({
      prCount: idx === 0 ? 2 : 0,
      deleted: false,
    }));

    expect(
      first.evaluate({
        dailyLogs: {},
        userGoals: BASE_GOALS,
        consecutiveDaysLogged: 0,
        workoutSessions: sessions,
      }).isUnlocked
    ).toBe(true);

    expect(
      ten.evaluate({
        dailyLogs: {},
        userGoals: BASE_GOALS,
        consecutiveDaysLogged: 0,
        workoutSessions: sessions,
      }).isUnlocked
    ).toBe(true);

    expect(
      pr.evaluate({
        dailyLogs: {},
        userGoals: BASE_GOALS,
        consecutiveDaysLogged: 0,
        workoutSessions: sessions,
      }).isUnlocked
    ).toBe(true);
  });

  it('evaluates Fifty Strong, Iron Centurion, and 10-Ton Mover while ignoring deleted sessions', () => {
    const fifty = ACHIEVEMENTS.find(a => a.id === 'strength_50_sessions')!;
    const hundred = ACHIEVEMENTS.find(a => a.id === 'strength_100_sessions')!;
    const tenTon = ACHIEVEMENTS.find(a => a.id === 'strength_10ton_volume')!;

    expect(fifty.title).toBe('Fifty Strong');
    expect(hundred.title).toBe('Iron Centurion');
    expect(tenTon.title).toBe('10-Ton Mover');

    const active50 = Array.from({ length: 50 }, () => ({
      totalVolumeKg: 200,
      deleted: false,
    }));
    const deletedExtra = Array.from({ length: 60 }, () => ({
      totalVolumeKg: 5000,
      deleted: true,
    }));

    const res50 = fifty.evaluate({
      dailyLogs: {},
      userGoals: BASE_GOALS,
      consecutiveDaysLogged: 0,
      workoutSessions: [...active50, ...deletedExtra],
    });
    expect(res50.isUnlocked).toBe(true);
    expect(res50.currentProgress).toBe(50);

    const res100 = hundred.evaluate({
      dailyLogs: {},
      userGoals: BASE_GOALS,
      consecutiveDaysLogged: 0,
      workoutSessions: [...active50, ...deletedExtra],
    });
    expect(res100.isUnlocked).toBe(false);
    expect(res100.currentProgress).toBe(50);

    const res100Unlocked = hundred.evaluate({
      dailyLogs: {},
      userGoals: BASE_GOALS,
      consecutiveDaysLogged: 0,
      workoutSessions: Array.from({ length: 100 }, () => ({ totalVolumeKg: 100, deleted: false })),
    });
    expect(res100Unlocked.isUnlocked).toBe(true);

    const resVol = tenTon.evaluate({
      dailyLogs: {},
      userGoals: BASE_GOALS,
      consecutiveDaysLogged: 0,
      workoutSessions: [...active50, ...deletedExtra],
    });
    expect(resVol.isUnlocked).toBe(true);
    expect(resVol.currentProgress).toBe(10000);
  });
});
