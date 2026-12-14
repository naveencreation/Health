/**
 * Data and geometry for the Weight tracker trend sparkline. Pure: no React.
 */
import type { DailyLog } from '@/types';
import { weighInsNewestFirst } from '@/services/domain/weight';
import { parseDateString, toDateString } from '@/utils/dateUtils';

export interface WeightTrendPoint {
  /** YYYY-MM-DD */
  date: string;
  kg: number;
}

export interface XY {
  x: number;
  y: number;
}

/**
 * One point per day (the latest weigh-in of that day), oldest to newest, limited to the last
 * `maxDays` days up to `today` and to the newest `maxPoints` of those.
 */
export function weightTrendPoints(
  dailyLogs: Record<string, DailyLog | undefined> | null | undefined,
  today: string = toDateString(),
  maxDays = 90,
  maxPoints = 30
): WeightTrendPoint[] {
  const start = parseDateString(today);
  start.setDate(start.getDate() - Math.max(0, maxDays - 1));
  const cutoff = toDateString(start);

  const seen = new Set<string>();
  const newestFirst: WeightTrendPoint[] = [];
  // weighInsNewestFirst orders a day's entries latest first, so the first hit per day wins
  for (const w of weighInsNewestFirst(dailyLogs, today)) {
    if (w.date < cutoff || seen.has(w.date)) continue;
    seen.add(w.date);
    newestFirst.push({ date: w.date, kg: w.kg });
  }
  return newestFirst.slice(0, Math.max(0, maxPoints)).reverse();
}

/** Whole days from `a` to `b` (both YYYY-MM-DD), DST safe. */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseDateString(b).getTime() - parseDateString(a).getTime()) / 86400000);
}

const fmt = (n: number): string => String(Math.round(n * 100) / 100);

/**
 * Smooth SVG path through the points using a monotone cubic (Fritsch-Carlson) interpolation,
 * which never overshoots the data. Points must be sorted by ascending x. Returns '' for no
 * points, a lone move for one, and a straight line for two.
 */
export function smoothPath(points: XY[]): string {
  const n = points.length;
  if (n === 0) return '';
  if (n === 1) return `M ${fmt(points[0].x)} ${fmt(points[0].y)}`;

  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const w = points[i + 1].x - points[i].x;
    dx.push(w);
    slope.push(w === 0 ? 0 : (points[i + 1].y - points[i].y) / w);
  }

  const m: number[] = new Array(n).fill(0);
  m[0] = slope[0];
  m[n - 1] = slope[n - 2];
  for (let i = 1; i < n - 1; i++) {
    m[i] = slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2;
  }
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / slope[i];
    const b = m[i + 1] / slope[i];
    const h = Math.hypot(a, b);
    if (h > 3) {
      m[i] = (3 * a * slope[i]) / h;
      m[i + 1] = (3 * b * slope[i]) / h;
    }
  }

  let d = `M ${fmt(points[0].x)} ${fmt(points[0].y)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const c1x = p0.x + dx[i] / 3;
    const c1y = p0.y + (m[i] * dx[i]) / 3;
    const c2x = p1.x - dx[i] / 3;
    const c2y = p1.y - (m[i + 1] * dx[i]) / 3;
    d += ` C ${fmt(c1x)} ${fmt(c1y)} ${fmt(c2x)} ${fmt(c2y)} ${fmt(p1.x)} ${fmt(p1.y)}`;
  }
  return d;
}
