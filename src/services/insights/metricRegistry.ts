import { Colors } from '@/theme/colors';
import { fmtCompact, fmtInt, fmtLitres } from '@/utils/format';
import type { InsightMetric, MetricSeries } from './metricSeries.types';
import type { GoalRule, SeriesSummary } from './seriesSummary';
import { WEEKLY_WEIGH_INS_TARGET } from './weekBalance';

/**
 * How each goal metric counts a day as met: calories sit in a band around the goal, steps and
 * water only need to reach it. Weight has no daily goal.
 */
export const GOAL_RULE = { calories: 'band', steps: 'floor', water: 'floor' } as const;

/** Static facts about one Insights metric: the single place its name, colour and copy live. */
export interface MetricInfo {
  id: InsightMetric;
  /** Card and screen title */
  title: string;
  /** Plural noun used in sentences: "Showing daily calories" */
  noun: string;
  /** Theme colour of its chart */
  color: string;
  /** Overview card when the week has nothing logged */
  empty: { message: string; hint: string };
  /** Chart label for a bucket with nothing logged */
  noValueLabel: string;
  /** How a bucket meets the goal; null for weight, which has none */
  goalRule: GoalRule | null;
  /** Whether a rising average is the good direction (calories and weight have none) */
  risingIsGood: boolean;
  /** One bucket's value as text, e.g. "1,850 kcal"; `weightUnit` is only used by weight */
  formatValue: (value: number, weightUnit?: string) => string;
}

export const METRICS: Readonly<Record<InsightMetric, MetricInfo>> = {
  calories: {
    id: 'calories',
    title: 'Calories',
    noun: 'calories',
    color: Colors.primary,
    empty: {
      message: 'No meals logged this week',
      hint: 'Log food from Today to see your calorie trend.',
    },
    noValueLabel: 'No meals',
    goalRule: GOAL_RULE.calories,
    risingIsGood: false,
    formatValue: v => `${fmtInt(v)} kcal`,
  },
  steps: {
    id: 'steps',
    title: 'Steps',
    noun: 'steps',
    color: Colors.steps,
    empty: {
      message: 'No steps this week',
      hint: 'Add steps from Today, or sync them from Health Connect.',
    },
    noValueLabel: 'No steps',
    goalRule: GOAL_RULE.steps,
    risingIsGood: true,
    formatValue: v => `${fmtInt(v)} steps`,
  },
  water: {
    id: 'water',
    title: 'Water',
    noun: 'water',
    color: Colors.water,
    empty: {
      message: 'No drinks logged this week',
      hint: 'Log water from Today to see your hydration trend.',
    },
    noValueLabel: 'No drinks',
    goalRule: GOAL_RULE.water,
    risingIsGood: true,
    formatValue: v => `${fmtLitres(v, 2)} L`,
  },
  weight: {
    id: 'weight',
    title: 'Weight',
    noun: 'weigh-ins',
    color: Colors.weight,
    empty: {
      message: 'No weigh-ins this week',
      hint: 'Log your weight from Today to see your trend.',
    },
    noValueLabel: 'No weigh-in',
    goalRule: null,
    risingIsGood: false,
    formatValue: (v, unit = 'kg') => `${v.toFixed(1)} ${unit}`,
  },
};

/** Display order of the metrics on Insights. */
export const INSIGHT_METRICS: readonly InsightMetric[] = ['calories', 'steps', 'water', 'weight'];

/** A bucket's value as chart text: "1,850 kcal", or the metric's "No meals" when nothing is logged. */
export function formatBucketValue(
  metric: InsightMetric,
  value: number | null,
  weightUnit?: string
): string {
  const info = METRICS[metric];
  return value === null || value <= 0 ? info.noValueLabel : info.formatValue(value, weightUnit);
}

/** One of the three stat tiles above a metric's chart. */
export interface DetailTile {
  label: string;
  value: string;
  unit?: string;
  /** Colours the value: 'good' is the direction the user wants, 'bad' the opposite (weight only) */
  tone?: 'good' | 'bad';
}

/** A chart bucket is a day, or a calendar month in the yearly view. */
export type BucketName = 'day' | 'month';

export interface DetailContext {
  /** Average of the logged buckets, null when nothing is logged */
  avg: number | null;
  bucket: BucketName;
  /** The logged (positive) bucket values, oldest first */
  logged: number[];
  /** Selected timeframe; the weigh-in tile reads against a weekly target only in the week view */
  timeframe?: 'weekly' | 'monthly' | 'yearly';
}

