import { CM_PER_INCH } from '@/utils/units';
import {
  BUILT_IN_MEASURES,
  MeasurementDef,
  MeasurementReading,
  MeasurementsData,
} from './progressStore';

/** Lengths are stored in cm; shown in cm, or inches when the user's height unit is ft. */
export type LengthUnit = 'cm' | 'in';

export const lengthUnitFor = (heightUnit: 'cm' | 'ft'): LengthUnit =>
  heightUnit === 'ft' ? 'in' : 'cm';

const round1 = (n: number) => Math.round(n * 10) / 10;

export const cmToDisplay = (cm: number, u: LengthUnit): number =>
  round1(u === 'in' ? cm / CM_PER_INCH : cm);
export const displayToCm = (v: number, u: LengthUnit): number =>
  Math.round((u === 'in' ? v * CM_PER_INCH : v) * 10) / 10;

export const unitOf = (def: MeasurementDef, u: LengthUnit): string =>
  def.kind === 'length' ? u : (def.unit ?? '');

export function formatReading(def: MeasurementDef, value: number, u: LengthUnit): string {
  const v = def.kind === 'length' ? cmToDisplay(value, u) : round1(value);
  const unit = unitOf(def, u);
  return unit ? `${v} ${unit}` : String(v);
}

export const allMeasureDefs = (m: MeasurementsData): MeasurementDef[] => [
  ...BUILT_IN_MEASURES,
  ...m.custom,
];

export function latestReading(m: MeasurementsData, key: string): MeasurementReading | null {
  const list = m.readings[key] ?? [];
  return list.length ? list[list.length - 1] : null;
}

/** Latest value per measurement that has any reading, for summary chips. */
export function latestRows(
  m: MeasurementsData,
  u: LengthUnit
): { key: string; label: string; text: string }[] {
  const out: { key: string; label: string; text: string }[] = [];
  for (const def of allMeasureDefs(m)) {
    const r = latestReading(m, def.key);
    if (r) out.push({ key: def.key, label: def.label, text: formatReading(def, r.value, u) });
  }
  return out;
}
