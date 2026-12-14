/** Everything the Month view shows beyond the shared cards, from the logs. Pure: no React. */
import type { DailyLog, UserGoals } from '@/types';
import type { PeriodRange } from '@/services/insights/periodRange';
import { buildMetricSeries } from './metricSeries';
import {
  buildMonthCalendar,
  countHabitDays,
  type HabitDayCounts,
  type MonthCalendar,
} from '@/services/insights/habitConsistency';
import {
  chunksAsDays,
  monthWeekChunks,
  personalRecordsInDates,
  sessionsPerGroup,
  type PersonalRecordSession,
} from '@/services/insights/periodBreakdown';
import { findLastWeighIn, type LastWeighIn } from '@/services/insights/lastWeighIn';
import {
  weightChange,
  weightPointsPerDay,
  type WeightPoint,
} from '@/features/weight/services/weightLine';

export interface ChartBucket {
  /** Axis text */
  label: string;
  /** Shown when the bar is tapped, e.g. '1–7 Nov' */
  tooltip: string;
  /** Null when the bucket has not started: no bar */
  value: number | null;
}

export interface MonthOverview {
  calendar: MonthCalendar;
  daysInMonth: number;
  habitDays: HabitDayCounts;
  nutrition: { avg: number | null; goal: number; buckets: ChartBucket[] };
  hydration: { avgMl: number | null; goalMl: number; totalMl: number };
  movement: {
    avg: number | null;
    goal: number;
    hits: number;
    elapsed: number;
    totalSteps: number;
  };
  /** Null without a training provider */
  training: {
    weeks: number[];
    weeksWithTraining: number;
    personalRecords: number;
  } | null;
  weight: {
    /** The latest weigh-in of each day of the month, oldest first, in kg */
    points: WeightPoint[];
    /** Last minus first in kg; null with fewer than two weigh-ins */
    change: number | null;
    last: LastWeighIn | null;
  };
}

export interface MonthOverviewInput {
  range: PeriodRange;
  dailyLogs: Record<string, DailyLog>;
  userGoals: UserGoals;
  todayStr: string;
  sessions: readonly PersonalRecordSession[] | null;
}

export function buildMonthOverview(input: MonthOverviewInput): MonthOverview {
  const { range, dailyLogs, userGoals, todayStr } = input;
  // A session dated after today (clock changes, imports) is not counted
  const sessions = input.sessions?.filter(s => s.date <= todayStr) ?? null;
  const ctx = { dailyLogs, userGoals, todayStr };
  const dates = range.allDates;
  const chunks = monthWeekChunks(dates);
  const chunkDays = chunksAsDays(chunks);

  const calories = buildMetricSeries('calories', range.days, ctx);
  const chunkCalories = buildMetricSeries('calories', chunkDays, ctx);
  const water = buildMetricSeries('water', range.days, ctx);
  const steps = buildMetricSeries('steps', range.days, ctx);

  const weeks = sessions
    ? sessionsPerGroup(
        sessions,
        chunks.map(c => c.dates)
      )
    : [];
  const weightPts = weightPointsPerDay(dailyLogs, dates[0], dates[dates.length - 1], todayStr);

  return {
    calendar: buildMonthCalendar(dates, dailyLogs, todayStr),
    daysInMonth: dates.length,
    habitDays: countHabitDays(dates, dailyLogs, todayStr),
    nutrition: {
      avg: calories.summary?.avg ?? null,
      goal: calories.goal,
      buckets: chunks.map((c, i) => ({
        label: c.label,
        tooltip: c.tooltip,
        value: c.dates[0] > todayStr ? null : (chunkCalories.values[i] ?? 0),
      })),
    },
    hydration: {
      avgMl: water.summary?.avg ?? null,
      goalMl: water.goal,
      totalMl: water.water.totalMl,
    },
    movement: {
      avg: steps.summary?.avg ?? null,
      goal: steps.goal,
      hits: steps.values.filter(v => (v ?? 0) > 0 && (v ?? 0) >= steps.goal).length,
      elapsed: steps.elapsed,
      totalSteps: steps.movement.totalSteps,
    },
    training: sessions
      ? {
          weeks,
          weeksWithTraining: weeks.filter(n => n > 0).length,
          personalRecords: personalRecordsInDates(sessions, dates),
        }
      : null,
    weight: {
      points: weightPts,
      change: weightChange(weightPts),
      last: findLastWeighIn(dailyLogs, dates[dates.length - 1]),
    },
  };
}
