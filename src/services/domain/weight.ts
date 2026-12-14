/**
 * Which weight counts as "current". The latest weigh-in wins; the profile weight
 * (`goals.currentWeightKg`, used by the calorie plan) is only the fallback. Pure: no React.
 */
import type { DailyLog, UserGoals } from '@/types';
import { toDateString } from '@/utils/dateUtils';
import { resolveGoals } from './goals';

export interface WeighIn {
  kg: number;
  /** YYYY-MM-DD */
  date: string;
  /** ISO time the entry was logged, when known */
  loggedAt?: string;
}

const timeOf = (iso?: string): number => {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? 0 : t;
};

/**
 * Every logged weight, newest first (date, then logged time). A day with only the legacy
 * `weightKg` and no entries counts as one weigh-in. Dates after `todayStr` (default: today)
 * are ignored.
 */
export function weighInsNewestFirst(
  dailyLogs: Record<string, DailyLog | undefined> | null | undefined,
  todayStr: string = toDateString()
): WeighIn[] {
  const rows: { kg: number; date: string; t: number; loggedAt?: string }[] = [];
  for (const date of Object.keys(dailyLogs ?? {})) {
    if (date > todayStr) continue;
    const log = dailyLogs?.[date];
    if (!log) continue;
    const entries = Array.isArray(log.weightEntries) ? log.weightEntries : [];
    if (entries.length > 0) {
      for (const e of entries) {
        if (typeof e.weightKg === 'number' && e.weightKg > 0) {
          rows.push({ kg: e.weightKg, date, t: timeOf(e.loggedAt), loggedAt: e.loggedAt });
        }
      }
    } else if (typeof log.weightKg === 'number' && log.weightKg > 0) {
      rows.push({ kg: log.weightKg, date, t: 0 });
    }
  }
  rows.sort((a, b) => (a.date !== b.date ? b.date.localeCompare(a.date) : b.t - a.t));
  return rows.map(({ kg, date, loggedAt }) => (loggedAt ? { kg, date, loggedAt } : { kg, date }));
}

/** Most recent logged weight, or null when nothing was ever logged. */
export function latestWeighIn(
  dailyLogs: Record<string, DailyLog | undefined> | null | undefined,
  todayStr?: string
): WeighIn | null {
  return weighInsNewestFirst(dailyLogs, todayStr)[0] ?? null;
}

/** Latest weigh-in in kg, else the profile weight. */
export function currentWeightKg(
  dailyLogs: Record<string, DailyLog | undefined> | null | undefined,
  goals?: Partial<UserGoals> | null
): number {
  return latestWeighIn(dailyLogs)?.kg ?? resolveGoals(goals).currentWeightKg;
}

/** True when the latest weigh-in differs from the profile weight by at least 0.1 kg. */
export function weighInDiffersFromProfile(
  latest: WeighIn | null,
  profileWeightKg: number | undefined | null
): boolean {
  if (!latest || !profileWeightKg) return false;
  return Math.abs(latest.kg - profileWeightKg) >= 0.1 - 1e-9;
}

/**
 * Start weight: the explicit start from the goals, else the first logged weigh-in, else the
 * profile weight.
 */
export function startWeightKg(
  dailyLogs: Record<string, DailyLog | undefined> | null | undefined,
  goals?: Partial<UserGoals> | null
): number {
  if (goals?.startWeightKg) return goals.startWeightKg;
  const all = weighInsNewestFirst(dailyLogs);
  return all.length > 0 ? all[all.length - 1].kg : resolveGoals(goals).startWeightKg;
}
