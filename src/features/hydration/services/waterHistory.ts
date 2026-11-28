import type { DailyLog, WaterLogEntry } from '@/types';
import { WATER_BALANCE_ID, waterTotalRowId } from '@/services/logs/logMutations';

/** Local 8 AM: the time shown for water that was logged without an entry. */
const syntheticTime = (date: string): string => new Date(`${date}T08:00:00`).toISOString();

/**
 * The rows to list for one day. Real entries come first; water the entries do not cover is
 * shown as one extra row so the list always adds up to the day's total:
 *   - no entries, total > 0  -> one row `synth_<date>` for the whole total
 *   - entries below the total -> one `legacy_balance` row for the difference
 * Both ids are understood by the water reducers (see logMutations), so edit and delete on
 * these rows work like on any other row.
 */
export function waterRowsForDay(
  date: string,
  log: Pick<DailyLog, 'waterMl' | 'waterEntries'> | undefined
): WaterLogEntry[] {
  const entries = log?.waterEntries ?? [];
  const total = log?.waterMl ?? 0;
  if (entries.length === 0) {
    return total > 0
      ? [
          {
            id: waterTotalRowId(date),
            amountMl: total,
            beverageType: 'water',
            loggedAt: syntheticTime(date),
          },
        ]
      : [];
  }
  const covered = entries.reduce((sum, e) => sum + (e.amountMl || 0), 0);
  const balance = total - covered;
  return balance > 0
    ? [
        ...entries,
        {
          id: WATER_BALANCE_ID,
          amountMl: balance,
          beverageType: 'water',
          loggedAt: syntheticTime(date),
        },
      ]
    : entries;
}

export interface WaterDayGroup {
  dateStr: string;
  entries: WaterLogEntry[];
  totalMl: number;
}

/**
 * History grouped by day, newest first: every day with water, plus `alwaysInclude` (the
 * selected day) even when it is empty.
 */
export function waterHistoryGroups(
  logs: Record<string, DailyLog>,
  alwaysInclude: string
): WaterDayGroup[] {
  const dates = new Set(Object.keys(logs));
  dates.add(alwaysInclude);
  return [...dates]
    .filter(d => d === alwaysInclude || waterRowsForDay(d, logs[d]).length > 0)
    .sort((a, b) => b.localeCompare(a))
    .map(dateStr => ({
      dateStr,
      entries: waterRowsForDay(dateStr, logs[dateStr]),
      totalMl: logs[dateStr]?.waterMl ?? 0,
    }));
}
