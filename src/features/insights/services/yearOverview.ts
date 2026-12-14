/** Everything the Year view shows beyond the shared cards, from the logs. Pure: no React. */
import type { DailyLog, UserGoals } from '@/types';
import type { PeriodRange } from '@/services/insights/periodRange';
import { buildMetricSeries } from './metricSeries';
import {
  countHabitDays,
  monthCoverage,
  type HabitDayCounts,
  type HabitFilter,
  type MonthCoverage,
} from '@/services/insights/habitConsistency';
import {
  dailyDaysFor,
  personalRecordsInDates,
  sessionsPerGroup,
  type PersonalRecordSession,
} from '@/services/insights/periodBreakdown';
import { findLastWeighIn, type LastWeighIn } from '@/services/insights/lastWeighIn';
import {
  weightChange,
  weightPointsPerDay,
  weightPointsPerMonth,
  type WeightPoint,
} from '@/features/weight/services/weightLine';
import { parseDateString } from '@/utils/dateUtils';

export interface YearOverview {
  year: number;
  /** Index (0-11) of the month still in progress; null for a finished year */
  partialMonth: number | null;
  /** Per month: has it started */
  started: boolean[];
  habitDays: HabitDayCounts;
  coverage: Record<HabitFilter, MonthCoverage[]>;
  /** Monthly values are averages per logged day; null for months that have not started */
  nutrition: { avg: number | null; goal: number; values: (number | null)[] };
  hydration: { avgMl: number | null; goalMl: number; values: (number | null)[] };
  movement: {
    avg: number | null;
    goal: number;
    hits: number;
    logged: number;
    totalSteps: number;
    values: (number | null)[];
  };
  /** Null without a training provider */
  training: {
    count: number;
    values: (number | null)[];
    monthsTrained: number;
    elapsedMonths: number;
    personalRecords: number;
  } | null;
  weight: {
    /** The latest weigh-in of each month (null = none), in kg */
    monthly: (WeightPoint | null)[];
    /** The first weigh-in of the year */
    first: WeightPoint | null;
    /** Latest minus first weigh-in of the year in kg; null with fewer than two months of data */
    change: number | null;
    last: LastWeighIn | null;
  };
}

export interface YearOverviewInput {
  range: PeriodRange;
  dailyLogs: Record<string, DailyLog>;
  userGoals: UserGoals;
  todayStr: string;
  sessions: readonly PersonalRecordSession[] | null;
}

const FILTERS: HabitFilter[] = ['all', 'food', 'water', 'steps'];

export function buildYearOverview(input: YearOverviewInput): YearOverview {
  const { range, dailyLogs, userGoals, todayStr } = input;
  // A session dated after today (clock changes, imports) is not counted
  const sessions = input.sessions?.filter(s => s.date <= todayStr) ?? null;
  const ctx = { dailyLogs, userGoals, todayStr };
  const months = range.days.map(d => d.monthDates ?? [d.dateStr]);
  const year = parseDateString(range.allDates[0]).getFullYear();
  const started = months.map(m => m[0] <= todayStr);
  const partialMonth = months.findIndex(m => m.includes(todayStr));

  // Per-day series give the "per logged day" averages and goal days of the whole year
  const daily = dailyDaysFor(range.allDates, dailyLogs);
  const calDaily = buildMetricSeries('calories', daily, ctx);
  const waterDaily = buildMetricSeries('water', daily, ctx);
  const stepDaily = buildMetricSeries('steps', daily, ctx);
  // One bar per month: the average of that month's logged days
  const calMonthly = buildMetricSeries('calories', range.days, ctx);
  const waterMonthly = buildMetricSeries('water', range.days, ctx);
  const stepMonthly = buildMetricSeries('steps', range.days, ctx);
  const perMonth = (values: (number | null)[]) =>
    values.map((v, i) => (started[i] ? (v ?? 0) : null));

  const counts = sessions ? sessionsPerGroup(sessions, months) : [];
  const monthly = weightPointsPerMonth(dailyLogs, year, todayStr);
  const yearWeigh = weightPointsPerDay(
    dailyLogs,
    range.allDates[0],
    range.allDates[range.allDates.length - 1],
    todayStr
  );

  return {
    year,
    partialMonth: partialMonth >= 0 ? partialMonth : null,
    started,
    habitDays: countHabitDays(range.allDates, dailyLogs, todayStr),
    coverage: Object.fromEntries(
      FILTERS.map(f => [f, monthCoverage(months, dailyLogs, todayStr, f)])
    ) as Record<HabitFilter, MonthCoverage[]>,
    nutrition: {
      avg: calDaily.summary?.avg ?? null,
      goal: calMonthly.goal,
      values: perMonth(calMonthly.values),
    },
    hydration: {
      avgMl: waterDaily.summary?.avg ?? null,
      goalMl: waterMonthly.goal,
      values: perMonth(waterMonthly.values),
    },
    movement: {
      avg: stepDaily.summary?.avg ?? null,
      goal: stepDaily.goal,
      hits: stepDaily.values.filter(v => (v ?? 0) > 0 && (v ?? 0) >= stepDaily.goal).length,
      logged: stepDaily.values.filter(v => (v ?? 0) > 0).length,
      totalSteps: stepDaily.movement.totalSteps,
      values: perMonth(stepMonthly.values),
    },
    training: sessions
      ? {
          count: counts.reduce((a, b) => a + b, 0),
          values: counts.map((n, i) => (started[i] ? n : null)),
          monthsTrained: counts.filter(n => n > 0).length,
          elapsedMonths: started.filter(Boolean).length,
          personalRecords: personalRecordsInDates(sessions, range.allDates),
        }
      : null,
    weight: {
      monthly,
      first: yearWeigh[0] ?? null,
      change: weightChange(yearWeigh),
      last: findLastWeighIn(dailyLogs, range.allDates[range.allDates.length - 1]),
    },
  };
}
