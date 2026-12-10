import type { DailyLog } from '@/types';
import { legacyWeightEntryId } from '@/services/logs/logMutations';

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
  /** ISO time */
  loggedAt?: string;
  note?: string;
}

const timeOf = (iso?: string): number => (iso ? new Date(iso).getTime() : 0);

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
      return { ...row, deltaKg: roundTenth(row.weightKg - older.weightKg), isFirstEver: false };
    }
    return {
      ...row,
      isFirstEver: true,
      deltaKg: startWeightKg ? roundTenth(row.weightKg - startWeightKg) : 0,
    };
  });
}

export interface WeightDayGroup {
  dateStr: string;
  entries: WeightHistoryRow[];
}

/** Rows (already newest first) grouped by day, keeping their order. */
export function groupWeightRowsByDate(rows: WeightHistoryRow[]): WeightDayGroup[] {
  const groups = new Map<string, WeightHistoryRow[]>();
  for (const row of rows) {
    const list = groups.get(row.date);
    if (list) list.push(row);
    else groups.set(row.date, [row]);
  }
  return [...groups.entries()].map(([dateStr, entries]) => ({ dateStr, entries }));
}
