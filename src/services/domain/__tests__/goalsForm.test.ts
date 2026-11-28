import {
  parseDecimal,
  validateGoalsForm,
  validatePlanChange,
  toGoalsForm,
  GoalsFormValues,
} from '../goalsForm';
import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';

const valid: GoalsFormValues = {
  budget: '2000',
  protein: '120',
  carbs: '230',
  fat: '64',
  fiber: '30',
  water: '2500',
  steps: '8000',
  weight: '74,5',
  target: '70',
  height: '178',
};

describe('goalsForm', () => {
  it('parses comma decimals and rejects negatives and blanks', () => {
    expect(parseDecimal('74,5')).toBe(74.5);
    expect(parseDecimal('-5')).toBeNaN();
    expect(parseDecimal('')).toBeNaN();
  });

  it('accepts a consistent form and converts to kg', () => {
    const res = validateGoalsForm(valid, { unit: 'kg', gender: 'male', age: 30 });
    expect(res.errors).toEqual({});
    expect(res.goals?.currentWeightKg).toBe(74.5);
    expect(res.goals?.heightCm).toBe(178);
  });

  it('converts pounds to kilograms', () => {
    const res = validateGoalsForm(
      { ...valid, weight: '165', target: '155' },
      { unit: 'lbs', gender: 'male', age: 30 }
    );
    expect(res.goals?.currentWeightKg).toBeCloseTo(74.84, 2);
  });

  it('blocks unsafe or impossible values', () => {
    const res = validateGoalsForm(
      { ...valid, budget: '900', water: '-1', height: '5.9' },
      { unit: 'kg', gender: 'female', age: 30 }
    );
    expect(res.goals).toBeUndefined();
    expect(res.errors.budget).toMatch(/1200/);
    expect(res.errors.water).toBeDefined();
    expect(res.errors.height).toMatch(/cm/);
  });

  it('applies the teen floor and flags macros that miss the budget', () => {
    const teen = validateGoalsForm(
      { ...valid, budget: '1500' },
      { unit: 'kg', gender: 'female', age: 15 }
    );
    expect(teen.errors.budget).toMatch(/1600/);
    const res = validateGoalsForm(
      { ...valid, carbs: '100' },
      { unit: 'kg', gender: 'male', age: 30 }
    );
    expect(res.errors.macros).toMatch(/1456 kcal/);
  });

  it('round-trips stored goals into the form in the user unit', () => {
    const form = toGoalsForm({ ...BIOMETRIC_DEFAULTS, currentWeightKg: 74.23456 }, 'lbs');
    expect(form.weight).toBe('163.7');
  });
});

describe('validatePlanChange', () => {
  const ctx = { gender: 'male', age: 30 };

  it('accepts a sane plan and rounds it', () => {
    const res = validatePlanChange({ calories: 1999.6, protein: 120.4, carbs: 230, fat: 64 }, ctx);
    expect(res.ok).toBe(true);
    expect(res.ok && res.goals).toEqual({
      dailyCalorieBudget: 2000,
      targetProtein: 120,
      targetCarbs: 230,
      targetFat: 64,
    });
  });

  it('rejects macros outside the Goals screen ranges and an unsafe calorie budget', () => {
    const res = validatePlanChange({ calories: 800, protein: 900, carbs: -5, fat: NaN }, ctx);
    expect(res.ok).toBe(false);
    expect(Object.keys(!res.ok ? res.errors : {}).sort()).toEqual([
      'budget',
      'carbs',
      'fat',
      'protein',
    ]);
  });
});
