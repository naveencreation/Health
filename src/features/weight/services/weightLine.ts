/** Weigh-ins of a viewed month or year and the geometry of their line chart. Pure: no React. */
import type { DailyLog } from '@/types';
import { weighInsNewestFirst } from '@/services/domain/weight';
import { parseDateString } from '@/utils/dateUtils';

export interface WeightPoint {
  /** YYYY-MM-DD of the weigh-in */
  date: string;
  kg: number;
}

type Logs = Record<string, DailyLog | undefined>;

/** The latest weigh-in of each day between `start` and `end` (inclusive, never after today), oldest first. */
export function weightPointsPerDay(
  dailyLogs: Logs,
  start: string,
  end: string,
  todayStr: string
): WeightPoint[] {
  const seen = new Set<string>();
  const out: WeightPoint[] = [];
  // Newest first, and a day's entries latest first: the first hit per day is its latest
  for (const w of weighInsNewestFirst(dailyLogs, todayStr)) {
    if (w.date < start || w.date > end || seen.has(w.date)) continue;
    seen.add(w.date);
    out.push({ date: w.date, kg: w.kg });
  }
  return out.reverse();
}

/** The latest weigh-in of each month of `year` (index 0-11); null for a month without one. */
export function weightPointsPerMonth(
  dailyLogs: Logs,
  year: number,
  todayStr: string
): (WeightPoint | null)[] {
  const perMonth: (WeightPoint | null)[] = Array.from({ length: 12 }, () => null);
  for (const w of weighInsNewestFirst(dailyLogs, todayStr)) {
    const d = parseDateString(w.date);
    if (d.getFullYear() !== year) continue;
    const m = d.getMonth();
    if (!perMonth[m]) perMonth[m] = { date: w.date, kg: w.kg };
  }
  return perMonth;
}

/** Last minus first value, rounded to 0.1; null with fewer than two points. */
export function weightChange(points: readonly { kg: number }[]): number | null {
  if (points.length < 2) return null;
  return Math.round((points[points.length - 1].kg - points[0].kg) * 10) / 10 || 0;
}

export interface LineInput {
  /** Horizontal position, 0 (left) to 1 (right) */
  pos: number;
  value: number;
}

export interface LineGeometry {
  x0: number;
  x1: number;
  /** y of the highest value (or goal) */
  yTop: number;
  /** y of the lowest value (or goal) */
  yBottom: number;
}

export interface LineLayout {
  points: { x: number; y: number; value: number }[];
  /** y of the goal line; null without a goal */
  goalY: number | null;
  /** Straight segments through the points */
  linePath: string;
  /** The line closed down to `areaBottom` */
  areaPath: string;
}

/**
 * Pixel positions for a weight line. The value range includes the goal so the goal line stays in
 * view; equal values sit in the middle. `areaBottom` is where the filled area ends.
 */
export function layoutWeightLine(
  inputs: readonly LineInput[],
  goal: number | null,
  geo: LineGeometry,
  areaBottom: number
): LineLayout {
  const hasGoal = goal !== null && Number.isFinite(goal) && goal > 0;
  const all = [...inputs.map(i => i.value), ...(hasGoal ? [goal as number] : [])];
  const max = Math.max(...all);
  const min = Math.min(...all);
  const span = max - min;
  const yOf = (v: number) =>
    span === 0
      ? (geo.yTop + geo.yBottom) / 2
      : geo.yTop + ((max - v) / span) * (geo.yBottom - geo.yTop);
  const r = (n: number) => Math.round(n * 10) / 10;
  const points = inputs.map(i => ({
    x: r(geo.x0 + i.pos * (geo.x1 - geo.x0)),
    y: r(yOf(i.value)),
    value: i.value,
  }));
  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join('');
  const first = points[0];
  const last = points[points.length - 1];
  const areaPath =
    first && last ? `${linePath}L${last.x} ${areaBottom}L${first.x} ${areaBottom}Z` : '';
  return { points, goalY: hasGoal ? r(yOf(goal as number)) : null, linePath, areaPath };
}

/** Horizontal positions (0-1) of dated points: first date at 0, last at 1, by calendar day. */
export function positionsByDate(dates: readonly string[]): number[] {
  if (dates.length === 0) return [];
  const t = dates.map(d => parseDateString(d).getTime());
  const lo = t[0];
  const span = t[t.length - 1] - lo;
  return t.map(v => (span === 0 ? 0 : (v - lo) / span));
}
