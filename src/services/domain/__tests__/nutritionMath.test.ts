import {
  ATWATER,
  allowanceKcal,
  balancedCarbsG,
  macroKcal,
  reconcileAtwater,
  remainingKcal,
  sumMeals,
} from '../nutritionMath';

describe('nutritionMath', () => {
  it('uses 4/4/9 kcal per gram', () => {
    expect(ATWATER).toEqual({ protein: 4, carbs: 4, fat: 9 });
    expect(macroKcal({ protein: 10, carbs: 20, fat: 5 })).toBe(165);
  });

  it('balances carbs to fill the budget and never goes negative', () => {
    expect(balancedCarbsG(2000, 120, 64)).toBe(236);
    expect(balancedCarbsG(500, 200, 100)).toBe(0);
  });

  describe('reconcileAtwater', () => {
    it('keeps kcal within 18% of the macro energy', () => {
      const r = reconcileAtwater({ kcal: 170, protein: 10, carbs: 20, fat: 5 });
      expect(r).toMatchObject({ kcal: 170, outcome: 'ok' });
    });

    it('replaces kcal with the macro energy beyond 18%', () => {
      const r = reconcileAtwater({ kcal: 300, protein: 10, carbs: 20, fat: 5 });
      expect(r).toMatchObject({ kcal: 165, outcome: 'kcal_from_macros' });
    });

    it('estimates a 50/25/25 split when macros are missing', () => {
      const r = reconcileAtwater({ kcal: 400, protein: 0, carbs: 0, fat: 0 });
      expect(r).toEqual({
        kcal: 400,
        carbs: 50,
        protein: 25,
        fat: 11,
        outcome: 'macros_from_kcal',
      });
    });

    it('can skip the macro estimate and fills a missing kcal', () => {
      expect(
        reconcileAtwater({ kcal: 400, protein: 0, carbs: 0, fat: 0 }, { estimateMacros: false })
      ).toMatchObject({ carbs: 0, outcome: 'ok' });
      expect(reconcileAtwater({ kcal: 0, protein: 10, carbs: 0, fat: 0 }).kcal).toBe(40);
    });
  });

  it('sums meals: calories as logged, macros rounded to whole grams', () => {
    const t = sumMeals([
      { calories: 100.5, protein: 1.4, carbs: 2.4, fat: 0.4, fiber: 0.4 },
      { calories: 50, protein: 1.4, carbs: 2.4 },
    ]);
    expect(t).toEqual({ calories: 150.5, protein: 3, carbs: 5, fat: 0, fiber: 0 });
    expect(sumMeals(undefined).calories).toBe(0);
    expect(sumMeals([{ protein: 1.44 }, { protein: 2.3 }], 1).protein).toBe(3.7);
  });

  it('computes allowance and remaining', () => {
    expect(allowanceKcal(2000, 300)).toBe(2300);
    expect(remainingKcal(2000, 1500, 300)).toBe(800);
    expect(remainingKcal(2000, 2500, 0)).toBe(-500);
  });
});
