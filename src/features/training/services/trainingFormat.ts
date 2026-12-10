import { SHORT_MONTHS, FULL_DAY_NAMES, parseDateString } from '@/utils/dateUtils';
import { fmtInt, fmtK } from '@/utils/format';
import { LBS_PER_KG, type WeightUnit } from '@/utils/units';

/** Pure display formatters for Training screens. */

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * "Fri 4 Dec", with the year ("Fri 4 Dec 2025") only when it is not the current year.
 * Accepts a local `YYYY-MM-DD` day key or an ISO timestamp (read in local time).
 */
export function formatSessionDate(input: string | Date, now: Date = new Date()): string {
  const date =
    input instanceof Date
      ? input
      : DATE_ONLY.test(input)
        ? parseDateString(input)
        : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  const base = `${FULL_DAY_NAMES[date.getDay()].slice(0, 3)} ${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`;
  return date.getFullYear() === now.getFullYear() ? base : `${base} ${date.getFullYear()}`;
}

/** "52 min", "1 h 15 min", "2 h". Rounds to whole minutes. */
export function formatDurationMin(sec: number): string {
  const totalMin = Math.max(0, Math.round((Number.isFinite(sec) ? sec : 0) / 60));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/**
 * Training volume: kg "850 kg" below 10,000 then tonnes "10.5 t"; lb "1,870 lb" below 10,000
 * then "23.1k lb".
 */
export function formatVolume(kg: number, units: WeightUnit = 'kg'): string {
  const safe = Number.isFinite(kg) ? Math.max(0, kg) : 0;
  if (units === 'lbs') {
    const lb = safe * LBS_PER_KG;
    return lb >= 10000 ? `${fmtK(lb)} lb` : `${fmtInt(lb)} lb`;
  }
  return safe >= 10000 ? `${+(safe / 1000).toFixed(1)} t` : `${fmtInt(safe)} kg`;
}

/** Rest / elapsed clock: "1:30", "0:05", "12:00". */
export function formatRestClock(sec: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(sec) ? sec : 0));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

/**
 * A timed set as shown in history: "10:00" for a hold or run, "5 km · 10:00" when a distance was
 * logged. Never a raw "600 sec", and never a bodyweight multiplier.
 */
export function formatTimedSet(set: { durationSec?: number; distanceKm?: number }): string {
  const clock = formatRestClock(set.durationSec ?? 0);
  const km = Number(set.distanceKm) || 0;
  return km > 0 ? `${+km.toFixed(2)} km · ${clock}` : clock;
}
