/** When the newest record on this device was saved. Pure: no React. */
import type { DailyLog } from '@/types';
import { SHORT_MONTHS } from '@/utils/dateUtils';
import { formatTime12h } from '@/utils/format';

const parse = (iso: unknown): number | null => {
  if (typeof iso !== 'string' || iso === '') return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : t;
};

/**
 * The newest `loggedAt` among meals, workouts, water, weight and step entries, or null when no
 * entry carries a timestamp. Entries stamped in the future (clock changes) and the app's own
 * synthetic step rows are ignored, so the time always is one the user could have saved.
 */
export function findLastSavedAt(
  dailyLogs: Record<string, DailyLog>,
  now: number = Date.now()
): Date | null {
  let newest: number | null = null;
  const consider = (iso: unknown) => {
    const t = parse(iso);
    if (t === null || t > now) return;
    if (newest === null || t > newest) newest = t;
  };
  for (const log of Object.values(dailyLogs ?? {})) {
    if (!log) continue;
    log.meals?.forEach(m => consider(m.loggedAt));
    log.activities?.forEach(a => consider(a.loggedAt));
    log.waterEntries?.forEach(w => consider(w.loggedAt));
    log.weightEntries?.forEach(w => consider(w.loggedAt));
    log.stepEntries?.forEach(s => {
      if (s.source !== 'synthetic') consider(s.loggedAt);
    });
  }
  return newest === null ? null : new Date(newest);
}

/** "13 Dec, 8:40 PM" in local time. */
export const formatLastSaved = (date: Date): string =>
  `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}, ${formatTime12h(date)}`;
