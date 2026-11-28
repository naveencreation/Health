import { DailyLog } from '@/types';
import { calculateStepMetrics } from '@/services/domain/stepMetrics';
import { PeriodDay, bucketDatesOf, reportAxisOf } from '@/services/insights/periodRange';

/** One chart bucket: steps against the daily goal. */
export interface DayStepData {
  dateStr: string;
  dayNum: number | string;
  dayName: string;
  steps: number;
  goalSteps: number;
  completionPct: number;
}

/** One chart bucket: calories burned by walking. */
export interface DayCalorieData {
  dateStr: string;
  dayNum: number | string;
  dayName: string;
  calories: number;
}

/** One chart bucket: minutes spent walking. */
export interface DayTimeData {
  dateStr: string;
  dayNum: number | string;
  dayName: string;
  durationMinutes: number;
}

export interface StepSummaryData {
  totalSteps: number;
  totalCalories: number;
  totalDistanceKm: number;
  totalDurationMinutes: number;
}

export interface StepPeriodAverages {
  /** Days of the period with steps (the divisor of every average below) */
  loggedDays: number;
  avgSteps: number;
  avgCalories: number;
  avgDistanceKm: number;
  avgDurationMinutes: number;
}

export interface MovementAnalyticsResult {
  stepDays: DayStepData[];
  calorieBurnDays: DayCalorieData[];
  timeDays: DayTimeData[];
  stepSummary: StepSummaryData;
  /** Per-day averages over the days that have steps; days without a log (or still ahead) are not zeros */
  periodAverages: StepPeriodAverages;
}

// 0 steps means 0 minutes, not the 1-minute floor calculateStepMetrics applies
const metricsFor = (steps: number) => calculateStepMetrics(steps, steps > 0 ? undefined : 0);

const summaryFor = (steps: number): StepSummaryData => {
  const m = metricsFor(steps);
  return {
    totalSteps: steps,
    totalCalories: m.calories,
    totalDistanceKm: m.distanceKm,
    totalDurationMinutes: m.durationMinutes,
  };
};

/** Every step ever logged, as the all-time totals card shows them. */
export function computeAllTimeStepSummary(dailyLogs: Record<string, DailyLog>): StepSummaryData {
  let all = 0;
  Object.values(dailyLogs).forEach(log => {
    all += log?.steps ?? 0;
  });
  return summaryFor(all);
}

/**
 * Computes step metrics, completion percentages, calorie burn, and duration trends.
 * Grouped bars are averages per logged day; the summary totals are real sums.
 */
export function computeMovementAnalytics(
  days: PeriodDay[],
  dailyLogs: Record<string, DailyLog>,
  dailyStepGoal: number
): MovementAnalyticsResult {
  let totalSteps = 0;
  let loggedDays = 0;

  const stepDays: DayStepData[] = [];
  const calorieBurnDays: DayCalorieData[] = [];
  const timeDays: DayTimeData[] = [];

  days.forEach(item => {
    let steps = 0;

    if ('log' in item) {
      steps = item.log?.steps || 0;
      totalSteps += steps;
      if (steps > 0) loggedDays++;
    } else {
      let bucketSum = 0;
      let count = 0;
      bucketDatesOf(item).forEach(d => {
        const s = dailyLogs[d]?.steps;
        if (s && s > 0) {
          bucketSum += s;
          count++;
        }
      });
      steps = count > 0 ? Math.round(bucketSum / count) : 0;
      totalSteps += bucketSum;
      loggedDays += count;
    }

    const metrics = metricsFor(steps);
    const base = { dateStr: item.dateStr, dayNum: reportAxisOf(item), dayName: item.dayName };

    stepDays.push({
      ...base,
      steps,
      goalSteps: dailyStepGoal,
      completionPct: dailyStepGoal > 0 ? Math.round((steps / dailyStepGoal) * 100) : 0,
    });
    calorieBurnDays.push({ ...base, calories: metrics.calories });
    timeDays.push({ ...base, durationMinutes: metrics.durationMinutes });
  });

  const stepSummary = summaryFor(totalSteps);
  const avg = (n: number, digits = 0) => {
    if (loggedDays === 0) return 0;
    const f = 10 ** digits;
    return Math.round((n / loggedDays) * f) / f;
  };

  return {
    stepDays,
    calorieBurnDays,
    timeDays,
    stepSummary,
    periodAverages: {
      loggedDays,
      avgSteps: avg(totalSteps),
      avgCalories: avg(stepSummary.totalCalories),
      avgDistanceKm: avg(stepSummary.totalDistanceKm, 1),
      avgDurationMinutes: avg(stepSummary.totalDurationMinutes),
    },
  };
}
