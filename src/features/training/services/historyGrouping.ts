import { SHORT_MONTHS } from '@/utils/dateUtils';
import { WorkoutSession } from '../types/training.types';

export interface HistoryWeekSection {
  /** Local YYYY-MM-DD of the Monday that starts the week. */
  key: string;
  /** "This week", "Last week", or a range such as "24–30 Nov". */
  title: string;
  workouts: number;
  volumeKg: number;
  data: WorkoutSession[];
}

function mondayOf(d: Date): Date {
  const out = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  out.setDate(out.getDate() - ((out.getDay() + 6) % 7));
  return out;
}

const keyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** "24–30 Nov", "28 Nov – 4 Dec", and a trailing year when it is not the current one. */
export function formatWeekRange(monday: Date, now: Date = new Date()): string {
  const sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);
  const year = sunday.getFullYear() !== now.getFullYear() ? ` ${sunday.getFullYear()}` : '';
  if (monday.getMonth() === sunday.getMonth()) {
    return `${monday.getDate()}–${sunday.getDate()} ${SHORT_MONTHS[sunday.getMonth()]}${year}`;
  }
  return `${monday.getDate()} ${SHORT_MONTHS[monday.getMonth()]} – ${sunday.getDate()} ${SHORT_MONTHS[sunday.getMonth()]}${year}`;
}

/**
 * Groups sessions by Monday-start week, newest week first and newest session first inside a
 * week, with per-week totals. Deleted sessions are ignored. Weeks without sessions are omitted.
 */
export function groupSessionsByWeek(
  sessions: WorkoutSession[],
  now: Date = new Date()
): HistoryWeekSection[] {
  const thisMonday = mondayOf(now);
  const lastMonday = new Date(thisMonday);
  lastMonday.setDate(lastMonday.getDate() - 7);

  const byWeek = new Map<string, { monday: Date; items: WorkoutSession[] }>();
  for (const s of sessions) {
    if (s.deleted) continue;
    const t = Date.parse(s.startedAt);
    // Fall back to the day key for a session whose timestamp cannot be parsed
    const when = Number.isNaN(t) ? new Date(`${s.date}T12:00:00`) : new Date(t);
    if (Number.isNaN(when.getTime())) continue;
    const monday = mondayOf(when);
    const key = keyOf(monday);
    const bucket = byWeek.get(key) ?? { monday, items: [] };
    bucket.items.push(s);
    byWeek.set(key, bucket);
  }

  return [...byWeek.entries()]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([key, { monday, items }]) => {
      const sorted = [...items].sort(
        (a, b) => (Date.parse(b.startedAt) || 0) - (Date.parse(a.startedAt) || 0)
      );
      return {
        key,
        title:
          key === keyOf(thisMonday)
            ? 'This week'
            : key === keyOf(lastMonday)
              ? 'Last week'
              : formatWeekRange(monday, now),
        workouts: sorted.length,
        volumeKg: sorted.reduce((sum, s) => sum + (Number(s.totalVolumeKg) || 0), 0),
        data: sorted,
      };
    });
}
