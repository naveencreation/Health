/** Which habits were logged on which days, for the Month calendar and the Year month grid. Pure. */
import type { DailyLog } from '@/types';
import { parseDateString } from '@/utils/dateUtils';

export type HabitId = 'food' | 'water' | 'steps';
export type HabitFilter = 'all' | HabitId;

export interface HabitFlags {
  food: boolean;
  water: boolean;
  steps: boolean;
}

/** Food = any meal item, water and steps = anything above zero. */
export function habitFlags(log: DailyLog | null | undefined): HabitFlags {
  return {
    food: (log?.meals?.length ?? 0) > 0,
    water: (log?.waterMl ?? 0) > 0,
    steps: (log?.steps ?? 0) > 0,
  };
}

export const habitCount = (f: HabitFlags): number =>
  (f.food ? 1 : 0) + (f.water ? 1 : 0) + (f.steps ? 1 : 0);

export interface CalendarCell {
  dateStr: string;
  day: number;
  /** Null for days after today */
  flags: HabitFlags | null;
  count: number;
}

export interface MonthCalendar {
  /** Empty cells before day 1 in a Monday-first week */
  leadingBlanks: number;
  cells: CalendarCell[];
}

/** One cell per date (a whole month, in order). Days after `todayStr` carry no flags. */
export function buildMonthCalendar(
  dates: readonly string[],
  dailyLogs: Record<string, DailyLog | undefined>,
  todayStr: string
): MonthCalendar {
  if (dates.length === 0) return { leadingBlanks: 0, cells: [] };
  const weekday = parseDateString(dates[0]).getDay(); // 0 = Sunday
  const cells = dates.map((dateStr, i) => {
    const future = dateStr > todayStr;
    const flags = future ? null : habitFlags(dailyLogs[dateStr]);
    return { dateStr, day: i + 1, flags, count: flags ? habitCount(flags) : 0 };
  });
  return { leadingBlanks: (weekday + 6) % 7, cells };
}

/**
 * Shade level of one calendar cell: null for a future day. 'all' gives 0-3 (habits logged);
 * a single habit gives 0 (not logged) or 1 (logged).
 */
export function cellLevel(cell: CalendarCell, filter: HabitFilter): number | null {
  if (!cell.flags) return null;
  if (filter === 'all') return cell.count;
  return cell.flags[filter] ? 1 : 0;
}

export interface HabitDayCounts {
  food: number;
  water: number;
  steps: number;
  /** Dates up to and including today */
  elapsed: number;
}

/** Days on which each habit was logged among the dates that have started. */
export function countHabitDays(
  dates: readonly string[],
  dailyLogs: Record<string, DailyLog | undefined>,
  todayStr: string
): HabitDayCounts {
  const out: HabitDayCounts = { food: 0, water: 0, steps: 0, elapsed: 0 };
  for (const d of dates) {
    if (d > todayStr) continue;
    out.elapsed++;
    const f = habitFlags(dailyLogs[d]);
    if (f.food) out.food++;
    if (f.water) out.water++;
    if (f.steps) out.steps++;
  }
  return out;
}

export interface MonthCoverage {
  /** Days of the month that have started; 0 for a month still ahead */
  elapsed: number;
  /** Logged habit-days (all: summed over the three habits) */
  logged: number;
  /** Habit-days that could have been logged (all: elapsed x 3) */
  possible: number;
  /** 0-1, null when the month has not started */
  ratio: number | null;
}

/** Logging coverage per month: share of started days with the habit (or all three) logged. */
export function monthCoverage(
  months: readonly (readonly string[])[],
  dailyLogs: Record<string, DailyLog | undefined>,
  todayStr: string,
  filter: HabitFilter
): MonthCoverage[] {
  return months.map(dates => {
    const c = countHabitDays(dates, dailyLogs, todayStr);
    if (c.elapsed === 0) return { elapsed: 0, logged: 0, possible: 0, ratio: null };
    const logged = filter === 'all' ? c.food + c.water + c.steps : c[filter];
    const possible = filter === 'all' ? c.elapsed * 3 : c.elapsed;
    return { elapsed: c.elapsed, logged, possible, ratio: logged / possible };
  });
}

/** Shade of a month tile: 2 = well covered (85% or more), 1 = mostly (65% or more), 0 = light. */
export function coverageShade(ratio: number): 0 | 1 | 2 {
  return ratio >= 0.85 ? 2 : ratio >= 0.65 ? 1 : 0;
}

/** The Month-tab offset (months back from today's month, <= 0) of a month of a given year. */
export function monthOffsetFor(year: number, monthIndex: number, todayStr: string): number {
  const now = parseDateString(todayStr);
  return year * 12 + monthIndex - (now.getFullYear() * 12 + now.getMonth());
}
