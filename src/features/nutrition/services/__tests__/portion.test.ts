import {
  CATALOG_PORTION,
  PACKAGED_PORTION,
  formatLoggedServing,
  formatServingUnit,
  photoPortionLabel,
  portionNutrition,
  portionUnitLabel,
} from '../portion';

describe('portionNutrition', () => {
  const dosa = { calories: 133, protein: 3.4, carbs: 21.7, fat: 3.9, fiber: 0.8 };

  it('scales calories to whole numbers and macros to one decimal', () => {
    expect(portionNutrition(dosa, 1.5)).toEqual({
      calories: 200,
      protein: 5.1,
      carbs: 32.6,
      fat: 5.9,
      fiber: 1.2,
    });
  });

  it('rounds a quarter serving the same way logging does', () => {
    expect(portionNutrition({ calories: 150, protein: 3 }, 0.25)).toMatchObject({
      calories: 38,
      protein: 0.8,
    });
  });

  it('treats missing fields as zero', () => {
    expect(portionNutrition({ calories: 100 }, 2)).toEqual({
      calories: 200,
      protein: 0,
      carbs: 0,
      fat: 0,
      fiber: 0,
    });
  });
});

describe('portion policy', () => {
  it('lets packaged food go in quarter servings and catalog food in halves', () => {
    expect(PACKAGED_PORTION.step).toBe(0.25);
    expect(CATALOG_PORTION.step).toBe(0.5);
    expect(PACKAGED_PORTION.min).toBeLessThan(CATALOG_PORTION.min);
  });

  it('keeps every preset inside its stepper range', () => {
    for (const policy of [CATALOG_PORTION, PACKAGED_PORTION]) {
      policy.presets.forEach(v => {
        expect(v).toBeGreaterThanOrEqual(policy.min);
        expect(v).toBeLessThanOrEqual(policy.max);
      });
    }
  });

  it('labels photo presets and falls back to "N×"', () => {
    expect(photoPortionLabel(0.5)).toBe('½×');
    expect(photoPortionLabel(1.5)).toBe('1½×');
    expect(photoPortionLabel(3)).toBe('3×');
  });
});

describe('serving unit labels', () => {
  it('prefixes a bare unit with 1 and keeps quantities as written', () => {
    expect(formatServingUnit('katori')).toBe('1 katori');
    expect(formatServingUnit('100g')).toBe('100g');
    expect(formatServingUnit(undefined)).toBe('1 serving');
    expect(formatServingUnit('  ')).toBe('1 serving');
  });

  it('shortens the stepper unit', () => {
    expect(portionUnitLabel('Katori (small)')).toBe('katori');
    expect(portionUnitLabel('100g')).toBe('× 100g');
    expect(portionUnitLabel('extraordinarily')).toBe('serving');
    expect(portionUnitLabel()).toBe('serving');
  });
});

describe('formatLoggedServing', () => {
  it('always leads with the quantity', () => {
    expect(formatLoggedServing(1, 'piece')).toBe('1 piece');
    expect(formatLoggedServing(1.5, 'katori')).toBe('1.5 katori');
    expect(formatLoggedServing(2, '100g')).toBe('2 × 100g');
    expect(formatLoggedServing(0.5, '')).toBe('0.5 servings');
    expect(formatLoggedServing(1, undefined)).toBe('1 serving');
  });
});
