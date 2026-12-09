import { addDaysKey, diffDays, weekStartKey } from './progressMath';

/** Pure bodyweight maths. The weigh-ins come from the app's own weight logs (one per day). */

export interface WeighIn {
  /** YYYY-MM-DD */
  date: string;
  kg: number;
  note?: string;
}

export type BwRange = '30D' | '90D' | '1Y' | 'All';
export const BW_RANGES: BwRange[] = ['30D', '90D', '1Y', 'All'];
const RANGE_DAYS: Record<BwRange, number> = { '30D': 30, '90D': 90, '1Y': 365, All: 100000 };

export const roundTo = (n: number, digits = 1): number => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

/** Least-squares line through (x, y) points. */
export function leastSquares(pts: { x: number; y: number }[]): { m: number; b: number } {
  const n = pts.length;
  if (n < 2) return { m: 0, b: pts[0]?.y ?? 0 };
  let sx = 0;
  let sy = 0;
  let sxy = 0;
  let sxx = 0;
  for (const p of pts) {
    sx += p.x;
    sy += p.y;
    sxy += p.x * p.y;
    sxx += p.x * p.x;
  }
  const den = n * sxx - sx * sx;
  const m = den === 0 ? 0 : (n * sxy - sx * sy) / den;
  return { m, b: (sy - m * sx) / n };
}

