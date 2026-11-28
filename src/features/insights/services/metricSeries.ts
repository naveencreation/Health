import { resolveGoals } from '@/services/domain/goals';
import { ATWATER } from '@/services/domain/nutritionMath';
import { computeCalorieDays, computeMacroRatioDays } from '@/features/nutrition/services';
import { computeMovementAnalytics } from '@/features/movement/services';
import { computeHydrationAnalytics, splitWaterByDay } from '@/features/hydration/services';
import { computeWeightAnalytics } from '@/features/weight/services';
import { GOAL_RULE } from '@/services/insights/metricRegistry';
import { PeriodDay } from '@/services/insights/periodRange';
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
  const summary = summarizeSeries(pointsOf(calDays, values), goal, todayStr, GOAL_RULE.calories);
  const macroDays = computeMacroRatioDays(days, userGoals, dailyLogs);
  const macroLogged = macroDays.filter(
    d => (d.proteinGrams ?? 0) + (d.carbsGrams ?? 0) + (d.fatGrams ?? 0) > 0
  );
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
  const summary = summarizeSeries(pointsOf(stepDays, values), goal, todayStr, GOAL_RULE.steps);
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
  const { waterCompletionDays, drinkTypesBreakdown, totalDrinkVolume } = computeHydrationAnalytics(
    days,
    dailyLogs,
    goal
  );
  const values = waterCompletionDays.map(d => d.intakeMl);
  const summary = summarizeSeries(
    pointsOf(waterCompletionDays, values),
    goal,
    todayStr,
    GOAL_RULE.water
  );
  const top = drinkTypesBreakdown.find(d => d.amountMl > 0);
  return {
    metric: 'water',
    values,
    goal,
    summary,
    hasData: summary !== null,
    elapsed,
    waterSplit: splitWaterByDay(days),
    water: {
      totalMl: totalDrinkVolume,
      topDrink: top ? { name: top.name, pct: top.pct } : null,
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
  const loggedCount = values.filter(v => v !== null).length;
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
