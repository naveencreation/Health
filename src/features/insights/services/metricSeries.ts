import { getHydrationFactor } from '@/services/domain/hydration';
import { resolveGoals } from '@/services/domain/goals';
import { ATWATER } from '@/services/domain/nutritionMath';
import { computeCalorieDays, computeMacroRatioDays } from '@/features/nutrition/services';
import { computeMovementAnalytics } from '@/features/movement/services';
import { computeHydrationAnalytics, splitWaterByDay } from '@/features/hydration/services';
import { computeWeightAnalytics } from '@/features/weight/services';
import { GOAL_RULE } from '@/services/insights/metricRegistry';
import {
  PeriodDay,
  PeriodRange,
  comparisonPhrase,
  completedBucketCount,
  bucketDatesOf,
} from '@/services/insights/periodRange';
import { buildAlignedChange, PeriodChange } from '@/services/insights/metricTrend';
import { findLastWeighIn } from '@/services/insights/lastWeighIn';
import { summarizeSeries } from '@/services/insights/seriesSummary';
import type {
  CalorieSeries,
  InsightMetric,
  MetricSeries,
  MetricSeriesContext,
  StepSeries,
  WaterSeries,
  WeightSeries,
} from '@/services/insights/metricSeries.types';
import { kgFactor } from '@/utils/units';

/** Daily buckets (week, month); the yearly view groups days into months. */
const isDaily = (days: PeriodDay[]) => !days.some(d => d.monthDates);

const pointsOf = (days: { dateStr: string }[], values: number[]) =>
  days.map((d, i) => ({ dateStr: d.dateStr, value: values[i] }));

function buildCalorieSeries(
  days: PeriodDay[],
  ctx: MetricSeriesContext,
  elapsed: number
): CalorieSeries {
  const { dailyLogs, userGoals, todayStr } = ctx;
  const goals = resolveGoals(userGoals);
  const goal = goals.dailyCalorieBudget;
  const calDays = computeCalorieDays(days, goal, dailyLogs);
  const values = calDays.map(d => d.calories);
  const summary = summarizeSeries(pointsOf(calDays, values), goal, todayStr, GOAL_RULE.calories, {
    excludeToday: isDaily(days),
  });
  const macroDays = computeMacroRatioDays(days, userGoals, dailyLogs);
  const countedCalDates = new Set(calDays.filter(d => d.calories > 0 && (!isDaily(days) || summary?.partialToday || d.dateStr !== todayStr)).map(d => d.dateStr));
  const macroLogged = macroDays.filter(d => countedCalDates.has(d.dateStr));
  const avgG = (k: 'proteinGrams' | 'carbsGrams' | 'fatGrams') =>
    macroLogged.length
      ? Math.round(macroLogged.reduce((t, d) => t + (d[k] ?? 0), 0) / macroLogged.length)
      : 0;
  const protein = avgG('proteinGrams');
  const targets = {
    protein: goals.targetProtein,
    carbs: goals.targetCarbs,
    fat: goals.targetFat,
  };
  const macroKcal = macroDays.map(d => {
    const p = (d.proteinGrams ?? 0) * ATWATER.protein;
    const c = (d.carbsGrams ?? 0) * ATWATER.carbs;
    const f = (d.fatGrams ?? 0) * ATWATER.fat;
    return p + c + f > 0 ? { protein: p, carbs: c, fat: f } : null;
  });
  return {
    metric: 'calories',
    values,
    goal,
    summary,
    hasData: summary !== null,
    elapsed,
    protein: { avg: protein, target: targets.protein },
    macroKcal,
    macroAvg: { protein, carbs: avgG('carbsGrams'), fat: avgG('fatGrams'), targets },
  };
}

function buildStepSeries(days: PeriodDay[], ctx: MetricSeriesContext, elapsed: number): StepSeries {
  const { dailyLogs, userGoals, todayStr } = ctx;
  const goal = resolveGoals(userGoals).stepGoal;
  const { stepDays, stepSummary } = computeMovementAnalytics(days, dailyLogs, goal);
  const values = stepDays.map(d => d.steps);
  const summary = summarizeSeries(pointsOf(stepDays, values), goal, todayStr, GOAL_RULE.steps, {
    excludeToday: isDaily(days),
  });
  return {
    metric: 'steps',
    values,
    goal,
    summary,
    hasData: summary !== null,
    elapsed,
    movement: {
      totalSteps: stepSummary.totalSteps,
      distanceKm: stepSummary.totalDistanceKm,
      burnedKcal: stepSummary.totalCalories,
    },
  };
}

