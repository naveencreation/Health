import { fmtInt, fmtLitres } from '@/utils/format';
import { CALORIE_ZONE_FRACTION } from './seriesSummary';
import { goalStreak, percentChange } from './metricInsights';
import { METRICS } from './metricRegistry';
import type { InsightMetric, MetricSeries } from './metricSeries.types';

/** Goal streaks shorter than this are not worth a headline. */
const MIN_STREAK_DAYS = 2;

/** Below this many kg a weekly change counts as holding steady (scale noise). */
const STEADY_WEIGHT_KG = 0.05;

export interface TrendLine {
  text: string;
  /** 'good' is the direction the user wants; everything else is neutral, never negative */
  tone: 'good' | 'neutral';
  icon?: 'trending-up' | 'trending-down' | 'flame';
}

export interface OverviewTrend {
  /** Bold line under a metric's overview card */
  trend: TrendLine | null;
  /** Muted second line */
  note?: string;
}

const NO_TREND: OverviewTrend = { trend: null };

function calorieTrend(series: MetricSeries, prev: MetricSeries | null): OverviewTrend {
  const s = series.summary;
  if (series.metric !== 'calories' || !s) return NO_TREND;
  const prevS = prev?.summary ?? null;
  const better = prevS ? s.hits > prevS.hits : s.hits * 2 >= s.elapsed;
  return {
    trend: {
      text: `${s.hits} of ${s.elapsed} days in your zone`,
      tone: better ? 'good' : 'neutral',
      icon: better ? 'trending-up' : undefined,
    },
    note: prevS
      ? `${s.hits > prevS.hits ? 'Up from' : s.hits < prevS.hits ? 'Down from' : 'Same as'} ${prevS.hits} of ${prevS.elapsed} last week`
      : `Your zone is your goal, give or take ${Math.round(CALORIE_ZONE_FRACTION * 100)}%`,
  };
}

function stepTrend(series: MetricSeries, prev: MetricSeries | null): OverviewTrend {
  const s = series.summary;
  if (series.metric !== 'steps' || !s) return NO_TREND;
  const pct = percentChange(s.avg, prev?.summary?.avg);
  const trend: TrendLine =
    pct === null
      ? { text: `${s.hits} of ${s.elapsed} days at goal`, tone: 'neutral' }
      : pct > 0
        ? { text: `Trending up ${pct}% this week`, tone: 'good', icon: 'trending-up' }
        : pct < 0
          ? {
              text: `Trending down ${Math.abs(pct)}% this week`,
              tone: 'neutral',
              icon: 'trending-down',
            }
          : { text: 'Holding steady this week', tone: 'neutral' };
  return {
    trend,
    note: `${series.movement.distanceKm.toFixed(1)} km walked · ${fmtInt(series.movement.burnedKcal)} kcal burned`,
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
        : { text: `${s.hits} of ${s.elapsed} days at goal`, tone: 'neutral' },
    note: `${fmtLitres(series.water.totalMl, 1)} L total${
      top ? ` · mostly ${top.name.toLowerCase()} (${top.pct}%)` : ''
    }`,
  };
}

function weightTrend(series: MetricSeries): OverviewTrend {
  if (series.metric !== 'weight' || !series.hasData) return NO_TREND;
  const { unit, unitFactor, netChangeKg: net, currentKg, targetKg } = series.weight;
  const toUnit = (kg: number) => (kg * unitFactor).toFixed(1);

  let trend: TrendLine;
  if (net === null) {
    trend = { text: '1 weigh-in this week', tone: 'neutral' };
  } else if (Math.abs(net) < STEADY_WEIGHT_KG) {
    trend = { text: 'Holding steady this week', tone: 'neutral' };
  } else {
    // Moving toward the target is the good direction, whichever way that points
    const wantsLoss = targetKg !== undefined && currentKg !== null ? targetKg < currentKg : null;
    const toward = wantsLoss === null ? false : wantsLoss ? net < 0 : net > 0;
    trend = {
      text: `${net < 0 ? 'Down' : 'Up'} ${toUnit(Math.abs(net))} ${unit} this week`,
      tone: toward ? 'good' : 'neutral',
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
 * The headline and note under a metric's overview card. `prev` is the same metric one period
 * earlier (calories and steps compare against it); `isCurrentPeriod` lets today's unfinished
 * goal not break a water streak.
 */
export function buildOverviewTrend(
  series: MetricSeries,
  prev: MetricSeries | null,
  isCurrentPeriod: boolean
): OverviewTrend {
  switch (series.metric) {
    case 'calories':
      return calorieTrend(series, prev);
    case 'steps':
      return stepTrend(series, prev);
    case 'water':
      return waterTrend(series, isCurrentPeriod);
    case 'weight':
      return weightTrend(series);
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
    return { text: `Same as ${comparisonLabel}`, direction: 'same', tone: 'neutral' };
  return {
    text: `${change > 0 ? 'Up' : 'Down'} ${Math.abs(change)}% vs ${comparisonLabel}`,
    direction: change > 0 ? 'up' : 'down',
    tone: change > 0 && METRICS[metric].risingIsGood ? 'good' : 'neutral',
  };
}
