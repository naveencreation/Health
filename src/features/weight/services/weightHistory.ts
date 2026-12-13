import type { DailyLog } from '@/types';
import { legacyWeightEntryId } from '@/services/logs/logMutations';
import { MONTH_NAMES } from '@/utils/dateUtils';

/** One weigh-in as the history lists show it. */
export interface WeightHistoryRow {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  weightKg: number;
  /** Change against the previous (older) weigh-in; against the start weight for the oldest */
  deltaKg: number;
  /** The oldest weigh-in: there is nothing to compare it with, so lists show no change */
  isFirstEver: boolean;
  /** Whole days since the previous (older) weigh-in; 0 on the same day, undefined for the oldest */
  daysSincePrevious?: number;
  /** ISO time */
  loggedAt?: string;
  note?: string;
}

const timeOf = (iso?: string): number => (iso ? new Date(iso).getTime() : 0);

/** Whole days from one YYYY-MM-DD key to another (calendar math, so DST cannot skew it). */
const daysBetween = (olderKey: string, newerKey: string): number => {
  const [y1, m1, d1] = olderKey.split('-').map(Number);
  const [y2, m2, d2] = newerKey.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
};

const roundTenth = (n: number): number => Math.round(n * 10) / 10;

/**
 * Every weigh-in across all days, newest first, each with its change against the older one.
 * A day with a `weightKg` but no entries (data from before entries existed) shows one row
 * with the legacy id (`weight_<date>`) that the weight reducers understand, so it can be
 * edited and deleted like any other row.
 */
export function weightHistoryRows(
  logs: Record<string, DailyLog | undefined>,
  startWeightKg?: number
): WeightHistoryRow[] {
  const rows: Omit<WeightHistoryRow, 'deltaKg' | 'isFirstEver'>[] = [];

  for (const date of Object.keys(logs)) {
    const log = logs[date];
    if (!log) continue;
    if (log.weightEntries && log.weightEntries.length > 0) {
      for (const entry of log.weightEntries) {
        rows.push({
          id: entry.id,
          date,
          weightKg: entry.weightKg,
          loggedAt: entry.loggedAt,
          note: entry.note,
        });
      }
    } else if (typeof log.weightKg === 'number' && log.weightKg > 0) {
      rows.push({
        id: legacyWeightEntryId(date),
        date,
        weightKg: log.weightKg,
        loggedAt: new Date(`${date}T08:00:00`).toISOString(),
      });
    }
  }

  rows.sort((a, b) =>
    a.date !== b.date ? b.date.localeCompare(a.date) : timeOf(b.loggedAt) - timeOf(a.loggedAt)
  );

  return rows.map((row, i) => {
    const older = rows[i + 1];
    if (older) {
      return {
        ...row,
        deltaKg: roundTenth(row.weightKg - older.weightKg),
        isFirstEver: false,
        daysSincePrevious: daysBetween(older.date, row.date),
      };
    }
    return {
      ...row,
      isFirstEver: true,
      deltaKg: startWeightKg ? roundTenth(row.weightKg - startWeightKg) : 0,
    };
  });
}

/** "same day", "in 3 days", "in 2 weeks", "in 4 months": the wait since the previous weigh-in. */
export function formatGap(days: number): string {
  if (days <= 0) return 'same day';
  if (days === 1) return 'in 1 day';
  if (days < 14) return `in ${days} days`;
  if (days < 60) return `in ${Math.round(days / 7)} weeks`;
  return `in ${Math.round(days / 30)} months`;
}

export interface WeightMonthGroup {
  /** YYYY-MM */
  monthKey: string;
  entries: WeightHistoryRow[];
  /** Newest weigh-in of the month */
  latestKg: number;
  /** Movement over the month: newest minus the weigh-in before the month (or the first-ever one) */
  changeKg: number;
}

/** Rows (already newest first) grouped by month, keeping their order. */
export function groupWeightRowsByMonth(rows: WeightHistoryRow[]): WeightMonthGroup[] {
  const groups = new Map<string, WeightHistoryRow[]>();
  for (const row of rows) {
    const key = row.date.slice(0, 7);
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }
  return [...groups.entries()].map(([monthKey, entries]) => ({
    monthKey,
    entries,
    latestKg: entries[0].weightKg,
    changeKg: roundTenth(entries.reduce((sum, e) => (e.isFirstEver ? sum : sum + e.deltaKg), 0)),
  }));
}

/** "2026-12" -> "December 2026". Returns the input when it is not a month key. */
export function formatMonthKey(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  const name = MONTH_NAMES[month - 1];
  return name && year ? `${name} ${year}` : monthKey;
}