/** Logged-bucket denominator: "/4 logged". Hidden when nothing is logged (no "/0"). */
const outOfLogged = (s: SeriesSummary | null) => (s ? `/${s.logged} logged` : undefined);

const goalTiles = (
  series: { summary: SeriesSummary | null },
  bucket: BucketName,
  best: string,
  bestUnit?: string
): DetailTile[] => {
  const s = series.summary;
  return [
    { label: `Best ${bucket}`, value: s ? best : '–', unit: s ? bestUnit : undefined },
    { label: `Goal ${bucket}s`, value: s ? String(s.hits) : '–', unit: outOfLogged(s) },
  ];
};

/** The three tiles above a metric's chart in its detail screen. Every numeric tile carries a unit. */
export function buildDetailTiles(series: MetricSeries, ctx: DetailContext): DetailTile[] {
  const { avg, bucket, logged } = ctx;
  const s = series.summary;
  const avgLabel = s?.partialToday ? 'So far today' : 'Average';
  switch (series.metric) {
    case 'calories':
      return [
        {
          label: avgLabel,
          value: avg === null ? '–' : fmtInt(avg),
          unit: avg === null ? undefined : 'kcal',
        },
        { label: 'Highest', value: s ? fmtInt(s.max) : '–', unit: s ? 'kcal' : undefined },
        { label: 'In zone', value: s ? String(s.hits) : '–', unit: outOfLogged(s) },
      ];
    case 'steps':
      return [
        {
          label: avgLabel,
          value: avg === null ? '–' : fmtInt(avg),
          unit: avg === null ? undefined : 'steps',
        },
        ...goalTiles(series, bucket, s ? fmtInt(s.max) : '–', 'steps'),
      ];
    case 'water':
      return [
        {
          label: avgLabel,
          value: avg === null ? '–' : fmtLitres(avg, 1),
          unit: avg === null ? undefined : 'L',
        },
        ...goalTiles(series, bucket, s ? fmtLitres(s.max, 1) : '–', 'L'),
      ];
    case 'weight': {
      const { netChangeKg, unitFactor, unit, loggedCount, targetKg, currentKg } = series.weight;
      const latest = logged.length ? logged[logged.length - 1] : null;
      let tone: DetailTile['tone'];
      if (
        netChangeKg !== null &&
        Math.abs(netChangeKg) >= 0.05 &&
        targetKg !== undefined &&
        currentKg !== null
      ) {
        const wantsLoss = targetKg < currentKg;
        tone = (wantsLoss ? netChangeKg < 0 : netChangeKg > 0) ? 'good' : 'bad';
      }
      return [
        {
          label: 'Latest',
          value: latest === null ? '–' : latest.toFixed(1),
          unit: latest === null ? undefined : unit,
        },
        {
          label: 'Change',
          value:
            netChangeKg === null
              ? '–'
              : `${netChangeKg > 0 ? '+' : netChangeKg < 0 ? '−' : ''}${Math.abs(netChangeKg * unitFactor).toFixed(1)}`,
          unit: netChangeKg === null ? undefined : unit,
          tone,
        },
        {
          label: 'Weigh-ins',
          value: String(loggedCount),
          unit: ctx.timeframe === 'weekly' ? `of ${WEEKLY_WEIGH_INS_TARGET} a week` : 'logged',
        },
      ];
    }
  }
}

/** Step totals read in whole thousands from here ('20k'); below it they stay whole numbers. */
const STEP_TOTAL_COMPACT_FROM = 10000;

/** Footer line under a metric's chart; `scope` is "so far this week" or "in <range>". */
export function buildTotalLine(series: MetricSeries, scope: string, ctx: DetailContext): string {
  switch (series.metric) {
    case 'calories':
      return `Logged on ${ctx.logged.length} of ${series.elapsed} ${ctx.bucket}s ${scope.replace('so far ', '')}`;
    case 'steps':
      return `${fmtCompact(series.movement.totalSteps, STEP_TOTAL_COMPACT_FROM)} steps ${scope}`;
    case 'water':
      return `${fmtLitres(series.water.totalMl, 1)} L total ${scope}`;
    case 'weight':
      return `${series.weight.loggedCount} weigh-ins ${scope}`;
  }
}
