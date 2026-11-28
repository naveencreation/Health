/**
 * Unit conversions. The one place that knows how kilograms/centimetres turn into what the
 * user sees (kg/lb, cm/ft-in). Pure: no React, no storage.
 *
 * Rounding rule: values shown to the user round to 0.1; kilograms written back to storage
 * round to 0.01.
 */

export type WeightUnit = 'kg' | 'lbs';
export type HeightUnit = 'cm' | 'ft';

export const LBS_PER_KG = 2.20462;
export const CM_PER_INCH = 2.54;

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Kilograms to the unit the user reads in, rounded to 0.1. */
export const kgToDisplay = (kg: number, unit: WeightUnit): number =>
  round1(unit === 'lbs' ? kg * LBS_PER_KG : kg);

/** A value typed or dialled in `unit` back to kilograms at 0.01 storage precision. */
export const displayToKg = (value: number, unit: WeightUnit): number =>
  round2(unit === 'lbs' ? value / LBS_PER_KG : value);

/** Multiplier from kilograms to the display unit, for series maths that round later. */
export const kgFactor = (unit: WeightUnit): number => (unit === 'lbs' ? LBS_PER_KG : 1);

// ---- Onboarding wheel pickers (integer tenths avoid float drift) ----

export const WEIGHT_PICKER_RANGE = {
  kg: { min: 30, max: 200 },
  lbs: { min: 66, max: 440 },
} as const;

export const clampTenths = (tenths: number, unit: WeightUnit) =>
  Math.min(
    WEIGHT_PICKER_RANGE[unit].max * 10,
    Math.max(WEIGHT_PICKER_RANGE[unit].min * 10, tenths)
  );

/** Weight in tenths of the given display unit (integer), clamped to the picker range. */
export const toTenths = (kg: number, unit: WeightUnit): number =>
  clampTenths(Math.round(kg * (unit === 'kg' ? 1 : LBS_PER_KG) * 10), unit);

/** Kilograms rounded to 0.1, clamped to 30-200. */
export const tenthsToKg = (tenths: number, unit: WeightUnit): number => {
  const kgTenths = Math.round(unit === 'kg' ? tenths : tenths / LBS_PER_KG);
  return Math.min(2000, Math.max(300, kgTenths)) / 10;
};

// ---- Height ----

export const MIN_HEIGHT_CM = 100;
export const MAX_HEIGHT_CM = 250;
const MIN_TOTAL_INCHES = 39; // 3 ft 3 in (~100 cm)
const MAX_TOTAL_INCHES = 98; // 8 ft 2 in (~250 cm)

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const clampHeightCm = (cm: number): number => clamp(cm, MIN_HEIGHT_CM, MAX_HEIGHT_CM);

export const cmToFtIn = (cm: number): { ft: number; inch: number } => {
  const totalIn = Math.round(clampHeightCm(cm) / CM_PER_INCH);
  return { ft: Math.floor(totalIn / 12), inch: totalIn % 12 };
};

export const ftInToCm = (ft: number, inch: number): number => {
  const totalIn = clamp(ft * 12 + inch, MIN_TOTAL_INCHES, MAX_TOTAL_INCHES);
  return clampHeightCm(Math.round(totalIn * CM_PER_INCH));
};
