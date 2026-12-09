import {
  bmiLabel,
  dotsScore,
  ffmi,
  macroSplit,
  navyBodyFat,
  proteinRange,
  strengthLevel,
  waterLitres,
  wilksScore,
} from '../toolsMath';

describe('toolsMath', () => {
  it('labels BMI', () => {
    expect(bmiLabel(18.4)).toBe('Underweight');
    expect(bmiLabel(24.5)).toBe('Normal');
    expect(bmiLabel(29.9)).toBe('Overweight');
    expect(bmiLabel(30)).toBe('Obese');
  });
  it('splits macros 30/40/30', () => {
    expect(macroSplit(2649)).toEqual({ protein: 199, carbs: 265, fat: 88 });
  });
  it('computes US Navy body fat', () => {
    expect(navyBodyFat('male', 180, 38, 85)).toBeCloseTo(16.1, 0);
    expect(navyBodyFat('female', 165, 32, 75, 95)).toBeGreaterThan(24);
    expect(navyBodyFat('male', 180, 90, 40)).toBeNull();
  });
  it('computes FFMI with height adjustment and the female offset', () => {
    const m = ffmi('male', 80, 180, 15);
    expect(m.leanKg).toBe(68);
    expect(m.ffmi).toBeCloseTo(21, 0);
    expect(m.level).toBe('Above average');
    expect(ffmi('female', 80, 180, 15).ffmi).toBe(m.ffmi);
    expect(ffmi('female', 80, 180, 15).level).toBe('Excellent');
  });
  it('computes DOTS and Wilks', () => {
    expect(dotsScore('male', 80, 500)).toBeCloseTo(345, -1);
    expect(wilksScore('male', 80, 500)).toBeCloseTo(341.3, 0);
    expect(dotsScore('female', 60, 300)).toBeCloseTo(332.6, 0);
  });
  it('maps a score to a level', () => {
    expect(strengthLevel(249)).toBe('Beginner');
    expect(strengthLevel(400)).toBe('Very advanced');
    expect(strengthLevel(500)).toBe('Elite');
  });
  it('gives a protein range rounded to 5 g', () => {
    expect(proteinRange('hold', 75)).toEqual([105, 135]);
    expect(proteinRange('lose', 75)).toEqual([135, 165]);
  });
  it('gives litres of water', () => {
    expect(waterLitres(75, 60)).toBe(3.3);
  });
});

describe('navyBodyFat degenerate girths', () => {
  it('returns null when waist minus neck is not positive', () => {
    expect(navyBodyFat('male', 180, 40, 40)).toBeNull();
    expect(navyBodyFat('male', 180, 45, 40)).toBeNull();
    expect(navyBodyFat('female', 165, 80, 60, 15)).toBeNull();
  });
});
