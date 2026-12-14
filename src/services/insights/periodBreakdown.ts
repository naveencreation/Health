/** Splits of a viewed month or year into chunks for the Insights charts. Pure: no React. */
import type { DailyLog } from '@/types';
import type { PeriodDay } from './periodRange';
import { SHORT_MONTHS, parseDateString, toDateString } from '@/utils/dateUtils';

export interface MonthChunk {
  /** Axis text: '1–7', or '29' for a lone last day */
  label: string;
  /** '1–7 Nov' */
  tooltip: string;
  dates: string[];
}

/** Calendar-week blocks of a month: days 1-7, 8-14, ... the last takes what is left. */
export function monthWeekChunks(monthDates: readonly string[]): MonthChunk[] {
  const chunks: MonthChunk[] = [];
  for (let i = 0; i < monthDates.length; i += 7) {
    const dates = monthDates.slice(i, i + 7);
    const first = i + 1;
    const last = i + dates.length;
    const label = first === last ? String(first) : `${first}–${last}`;
    const monthName = SHORT_MONTHS[parseDateString(dates[0]).getMonth()];
    chunks.push({ label, tooltip: `${label} ${monthName}`, dates });
  }
  return chunks;
}

/** Chunks as chart buckets the metric series builders understand (grouped, like the yearly months). */
export function chunksAsDays(chunks: readonly MonthChunk[]): PeriodDay[] {
  return chunks.map((c, i) => ({
    dateStr: c.dates[0],
    dayNum: i + 1,
    dayName: c.tooltip,
    axisLabel: c.label,
    tooltipLabel: c.label,
    tooltipTitle: c.tooltip,
    monthDates: c.dates,
  }));
}

/** One daily bucket per date, carrying its log, so a yearly range can be summarised per day. */
export function dailyDaysFor(
  dates: readonly string[],
  dailyLogs: Record<string, DailyLog | undefined>
): PeriodDay[] {
  return dates.map(dateStr => {
    const d = parseDateString(dateStr);
    return {
      dateStr,
      dayNum: d.getDate(),
      dayName: dateStr,
      axisLabel: String(d.getDate()),
      tooltipLabel: dateStr,
      tooltipTitle: dateStr,
      log: dailyLogs[dateStr],
    };
  });
}

export interface PersonalRecordSession {
  /** Local YYYY-MM-DD */
  date: string;
  deleted?: boolean;
  prCount?: number;
  prRecords?: readonly unknown[];
}

const prsOf = (s: PersonalRecordSession): number => s.prCount ?? s.prRecords?.length ?? 0;

/** Sessions per group of dates (each group contiguous); deleted sessions are left out. */
export function sessionsPerGroup(
  sessions: readonly PersonalRecordSession[],
  groups: readonly (readonly string[])[]
): number[] {
  return groups.map(dates => {
    if (dates.length === 0) return 0;
    const lo = dates[0];
    const hi = dates[dates.length - 1];
    return sessions.filter(s => !s.deleted && s.date >= lo && s.date <= hi).length;
  });
}

/** Personal records set in sessions that fall on or between the first and last of `dates`. */
export function personalRecordsInDates(
  sessions: readonly PersonalRecordSession[],
  dates: readonly string[]
): number {
  if (dates.length === 0) return 0;
  const lo = dates[0];
  const hi = dates[dates.length - 1];
  return sessions.reduce(
    (sum, s) => (!s.deleted && s.date >= lo && s.date <= hi ? sum + Math.max(0, prsOf(s)) : sum),
    0
  );
}

/** "1 Jan – 13 Dec · Year to date" for the current year, "1 Jan – 31 Dec" for a finished one. */
export function yearCoverageLabel(year: number, todayStr: string): string {
  const now = parseDateString(todayStr);
  if (year === now.getFullYear()) {
    return `1 Jan – ${now.getDate()} ${SHORT_MONTHS[now.getMonth()]} · Year to date`;
  }
  return '1 Jan – 31 Dec';
}

/** Dates of a calendar month as YYYY-MM-DD strings. */
export function datesOfMonth(year: number, monthIndex: number): string[] {
  const n = new Date(year, monthIndex + 1, 0).getDate();
  return Array.from({ length: n }, (_, i) => toDateString(new Date(year, monthIndex, i + 1)));
}
