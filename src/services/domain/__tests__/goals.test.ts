import { resolveGoals } from '../goals';
import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';

describe('resolveGoals', () => {
  it('fills everything from BIOMETRIC_DEFAULTS when there are no goals', () => {
    const g = resolveGoals(null);
    expect(g.dailyCalorieBudget).toBe(BIOMETRIC_DEFAULTS.dailyCalorieBudget);
    expect(g.waterGoalMl).toBe(BIOMETRIC_DEFAULTS.waterGoalMl);
    expect(g.stepGoal).toBe(BIOMETRIC_DEFAULTS.stepGoal);
    expect(g.heightCm).toBe(BIOMETRIC_DEFAULTS.heightCm);
    expect(g.age).toBe(BIOMETRIC_DEFAULTS.age);
  });

  it('keeps set values and treats zero as unset', () => {
    const g = resolveGoals({ dailyCalorieBudget: 1800, stepGoal: 0, currentWeightKg: 80 });
    expect(g.dailyCalorieBudget).toBe(1800);
    expect(g.stepGoal).toBe(BIOMETRIC_DEFAULTS.stepGoal);
    expect(g.startWeightKg).toBe(80);
  });
});
