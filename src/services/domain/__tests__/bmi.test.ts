import { computeBmi, getBmiCategory } from '../bmi';

describe('WHO Category Classification helper', () => {
  test('classifies very severely underweight (< 16.0)', () => {
    const cat = getBmiCategory(15.2);
    expect(cat.id).toBe('very_underweight');
    expect(cat.name).toBe('Very severely underweight');
  });

  test('classifies severely underweight (16.0 - 16.9)', () => {
    const cat = getBmiCategory(16.5);
    expect(cat.id).toBe('severely_underweight');
  });

  test('classifies underweight (17.0 - 18.4)', () => {
    const cat = getBmiCategory(17.8);
    expect(cat.id).toBe('underweight');
  });

  test('classifies normal (18.5 - 24.9)', () => {
    const cat = getBmiCategory(22.9);
    expect(cat.id).toBe('normal');
    expect(cat.name).toBe('Normal');
  });

  test('classifies overweight (25.0 - 29.9)', () => {
    const cat = getBmiCategory(27.4);
    expect(cat.id).toBe('overweight');
  });

  test('classifies Obese Class I (30.0 - 34.9)', () => {
    const cat = getBmiCategory(32.1);
    expect(cat.id).toBe('obese_1');
  });

  test('classifies Obese Class II (35.0 - 39.9)', () => {
    const cat = getBmiCategory(37.5);
    expect(cat.id).toBe('obese_2');
  });

  test('classifies Obese Class III (>= 40.0)', () => {
    const cat = getBmiCategory(42.0);
    expect(cat.id).toBe('obese_3');
  });
});

describe('computeBmi', () => {
  test('returns BMI rounded to 0.1', () => {
    expect(computeBmi(72.5, 178)).toBe(22.9);
    expect(computeBmi(85, 175)).toBe(27.8);
  });

  test('returns null when height or weight is missing, never a made-up value', () => {
    expect(computeBmi(70, 0)).toBeNull();
    expect(computeBmi(70, undefined)).toBeNull();
    expect(computeBmi(null, 175)).toBeNull();
  });
});
