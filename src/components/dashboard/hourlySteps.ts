/**
 * Hourly step bars for the Today steps tile. Pure: no React.
 *
 * Steps are stored per day, so this is a shape of the day only: relative heights, never
 * per-hour totals. Health Connect de-duplicates the day total but not its raw records, so the
 * entries can add up to more than the total; that is why no total check is made here. Only
 * entries with a real time are used: manual top-ups (stamped when typed) and estimated
 * "synthetic" sessions (invented times) are ignored.
 */
import type { StepLogEntry } from '@/types';

/** The design's span: 6 AM to 8 PM, 15 bars. It widens only when timed data falls outside. */
export const DEFAULT_FIRST_HOUR = 6;
export const DEFAULT_LAST_HOUR = 20;

/** Hours with at least this share of the busiest hour are drawn in the accent colour. */
export const BUSY_SHARE = 0.5;

export interface HourlySteps {
  /** Local hour of the first bar */
  startHour: number;
  /** Relative size of each bar, 0 to 1 of the busiest hour (0 = no steps that hour) */
  heights: number[];
  /** True for the busiest hours (>= BUSY_SHARE of the peak) */
  busy: boolean[];
  /** Local hour of the busiest bar */
  peakHour: number;
}

export function buildHourlySteps(
  entries: readonly StepLogEntry[] | null | undefined
): HourlySteps | null {
  if (!entries || entries.length === 0) return null;

  const perHour: number[] = new Array(24).fill(0);
  let used = 0;
  for (const entry of entries) {
    if (entry.source === 'manual' || entry.source === 'synthetic') continue;
    const steps = Number(entry.steps);
    if (!Number.isFinite(steps) || steps <= 0) continue;
    const at = new Date(entry.startTime ?? entry.loggedAt);
    if (Number.isNaN(at.getTime())) continue;
    perHour[at.getHours()] += steps;
    used += 1;
  }
  if (used === 0) return null;

  const active = perHour.map((v, h) => (v > 0 ? h : -1)).filter(h => h >= 0);
  const startHour = Math.min(DEFAULT_FIRST_HOUR, active[0]);
  const endHour = Math.max(DEFAULT_LAST_HOUR, active[active.length - 1]);
  const span = perHour.slice(startHour, endHour + 1);
  const peak = Math.max(...span);

  return {
    startHour,
    heights: span.map(v => v / peak),
    busy: span.map(v => v > 0 && v >= peak * BUSY_SHARE),
    peakHour: startHour + span.indexOf(peak),
  };
}

/** "9 AM", "12 PM", "6 PM" for a 0-23 hour. */
export function hourLabel(hour: number): string {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12} ${hour < 12 ? 'AM' : 'PM'}`;
}
