/** The target-weight drum ranges. Pure: no React. */
import { minSafeTargetKg, type GoalType } from '@/services/domain/plan';
import { kgFactor, type WeightUnit } from '@/utils/units';

export const toUnit = (kg: number, unit: WeightUnit) => kg * kgFactor(unit);
export const toKg = (v: number, unit: WeightUnit) => Math.round((v / kgFactor(unit)) * 10) / 10;

/** Whole-number drum range in the display unit, or null when no lower goal is safe. */
export const targetRange = (
  currentKg: number,
  heightCm: number,
  goal: GoalType,
  unit: WeightUnit
): { min: number; max: number } | null => {
  if (goal === 'lose_weight') {
    const min = Math.ceil(toUnit(minSafeTargetKg(heightCm), unit));
    const max = Math.ceil(toUnit(currentKg, unit)) - 1;
    return max < min ? null : { min, max };
  }
  return {
    min: Math.floor(toUnit(currentKg, unit)) + 1,
    max: Math.floor(toUnit(currentKg + 20, unit)),
  };
};

/** Whole-number BMI 18.5-24.9 weights in the display unit. */
export const healthyRange = (heightCm: number, unit: WeightUnit) => {
  const h = heightCm / 100;
  return {
    lo: Math.ceil(toUnit(18.5 * h * h, unit)),
    hi: Math.floor(toUnit(24.9 * h * h, unit)),
  };
};