/** Oldest-first list of one weigh-in per day (the latest of the day wins). */
export function dailyWeighIns(
  rows: { date: string; weightKg: number; loggedAt?: string; note?: string }[]
): WeighIn[] {
  const byDate = new Map<string, { kg: number; at: number; note?: string }>();
  for (const r of rows) {
    if (!(r.weightKg > 0)) continue;
    const at = r.loggedAt ? Date.parse(r.loggedAt) || 0 : 0;
    const cur = byDate.get(r.date);
    if (!cur || at >= cur.at) byDate.set(r.date, { kg: r.weightKg, at, note: r.note });
  }
  return [...byDate.entries()]
    .map(([date, v]) => ({ date, kg: v.kg, note: v.note }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function inRange<T extends { date: string }>(
  list: T[],
  range: BwRange,
  todayKey: string
): T[] {
  const from = addDaysKey(todayKey, -(RANGE_DAYS[range] - 1));
  return list.filter(x => x.date >= from);
}

/** Widens the range until at least 3 points are shown (or All is reached). */
export function autoRange<T extends { date: string }>(
  list: T[],
  wanted: BwRange,
  todayKey: string
): { range: BwRange; list: T[] } {
  let i = Math.max(0, BW_RANGES.indexOf(wanted));
  let out = inRange(list, BW_RANGES[i], todayKey);
  while (out.length < 3 && i < BW_RANGES.length - 1) {
    i++;
    out = inRange(list, BW_RANGES[i], todayKey);
  }
  return { range: BW_RANGES[i], list: out };
}

export type BwAim = 'auto' | 'lose' | 'hold' | 'gain';
export type PaceTone = 'good' | 'warn' | 'bad' | 'muted';
export interface PaceInfo {
  perWeekKg: number;
  aim: Exclude<BwAim, 'auto'>;
  text: string;
  tone: PaceTone;
}

/**
 * Pace from the last 3 weeks of weigh-ins (needs 3 entries spanning 7 days), judged against
 * what the user aims for. Rates are a share of bodyweight per week.
 */
export function computePace(
  list: WeighIn[],
  todayKey: string,
  goalKg: number | null,
  aim: BwAim
): PaceInfo | null {
  const w = list.filter(x => x.date >= addDaysKey(todayKey, -21));
  if (w.length < 3 || diffDays(w[w.length - 1].date, w[0].date) < 7) return null;
  const fit = leastSquares(w.map(x => ({ x: diffDays(x.date, w[0].date), y: x.kg })));
  const perWeekKg = fit.m * 7;
  const last = w[w.length - 1].kg;
  const pct = (perWeekKg / last) * 100;
  let a: Exclude<BwAim, 'auto'>;
  if (aim === 'auto') {
    a =
      goalKg !== null && goalKg < last - 0.5
        ? 'lose'
        : goalKg !== null && goalKg > last + 0.5
          ? 'gain'
          : 'hold';
  } else a = aim;
  let text = 'Tap to set what you aim for';
  let tone: PaceTone = 'muted';
  if (a === 'lose') {
    [text, tone] =
      pct <= -0.5 && pct >= -1
        ? ['On pace', 'good']
        : pct < -1
          ? ['Faster than the range you set', 'warn']
          : pct < 0
            ? ['Slower than the range you set', 'warn']
            : ['Going the other way', 'bad'];
  } else if (a === 'gain') {
    [text, tone] =
      pct >= 0.25 && pct <= 0.5
        ? ['On pace', 'good']
        : pct > 0.5
          ? ['Faster than the range you set', 'warn']
          : pct > 0
            ? ['Slower than the range you set', 'warn']
            : ['Going the other way', 'bad'];
  } else {
    [text, tone] =
      Math.abs(pct) <= 0.25 ? ['On pace', 'good'] : ['Moving more than a hold allows', 'warn'];
  }
  return { perWeekKg, aim: a, text, tone };
}

export interface WeeklyAverage {
  /** Monday of the week */
  date: string;
  kg: number | null;
}

/** Average weigh-in of each of the last `weeks` weeks (null when none), oldest first. */
export function weeklyAverages(list: WeighIn[], todayKey: string, weeks = 8): WeeklyAverage[] {
  const ws = weekStartKey(todayKey);
  const out: WeeklyAverage[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const a = addDaysKey(ws, -7 * i);
    const b = addDaysKey(a, 6);
    const inWeek = list.filter(x => x.date >= a && x.date <= b);
    out.push({
      date: a,
      kg: inWeek.length ? inWeek.reduce((n, x) => n + x.kg, 0) / inWeek.length : null,
    });
  }
  return out;
}

export interface TrendSummary {
  sentence: string;
  /** kg per week; null with fewer than 3 points */
  perWeek: number | null;
  changeKg: number;
  highest: number;
  lowest: number;
  average: number;
}

/** "Steady" when the fitted change is under 2% of the mean, else "Up/Down about X a week|month". */
export function summariseTrend(
  list: { date: string; v: number }[],
  unitLabel = 'kg'
): TrendSummary {
  const vals = list.map(x => x.v);
  const empty = {
    sentence: 'Log it a couple more times in this period to see a trend.',
    perWeek: null,
    changeKg: 0,
    highest: 0,
    lowest: 0,
    average: 0,
  };
  if (list.length === 0) return empty;
  const average = vals.reduce((n, x) => n + x, 0) / vals.length;
  const base = {
    changeKg: list[list.length - 1].v - list[0].v,
    highest: Math.max(...vals),
    lowest: Math.min(...vals),
    average,
  };
  if (list.length < 3) return { ...empty, ...base };
  const t0 = list[0].date;
  const fit = leastSquares(list.map(x => ({ x: diffDays(x.date, t0), y: x.v })));
  const span = diffDays(list[list.length - 1].date, t0);
  const change = fit.m * span;
  if (Math.abs(change) < 0.02 * average) {
    return { ...base, sentence: 'Steady over this period', perWeek: 0 };
  }
  const monthly = span > 45;
  const amount = roundTo(Math.abs(fit.m * (monthly ? 30 : 7)), 1);
  return {
    ...base,
    perWeek: fit.m * 7,
    sentence: `${change > 0 ? 'Up' : 'Down'} about ${amount} ${unitLabel} a ${monthly ? 'month' : 'week'}`,
  };
}

/** Plain-words distance to the goal weight, in kg (the caller converts for display). */
export function goalGap(
  lastKg: number,
  goalKg: number
): { kind: 'reached' | 'lose' | 'gain'; kg: number } {
  if (Math.abs(lastKg - goalKg) < 0.3) return { kind: 'reached', kg: 0 };
  return lastKg > goalKg
    ? { kind: 'lose', kg: roundTo(lastKg - goalKg, 1) }
    : { kind: 'gain', kg: roundTo(goalKg - lastKg, 1) };
}
