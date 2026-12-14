/**
 * Which Insights screen to show for a viewed period, plus the two modifiers that can sit on top of
 * the normal screen (partial data, goals missing). Pure: no React.
 */
import type { DailyLog, UserGoals } from '@/types';
import { buildPeriodRange, type ReportTimeframe } from './periodRange';
import { countSessionsInRange, type CountableSession } from './workoutCount';

export type OverviewState = 'first-time' | 'empty-period' | 'normal';

type Logs = Record<string, DailyLog | undefined>;

/** A day with food on it: at least one logged meal item. */
export const dayHasFood = (log: DailyLog | undefined): boolean => (log?.meals?.length ?? 0) > 0;

/** A day with water on it, as a total or as drink entries. */
export const dayHasWater = (log: DailyLog | undefined): boolean =>
  (log?.waterMl ?? 0) > 0 || (log?.waterEntries?.length ?? 0) > 0;

/** A day with steps on it, as a total or as step entries. */
export const dayHasSteps = (log: DailyLog | undefined): boolean =>
  (log?.steps ?? 0) > 0 || (log?.stepEntries?.length ?? 0) > 0;

const dayHasWeight = (log: DailyLog | undefined): boolean =>
  (log?.weightKg ?? 0) > 0 || (log?.weightEntries?.length ?? 0) > 0;

/** A day with a record of any kind: a meal, a drink, steps, a weigh-in or a logged activity. */
export function dayHasRecord(log: DailyLog | undefined): boolean {
  if (!log) return false;
  return (
    dayHasFood(log) ||
    dayHasWater(log) ||
    dayHasSteps(log) ||
    dayHasWeight(log) ||
    (log.activities?.length ?? 0) > 0
  );
}

/** Dates of every day that carries a record (training sessions included), unsorted. */
function recordDates(dailyLogs: Logs, sessions: readonly CountableSession[] | null): string[] {
  const out: string[] = [];
  for (const date of Object.keys(dailyLogs)) {
    if (dayHasRecord(dailyLogs[date])) out.push(date);
  }
  for (const s of sessions ?? []) if (!s.deleted) out.push(s.date);
  return out;
}

/** Nothing recorded on any day, ever. */
export function hasNoRecordsEver(
  dailyLogs: Logs,
  sessions: readonly CountableSession[] | null
): boolean {
  return recordDates(dailyLogs, sessions).length === 0;
}

/** Whether any of the dates carries a record (a training session counts). */
export function datesHaveRecords(
  dailyLogs: Logs,
  sessions: readonly CountableSession[] | null,
  dates: readonly string[]
): boolean {
  if (dates.length === 0) return false;
  if (dates.some(d => dayHasRecord(dailyLogs[d]))) return true;
  const lo = dates.reduce((a, b) => (b < a ? b : a));
  const hi = dates.reduce((a, b) => (b > a ? b : a));
  return countSessionsInRange(sessions ?? [], lo, hi) > 0;
}

/** First-time wins over everything; then an empty period; otherwise the normal screen. */
export function selectOverviewState(args: {
  dailyLogs: Logs;
  sessions: readonly CountableSession[] | null;
  periodDates: readonly string[];
}): OverviewState {
  const { dailyLogs, sessions, periodDates } = args;
  if (hasNoRecordsEver(dailyLogs, sessions)) return 'first-time';
  return datesHaveRecords(dailyLogs, sessions, periodDates) ? 'normal' : 'empty-period';
}

/**
 * The offset of the most recent period before the viewed one that has records, or null when
 * there is none. Offsets count back from the current period (0, -1, -2 ...).
 */
export function findLatestRecordedOffset(args: {
  timeframe: ReportTimeframe;
  offset: number;
  todayStr: string;
  dailyLogs: Logs;
  sessions: readonly CountableSession[] | null;
}): number | null {
  const { timeframe, offset, todayStr, dailyLogs, sessions } = args;
  const dates = recordDates(dailyLogs, sessions);
  if (dates.length === 0) return null;
  const earliest = dates.reduce((a, b) => (b < a ? b : a));
  const logs = dailyLogs as Record<string, DailyLog>;
  // Hard stop for odd data: about 25 years of weeks
  for (let off = offset - 1, guard = 0; guard < 1300; off--, guard++) {
    const range = buildPeriodRange(timeframe, off, todayStr, logs);
    if (range.allDates[range.allDates.length - 1] < earliest) return null;
    if (datesHaveRecords(dailyLogs, sessions, range.allDates)) return off;
  }
  return null;
}

/** Days of the period that are over: up to today, today left out while it is in progress. */
export const elapsedDates = (periodDates: readonly string[], todayStr: string): string[] =>
  periodDates.filter(d => d < todayStr);

export interface PeriodCoverage {
  /** Days of the period that are over */
  elapsed: number;
  /** Elapsed days with food, with water, with steps, and with food or water */
  foodDays: number;
  waterDays: number;
  stepDays: number;
  foodOrWaterDays: number;
  /** Records exist, but food or water were logged on fewer than half of the elapsed days */
  partial: boolean;
}

export function periodCoverage(
  dailyLogs: Logs,
  periodDates: readonly string[],
  todayStr: string
): PeriodCoverage {
  const days = elapsedDates(periodDates, todayStr);
  let foodDays = 0;
  let waterDays = 0;
  let stepDays = 0;
  let foodOrWaterDays = 0;
  for (const d of days) {
    const log = dailyLogs[d];
    const food = dayHasFood(log);
    const water = dayHasWater(log);
    if (food) foodDays++;
    if (water) waterDays++;
    if (dayHasSteps(log)) stepDays++;
    if (food || water) foodOrWaterDays++;
  }
  return {
    elapsed: days.length,
    foodDays,
    waterDays,
    stepDays,
    foodOrWaterDays,
    // Either habit under half the elapsed days makes the period partial (food 3/7 or water 2/7)
    partial: days.length > 0 && (foodDays * 2 < days.length || waterDays * 2 < days.length),
  };
}

export type GoalKey = 'calories' | 'water' | 'steps' | 'workouts' | 'weight';

export const GOAL_TOTAL = 5;

export interface GoalStatus {
  configured: Record<GoalKey, boolean>;
  setCount: number;
  total: number;
  missing: GoalKey[];
}

const isSet = (v: unknown): boolean => typeof v === 'number' && Number.isFinite(v) && v > 0;

/**
 * Which of the five goals the user has set: a stored value that is absent, zero or not a number
 * means a default is being applied (see `resolveGoals`), so it counts as not configured. A
 * stored value that merely equals the default counts as set. `weeklyWorkouts` is null when the
 * training module is not there: that goal cannot be set, so it is not reported as missing.
 */
export function goalStatus(
  userGoals: Partial<UserGoals> | null | undefined,
  weeklyWorkouts: number | null | undefined
): GoalStatus {
  const g = userGoals ?? {};
  const configured: Record<GoalKey, boolean> = {
    calories: isSet(g.dailyCalorieBudget),
    water: isSet(g.waterGoalMl),
    steps: isSet(g.stepGoal),
    workouts:
      weeklyWorkouts === null || weeklyWorkouts === undefined ? true : isSet(weeklyWorkouts),
    weight: isSet(g.targetWeightKg),
  };
  const keys = Object.keys(configured) as GoalKey[];
  const missing = keys.filter(k => !configured[k]);
  return { configured, setCount: keys.length - missing.length, total: GOAL_TOTAL, missing };
}
