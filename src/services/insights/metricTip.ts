import { weekendPattern } from './metricInsights';
import { InsightMetric } from './metricSeries.types';
import { fmtCompact, fmtLitres } from '@/utils/format';
import { meetsGoal } from './seriesSummary';

export interface MetricTipInput {
  metric: InsightMetric;
  /** Average of the logged buckets (kcal, steps, mL, or weight in the user's unit) */
  avg: number | null;
  goal: number | null;
  /** Daily values with dates, for the weekend pattern (week and month views only) */
  dayValues?: { dateStr: string; value: number }[];
  /** Weight only */
  weightUnit?: string;
  weightToGoal?: number | null;
  /** The average is only today so far, not a finished day (calories and water) */
  partialToday?: boolean;
}

/** One glass of water, mL: the size of a gap a single extra glass can close. */
export const GLASS_ML = 250;

/** One warm, honest sentence for the Nomzo tip card, or null when there is nothing to say. */
export function buildMetricTip(input: MetricTipInput): string | null {
  const { metric, avg, goal } = input;
  if (avg === null || avg <= 0) return null;

  if (metric === 'steps' && !input.partialToday) {
    const pattern = input.dayValues ? weekendPattern(input.dayValues) : null;
    if (pattern) {
      return `Your weekends drop to ~${fmtCompact(pattern.weekendAvg)}. A 20-minute walk on Sunday would lift your average.`;
    }
  }

  if (metric === 'weight') {
    const toGoal = input.weightToGoal;
    if (toGoal === null || toGoal === undefined) return null;
    if (toGoal < 0.05) return 'You are at your goal weight. Lovely work.';
    return `You are ${toGoal.toFixed(1)} ${input.weightUnit ?? 'kg'} from your goal weight. Steady wins.`;
  }

  if (!goal) return null;
  const diff = avg - goal;
  if (input.partialToday) {
    if (metric === 'calories') {
      return `You have logged ${Math.round(avg).toLocaleString()} kcal so far today. Check back tonight for the full picture.`;
    }
    if (metric === 'steps') {
      return `${Math.round(avg).toLocaleString()} steps so far today. Your goal is ${Math.round(goal).toLocaleString()}.`;
    }
    return `You have had ${fmtLitres(avg)} L so far today, with ${fmtLitres(goal)} L to aim for.`;
  }
  if (metric === 'calories') {
    if (meetsGoal(avg, goal, 'band')) {
      return `You are averaging ${Math.round(avg).toLocaleString()} kcal a day, right in your zone.`;
    }
    return `You are averaging ${Math.round(avg).toLocaleString()} kcal a day, about ${Math.round(Math.abs(diff)).toLocaleString()} ${diff > 0 ? 'above' : 'below'} your goal.`;
  }
  if (metric === 'water') {
    if (diff >= 0) {
      return `You are averaging ${fmtLitres(avg)} L a day, at or above your ${fmtLitres(goal)} L goal.`;
    }
    const gap = goal - avg;
    const gapText =
      gap <= GLASS_ML
        ? 'A glass more each day'
        : `About ${Math.ceil(gap / GLASS_ML)} glasses (${fmtLitres(gap)} L) more a day`;
    return `You are averaging ${fmtLitres(avg)} L a day. ${gapText} would reach your ${fmtLitres(goal)} L goal.`;
  }
  return diff >= 0
    ? `You are averaging ${Math.round(avg).toLocaleString()} steps a day, past your ${Math.round(goal).toLocaleString()} goal.`
    : `You are averaging ${Math.round(avg).toLocaleString()} steps a day. A short extra walk would close the gap to ${Math.round(goal).toLocaleString()}.`;
}
