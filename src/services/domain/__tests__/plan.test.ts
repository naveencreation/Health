import {
  calculateHealthPlan,
  previewPlans,
  minSafeTargetKg,
  evaluateAgePolicy,
  calculateGoalDate,
  UserBiometricsInput,
  calorieFloor,
  calculateBmr,
  calculateTdee,
  isTeen,
  isAdult,
  planFor,
  planToGoals,
  toGender,
  toGoalType,
  waterTargetMl,
  KCAL_PER_KG,
} from '@/services/domain/plan';
import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';

describe('plan engine (Mifflin-St Jeor & Pace Engine)', () => {
  it('treats a lose goal with target at or above current weight as maintain', () => {
    const plan = calculateHealthPlan({
      age: 28,
      gender: 'female',
      heightCm: 162,
      weightKg: 48,
      targetWeightKg: 48,
      goal: 'lose_weight',
      activityLevel: 'moderately_active',
    });
    expect(plan.dailyCalorieBudget).toBe(plan.tdee);
  });

  describe('Pace and Deficit calculations for Weight Loss', () => {
    const baseMaleLoss: UserBiometricsInput = {
      age: 28,
      gender: 'male',
      heightCm: 180,
      weightKg: 85,
      targetWeightKg: 75,
      goal: 'lose_weight',
      activityLevel: 'moderately_active',
    };

    it('calculates steady pace (20% deficit) by default', () => {
      const plan = calculateHealthPlan(baseMaleLoss);
      // BMR: 10*85 + 6.25*180 - 5*28 + 5 = 1840
      expect(plan.bmr).toBe(1840);
      // TDEE: 1840 * 1.55 = 2852
      expect(plan.tdee).toBe(2852);
      // Deficit: 2852 * (1 - 0.20) = 2282
      expect(plan.dailyCalorieBudget).toBe(2282);
      expect(plan.pace).toBe('steady');
      expect(plan.isAtSafeFloor).toBe(false);

      // Deficit = 2852 - 2282 = 570 kcal/day
      // Weekly loss = (570 * 7) / 7700 = 0.518 kg/week
      // Weeks for 10kg = 10 / 0.518 = 19.3 -> 19 weeks
      expect(plan.estimatedWeeksToGoal).toBe(19);
      expect(plan.goalDate).toBeDefined();
    });

    it('calculates gentle pace (10% deficit)', () => {
      const plan = calculateHealthPlan({ ...baseMaleLoss, pace: 'gentle' });
      // Deficit: 2852 * 0.90 = 2567
      expect(plan.dailyCalorieBudget).toBe(2567);
      expect(plan.pace).toBe('gentle');
      // Deficit = 2852 - 2567 = 285 kcal/day -> (285*7)/7700 = 0.259 kg/week -> 10 / 0.259 = 39 weeks
      expect(plan.estimatedWeeksToGoal).toBe(39);
    });

    it('calculates faster pace (25% deficit)', () => {
      const plan = calculateHealthPlan({ ...baseMaleLoss, pace: 'faster' });
      // Deficit: 2852 * 0.75 = 2139
      expect(plan.dailyCalorieBudget).toBe(2139);
      expect(plan.pace).toBe('faster');
      // Deficit = 2852 - 2139 = 713 kcal/day -> (713*7)/7700 = 0.648 kg/week -> 10 / 0.648 = 15 weeks
      expect(plan.estimatedWeeksToGoal).toBe(15);
    });
  });

  describe('Muscle Gain Surplus with Paces', () => {
    const baseGain: UserBiometricsInput = {
      age: 24,
      gender: 'female',
      heightCm: 165,
      weightKg: 58,
      targetWeightKg: 62,
      goal: 'gain_muscle',
      activityLevel: 'lightly_active',
    };

    it('calculates steady muscle gain (+300 kcal, 0.25 kg/week)', () => {
      const plan = calculateHealthPlan({ ...baseGain, pace: 'steady' });
      // TDEE = 1829, +300 = 2129
      expect(plan.dailyCalorieBudget).toBe(2129);
      // 4 kg / 0.25 kg/week = 16 weeks
      expect(plan.estimatedWeeksToGoal).toBe(16);
      expect(plan.goalDate).toBeDefined();
    });

    it('calculates gentle muscle gain (+150 kcal, 0.15 kg/week)', () => {
      const plan = calculateHealthPlan({ ...baseGain, pace: 'gentle' });
      expect(plan.dailyCalorieBudget).toBe(1829 + 150);
      // 4 kg / 0.15 kg/week = 26.6 -> 27 weeks
      expect(plan.estimatedWeeksToGoal).toBe(27);
    });

    it('calculates faster muscle gain (+450 kcal, 0.35 kg/week)', () => {
      const plan = calculateHealthPlan({ ...baseGain, pace: 'faster' });
      expect(plan.dailyCalorieBudget).toBe(1829 + 450);
      // 4 kg / 0.35 kg/week = 11.4 -> 11 weeks
      expect(plan.estimatedWeeksToGoal).toBe(11);
    });
  });

  describe('previewPlans()', () => {
    it('returns all three pace results in one call', () => {
      const previews = previewPlans({
        age: 30,
        gender: 'male',
        heightCm: 175,
        weightKg: 80,
        targetWeightKg: 75,
        goal: 'lose_weight',
        activityLevel: 'sedentary',
      });

      expect(previews.gentle.pace).toBe('gentle');
      expect(previews.steady.pace).toBe('steady');
      expect(previews.faster.pace).toBe('faster');

      expect(previews.gentle.dailyCalorieBudget).toBeGreaterThan(
        previews.steady.dailyCalorieBudget
      );
      expect(previews.steady.dailyCalorieBudget).toBeGreaterThan(
        previews.faster.dailyCalorieBudget
      );

      expect(previews.gentle.estimatedWeeksToGoal).toBeGreaterThan(
        previews.steady.estimatedWeeksToGoal!
      );
      expect(previews.steady.estimatedWeeksToGoal).toBeGreaterThan(
        previews.faster.estimatedWeeksToGoal!
      );
    });
  });

  describe('Safety Floors', () => {
    it('enforces 1200 kcal floor for females and flags isAtSafeFloor', () => {
      const plan = calculateHealthPlan({
        age: 65,
        gender: 'female',
        heightCm: 145,
        weightKg: 40,
        goal: 'lose_weight',
        pace: 'faster',
        activityLevel: 'sedentary',
      });

      expect(plan.dailyCalorieBudget).toBe(1200);
      expect(plan.isAtSafeFloor).toBe(true);
    });

    it('enforces 1500 kcal floor for males and flags isAtSafeFloor', () => {
      const plan = calculateHealthPlan({
        age: 70,
        gender: 'male',
        heightCm: 155,
        weightKg: 50,
        goal: 'lose_weight',
        pace: 'faster',
        activityLevel: 'sedentary',
      });

      expect(plan.dailyCalorieBudget).toBe(1500);
      expect(plan.isAtSafeFloor).toBe(true);
    });

    it('enforces 1350 kcal midpoint floor for prefer_not_to_say', () => {
      const plan = calculateHealthPlan({
        age: 65,
        gender: 'prefer_not_to_say',
        heightCm: 150,
        weightKg: 42,
        goal: 'lose_weight',
        pace: 'faster',
        activityLevel: 'sedentary',
      });

      expect(plan.dailyCalorieBudget).toBe(1350);
      expect(plan.isAtSafeFloor).toBe(true);
    });
  });

  describe('minSafeTargetKg guardrail helper', () => {
    it('calculates minimum safe weight at BMI 18.5', () => {
      // Height 180cm -> 18.5 * 1.8^2 = 18.5 * 3.24 = 59.94 -> 59.9 kg
      expect(minSafeTargetKg(180)).toBe(59.9);
      // Height 160cm -> 18.5 * 1.6^2 = 18.5 * 2.56 = 47.36 -> 47.4 kg
      expect(minSafeTargetKg(160)).toBe(47.4);
    });
  });

  describe('Age Policy & Safety Guardrails', () => {
    it('blocks users under 13 with friendly message', () => {
      const policy = evaluateAgePolicy(12);
      expect(policy.allowed).toBe(false);
      expect(policy.forceMaintain).toBe(false);
      expect(policy.message).toContain('13 and up');
    });

    it('forces goal to maintain for teens 13 to 17', () => {
      const policy = evaluateAgePolicy(15);
      expect(policy.allowed).toBe(true);
      expect(policy.forceMaintain).toBe(true);

      const plan = calculateHealthPlan({
        age: 15,
        gender: 'male',
        heightCm: 170,
        weightKg: 65,
        goal: 'lose_weight', // attempted deficit
        activityLevel: 'moderately_active',
      });

      // Goal is overridden to maintain; budget equals TDEE
      expect(plan.dailyCalorieBudget).toBe(plan.tdee);
    });

    it('allows full customization for users 18 and older', () => {
      const policy = evaluateAgePolicy(20);
      expect(policy.allowed).toBe(true);
      expect(policy.forceMaintain).toBe(false);
    });
  });

  describe('calculateGoalDate', () => {
    it('formats target date properly', () => {
      const baseDate = new Date('2026-10-01T00:00:00Z');
      const formatted = calculateGoalDate(2, baseDate);
      expect(formatted).toBe('15 Oct');
    });

    it('appends the year when it differs from the start year', () => {
      const baseDate = new Date(2026, 10, 20);
      expect(calculateGoalDate(16, baseDate)).toBe('12 Mar 2027');
      expect(calculateGoalDate(2, baseDate)).toBe('4 Dec');
    });
  });

  describe('weeklyChangeKg', () => {
    const base: UserBiometricsInput = {
      age: 30,
      gender: 'male',
      heightCm: 175,
      weightKg: 80,
      goal: 'lose_weight',
      activityLevel: 'moderately_active',
    };

    it('is negative for loss, even without a target weight', () => {
      const plan = calculateHealthPlan({ ...base, pace: 'steady' });
      const expected = -Math.round(((plan.tdee - plan.dailyCalorieBudget) * 7 * 100) / 7700) / 100;
      expect(plan.weeklyChangeKg).toBeCloseTo(expected, 2);
      expect(plan.weeklyChangeKg!).toBeLessThan(0);
      expect(plan.goalDate).toBeUndefined();
    });

    it('uses the fixed rates for gain', () => {
      const rates = { gentle: 0.15, steady: 0.25, faster: 0.35 } as const;
      (['gentle', 'steady', 'faster'] as const).forEach(pace => {
        const plan = calculateHealthPlan({ ...base, goal: 'gain_muscle', pace });
        expect(plan.weeklyChangeKg).toBe(rates[pace]);
      });
    });

    it('is undefined for maintain', () => {
      expect(calculateHealthPlan({ ...base, goal: 'maintain' }).weeklyChangeKg).toBeUndefined();
    });
  });
});

