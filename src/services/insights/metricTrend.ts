import { fmtInt, fmtLitres } from '@/utils/format';
import { CALORIE_ZONE_FRACTION } from './seriesSummary';
import { averageOfLogged, goalStreak, percentChange } from './metricInsights';
import { METRICS } from './metricRegistry';
import type { InsightMetric, MetricSeries } from './metricSeries.types';

/** Goal streaks shorter than this are not worth a headline. */
const MIN_STREAK_DAYS = 2;

/** Below this many kg a weekly change counts as holding steady (scale noise). */
const STEADY_WEIGHT_KG = 0.05;

export interface TrendLine {
  text: string;
  /**
   * 'good' is the direction the user wants. 'bad' is only for weight moving away from a goal
   * weight (rose, per the DESIGN delta rules); everything else is neutral, never negative.
   */
  tone: 'good' | 'bad' | 'neutral';
  icon?: 'trending-up' | 'trending-down' | 'flame';
}

export interface OverviewTrend {
  /** Bold line under a metric's overview card */
  trend: TrendLine | null;
  /** Muted second line */
  note?: string;
}

const NO_TREND: OverviewTrend = { trend: null };

const loggedDays = (n: number) => `${n} logged ${n === 1 ? 'day' : 'days'}`;

/** Only today is logged so far: say so instead of judging a half-finished day. */
const PARTIAL_TODAY: TrendLine = {
  text: 'So far today, based on 1 logged day',
  tone: 'neutral',
};

/** The one comparison line, shared with the Details screen: "Up 12% vs the same days last week". */
function changeLine(change: PeriodChange | null): TrendLine | null {
  if (!change) return null;
  return {
    text: change.text,
    tone: change.tone,
    icon:
      change.direction === 'up'
        ? 'trending-up'
        : change.direction === 'down'
          ? 'trending-down'
          : undefined,
  };
}

function calorieTrend(series: MetricSeries, change: PeriodChange | null): OverviewTrend {
  const s = series.summary;
  if (series.metric !== 'calories' || !s) return NO_TREND;
  if (s.partialToday) {
    return {
      trend: PARTIAL_TODAY,
      note: `Your zone is your goal, give or take ${Math.round(CALORIE_ZONE_FRACTION * 100)}%`,
    };
  }
  const better = s.hits * 2 >= s.logged;
  return {
    trend: {
      text: `${s.hits} of ${loggedDays(s.logged)} in your zone`,
      tone: better ? 'good' : 'neutral',
      icon: better ? 'trending-up' : undefined,
    },
    note: change
      ? change.text
      : `Your zone is your goal, give or take ${Math.round(CALORIE_ZONE_FRACTION * 100)}%`,
  };
}

function stepTrend(series: MetricSeries, change: PeriodChange | null): OverviewTrend {
  const s = series.summary;
  if (series.metric !== 'steps' || !s) return NO_TREND;
  const trend: TrendLine = s.partialToday
    ? PARTIAL_TODAY
    : (changeLine(change) ?? {
        text: `${s.hits} of ${loggedDays(s.logged)} at goal`,
        tone: 'neutral',
      });
  return {
    trend,
    note: `Estimated ${series.movement.distanceKm.toFixed(1)} km walked · ${fmtInt(series.movement.burnedKcal)} kcal burned`,
  };
}

function waterTrend(series: MetricSeries, isCurrentPeriod: boolean): OverviewTrend {
  const s = series.summary;
  if (series.metric !== 'water' || !s) return NO_TREND;
  const streak = goalStreak(
    series.values.map(v => v ?? 0),
    series.goal,
    s.elapsed - 1,
    isCurrentPeriod
  );
  const top = series.water.topDrink;
  return {
    trend:
      streak >= MIN_STREAK_DAYS
        ? { text: `${streak}-day goal streak`, tone: 'good', icon: 'flame' }
        : { text: `${s.hits} of ${loggedDays(s.logged)} at goal`, tone: 'neutral' },
    note: `${fmtLitres(series.water.totalMl, 1)} L total${
      top ? ` · mostly ${top.name.toLowerCase()} (${top.pct}%)` : ''
    }`,
  };
}