function buildWaterSeries(
  days: PeriodDay[],
  ctx: MetricSeriesContext,
  elapsed: number
): WaterSeries {
  const { dailyLogs, userGoals, todayStr } = ctx;
  const goal = resolveGoals(userGoals).waterGoalMl;
  const { waterCompletionDays, drinkTypesBreakdown } = computeHydrationAnalytics(
    days,
    dailyLogs,
    goal
  );
  const values = waterCompletionDays.map(d => d.intakeMl);
  const summary = summarizeSeries(
    pointsOf(waterCompletionDays, values),
    goal,
    todayStr,
    GOAL_RULE.water,
    { excludeToday: isDaily(days) }
  );
  const countedDrinks = drinkTypesBreakdown
    .map(d => ({ ...d, countedMl: d.amountMl * getHydrationFactor(d.id) }))
    .filter(d => d.countedMl > 0)
    .sort((a, b) => b.countedMl - a.countedMl);
  const totalMl = Math.round(countedDrinks.reduce((sum, d) => sum + d.countedMl, 0));
  const top = countedDrinks[0];
  return {
    metric: 'water',
    values,
    goal,
    summary,
    hasData: summary !== null,
    elapsed,
    waterSplit: splitWaterByDay(days),
    water: {
      totalMl,
      topDrink: top ? { name: top.name, pct: Math.round(top.countedMl / totalMl * 100) } : null,
    },
  };
}

function buildWeightSeries(
  days: PeriodDay[],
  ctx: MetricSeriesContext,
  elapsed: number
): WeightSeries {
  const { dailyLogs, userGoals } = ctx;
  const goals = resolveGoals(userGoals);
  const unit = goals.weightUnit === 'lbs' ? 'lbs' : 'kg';
  const { weightTrendDays, weightSummary } = computeWeightAnalytics(
    days,
    dailyLogs,
    goals.currentWeightKg,
    userGoals,
    unit
  );
  const values = weightTrendDays.map(d => d.displayWeight);
  const dates = new Set(days.flatMap(bucketDatesOf));
  const loggedCount = [...dates].filter(date => {
    const day = days.find(d => d.dateStr === date && 'log' in d);
    const weight = (day?.log ?? dailyLogs[date])?.weightKg;
    return typeof weight === 'number' && Number.isFinite(weight) && weight > 0;
  }).length;
  // The last weigh-in on or before the end of the viewed period, so a past week does not
  // show a weight logged after it
  const lastDay = days[days.length - 1];
  const rangeEnd = lastDay?.monthDates?.[lastDay.monthDates.length - 1] ?? lastDay?.dateStr;
  return {
    metric: 'weight',
    values,
    goal: null,
    summary: null,
    hasData: loggedCount > 0,
    elapsed,
    weight: {
      unit,
      unitFactor: kgFactor(unit),
      currentKg: weightSummary.currentWeightKg,
      netChangeKg: weightSummary.netChangeKg,
      targetKg: weightSummary.targetWeightKg,
      loggedCount,
      lastWeighIn: findLastWeighIn(dailyLogs, rangeEnd ?? ctx.todayStr),
    },
  };
}

export function buildMetricSeries(
  metric: 'calories',
  days: PeriodDay[],
  ctx: MetricSeriesContext
): CalorieSeries;
export function buildMetricSeries(
  metric: 'steps',
  days: PeriodDay[],
  ctx: MetricSeriesContext
): StepSeries;
export function buildMetricSeries(
  metric: 'water',
  days: PeriodDay[],
  ctx: MetricSeriesContext
): WaterSeries;
export function buildMetricSeries(
  metric: 'weight',
  days: PeriodDay[],
  ctx: MetricSeriesContext
): WeightSeries;
export function buildMetricSeries(
  metric: InsightMetric,
  days: PeriodDay[],
  ctx: MetricSeriesContext
): MetricSeries;
export function buildMetricSeries(
  metric: InsightMetric,
  days: PeriodDay[],
  ctx: MetricSeriesContext
): MetricSeries {
  const elapsed = days.filter(d => d.dateStr <= ctx.todayStr).length;
  switch (metric) {
    case 'calories':
      return buildCalorieSeries(days, ctx, elapsed);
    case 'steps':
      return buildStepSeries(days, ctx, elapsed);
    case 'water':
      return buildWaterSeries(days, ctx, elapsed);
    case 'weight':
      return buildWeightSeries(days, ctx, elapsed);
  }
}

/**
 * The "vs previous period" line for a metric, like for like: a partly finished week, month or year
 * is compared with the same number of buckets of the one before, and today (still open) is left
 * out. The Insights card and the Details screen both use it, so they always agree.
 */
export function buildMetricComparison(
  metric: InsightMetric,
  range: PeriodRange,
  prevRange: PeriodRange,
  ctx: MetricSeriesContext
): PeriodChange | null {
  const done = completedBucketCount(range, ctx.todayStr);
  const aligned = done < range.days.length;
  const n = aligned ? done : range.days.length;
  if (n === 0) return null;
  const current = buildMetricSeries(metric, range.days.slice(0, n), ctx);
  const previous = buildMetricSeries(metric, prevRange.days.slice(0, n), ctx);
  return buildAlignedChange(metric, current, previous, comparisonPhrase(range, aligned));
}