describe('plan rules', () => {
  it('has one calorie floor by sex, higher for teens', () => {
    expect(calorieFloor('female', 30)).toBe(1200);
    expect(calorieFloor('male', 30)).toBe(1500);
    expect(calorieFloor('prefer_not_to_say', 30)).toBe(1350);
    expect(calorieFloor('other')).toBe(1350);
    expect(calorieFloor('female', 15)).toBe(1600);
  });

  it('applies the teen floor in the plan itself', () => {
    const plan = calculateHealthPlan({
      age: 15,
      gender: 'female',
      heightCm: 150,
      weightKg: 40,
      goal: 'maintain',
      activityLevel: 'sedentary',
    });
    expect(plan.dailyCalorieBudget).toBe(1600);
    expect(plan.isAtSafeFloor).toBe(true);
  });

  it('defines teens as 13 to 17 and adults as 18 and over', () => {
    expect([12, 13, 17, 18].map(isTeen)).toEqual([false, true, true, false]);
    expect([17, 18].map(isAdult)).toEqual([false, true]);
  });

  it('computes BMR and TDEE', () => {
    expect(calculateBmr({ weightKg: 80, heightCm: 175, age: 30, gender: 'male' })).toBe(1749);
    expect(calculateBmr({ weightKg: 80, heightCm: 175, age: 30, gender: 'female' })).toBe(1583);
    expect(calculateBmr({ weightKg: 80, heightCm: 175, age: 30, gender: 'other' })).toBe(1666);
    expect(calculateTdee(1749)).toBe(2711);
    expect(calculateTdee(1749, 'sedentary')).toBe(2099);
  });

  it('sizes water at 35 ml per kg, at least 2000 ml', () => {
    expect(waterTargetMl(50)).toBe(2000);
    expect(waterTargetMl(80)).toBe(2800);
  });

  it('maps stored vocabulary', () => {
    expect(toGender('female')).toBe('female');
    expect(toGender(undefined)).toBe('male');
    expect(toGoalType('lose')).toBe('lose_weight');
    expect(toGoalType('gain')).toBe('gain_muscle');
    expect(toGoalType(undefined)).toBe('maintain');
    expect(KCAL_PER_KG).toBe(7700);
  });

  it('builds presets from stored goals whose macros add up to their budget', () => {
    const plan = planFor({ ...BIOMETRIC_DEFAULTS }, 'lose_weight');
    const kcal = plan.targetProteinG * 4 + plan.targetCarbsG * 4 + plan.targetFatG * 9;
    expect(Math.abs(kcal - plan.dailyCalorieBudget)).toBeLessThanOrEqual(10);
  });
});