function weightTrend(series: MetricSeries, isCurrentPeriod: boolean): OverviewTrend {
  if (series.metric !== 'weight' || !series.hasData) return NO_TREND;
  const { unit, unitFactor, netChangeKg: net, currentKg, targetKg } = series.weight;
  const toUnit = (kg: number) => (kg * unitFactor).toFixed(1);
  const period = isCurrentPeriod ? 'this week' : 'in the selected week';

  let trend: TrendLine;
  if (net === null) {
    trend = { text: `1 weigh-in ${period}`, tone: 'neutral' };
  } else if (Math.abs(net) < STEADY_WEIGHT_KG) {
    trend = { text: `Holding steady ${period}`, tone: 'neutral' };
  } else {
    // Moving toward the target is the good direction, whichever way that points
    const wantsLoss = targetKg !== undefined && currentKg !== null ? targetKg < currentKg : null;
    const toward = wantsLoss === null ? null : wantsLoss ? net < 0 : net > 0;
    trend = {
      text: `${net < 0 ? 'Down' : 'Up'} ${toUnit(Math.abs(net))} ${unit} ${period}`,
      tone: toward === null ? 'neutral' : toward ? 'good' : 'bad',
      icon: net < 0 ? 'trending-down' : 'trending-up',
    };
  }

  const note =
    targetKg !== undefined && currentKg !== null
      ? Math.abs(currentKg - targetKg) < STEADY_WEIGHT_KG
        ? 'You are at your goal weight'
        : `${toUnit(Math.abs(currentKg - targetKg))} ${unit} to go`
      : undefined;
  return { trend, note };
}

/**
 * The headline and note under a metric's overview card. `change` is the period comparison
 * (calories and steps show it; build it with buildAlignedChange so card and Details agree);
 * `isCurrentPeriod` lets today's unfinished goal not break a water streak.
 */
export function buildOverviewTrend(
  series: MetricSeries,
  change: PeriodChange | null,
  isCurrentPeriod: boolean
): OverviewTrend {
  switch (series.metric) {
    case 'calories':
      return calorieTrend(series, change);
    case 'steps':
      return stepTrend(series, change);
    case 'water':
      return waterTrend(series, isCurrentPeriod);
    case 'weight':
      return weightTrend(series, isCurrentPeriod);
  }
}

export interface PeriodChange {
  text: string;
  /** Up is only "good" for metrics where more is better */
  direction: 'up' | 'down' | 'same';
  tone: 'good' | 'neutral';
}

/** "Up 12% vs last week": the average against the previous period's, or null with nothing to compare. */
export function buildPeriodChange(
  metric: InsightMetric,
  avg: number | null,
  prevAvg: number | null,
  comparisonLabel: string
): PeriodChange | null {
  const change = avg !== null ? percentChange(avg, prevAvg) : null;
  if (change === null) return null;
  if (change === 0)
    return { text: comparisonLabel.startsWith('the same ') ? `Unchanged vs ${comparisonLabel}` : `Same as ${comparisonLabel}`, direction: 'same', tone: 'neutral' };
  return {
    text: `${change > 0 ? 'Up' : 'Down'} ${Math.abs(change)}% vs ${comparisonLabel}`,
    direction: change > 0 ? 'up' : 'down',
    tone: change > 0 && METRICS[metric].risingIsGood ? 'good' : 'neutral',
  };
}

/**
 * The period comparison on a like-for-like basis: both series cover the same buckets, so a
 * partly finished week is compared with the same days of the last one. Null with nothing to compare.
 */
export function buildAlignedChange(
  metric: InsightMetric,
  current: MetricSeries,
  previous: MetricSeries,
  comparisonLabel: string
): PeriodChange | null {
  return buildPeriodChange(
    metric,
    averageOfLogged(current.values),
    averageOfLogged(previous.values),
    comparisonLabel
  );
}
