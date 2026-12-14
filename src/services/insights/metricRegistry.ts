import { Colors } from '@/theme/colors';
import { fmtInt, fmtLitres } from '@/utils/format';
import type { InsightMetric } from './metricSeries.types';
import type { GoalRule } from './seriesSummary';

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
    color: Colors.calories,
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
    noValueLabel: 'No steps logged',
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
    noValueLabel: 'No drinks logged',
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