describe('planToGoals', () => {
  const plan = {
    dailyCalorieBudget: 1550,
    targetProteinG: 95,
    targetCarbsG: 180,
    targetFatG: 48,
    targetFiberG: 28,
    targetWaterMl: 2400,
    stepGoal: 8500,
  };

  it('maps a typical onboarding plan to the stored goal fields', () => {
    expect(
      planToGoals(plan, {
        age: 26,
        sex: 'female',
        heightCm: 162,
        weightKg: 68,
        targetWeightKg: 58,
        goal: 'lose_weight',
        activityLevel: 'lightly_active',
        pace: 'steady',
        weightUnit: 'kg',
      })
    ).toEqual({
      dailyCalorieBudget: 1550,
      targetProtein: 95,
      targetCarbs: 180,
      targetFat: 48,
      targetFiber: 28,
      waterGoalMl: 2400,
      stepGoal: 8500,
      currentWeightKg: 68,
      startWeightKg: 68,
      targetWeightKg: 58,
      heightCm: 162,
      age: 26,
      gender: 'female',
      goal: 'lose_weight',
      activityLevel: 'lightly_active',
      pace: 'steady',
      weightUnit: 'kg',
      streakDays: 1,
    });
  });

  it('falls back for the optional answers', () => {
    const goals = planToGoals(
      { ...plan, targetFiberG: undefined },
      { age: 30, heightCm: 170, weightKg: 70 }
    );
    expect(goals.targetWeightKg).toBe(70);
    expect(goals.targetFiber).toBe(BIOMETRIC_DEFAULTS.targetFiber);
    expect(goals.gender).toBe('male');
    expect(goals.goal).toBe('maintain');
    expect(goals.weightUnit).toBe('kg');
    expect(goals).not.toHaveProperty('activityLevel');
    expect(goals).not.toHaveProperty('pace');
  });

  it('uses the averaged BMR for a profile without gender', () => {
    const base = {
      age: 30,
      heightCm: 170,
      currentWeightKg: 70,
      activityLevel: 'sedentary' as const,
    };
    const none = planFor(base, 'maintain');
    const male = planFor({ ...base, gender: 'male' }, 'maintain');
    const neutral = planFor({ ...base, gender: 'prefer_not_to_say' }, 'maintain');
    expect(none.bmr).toBe(neutral.bmr);
    expect(none.tdee).toBe(neutral.tdee);
    expect(male.bmr - none.bmr).toBeGreaterThan(70);
  });
});
