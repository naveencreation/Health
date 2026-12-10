import type { DailyLog, UserGoals } from '@/types';
import type { SeriesSummary } from './seriesSummary';
import type { LastWeighIn } from './lastWeighIn';

export type InsightMetric = 'calories' | 'steps' | 'water' | 'weight';

export interface MetricSeriesContext {
  dailyLogs: Record<string, DailyLog>;
  userGoals: UserGoals;
  todayStr: string;
}

interface SeriesBase {
  /** Per bucket: kcal, steps, mL or weight in the user's unit. 0 (or null for weight) = empty. */
  values: (number | null)[];
  hasData: boolean;
  /** Buckets that have started (up to today) */
  elapsed: number;
}

/** Calories, steps and water share a daily goal and a goal summary. */
interface GoalSeriesBase extends SeriesBase {
  goal: number;
  /** Null when nothing is logged */
  summary: SeriesSummary | null;
}

export interface CalorieSeries extends GoalSeriesBase {
  metric: 'calories';
  protein: { avg: number; target: number };
  /** Per bucket macro energy in kcal (as computeMacroRatioDays); null = no macros logged */
  macroKcal: ({ protein: number; carbs: number; fat: number } | null)[];
  /** Average grams per logged day and the targets, for the macro split */
  macroAvg: {
    protein: number;
    carbs: number;
    fat: number;
    targets: { protein: number; carbs: number; fat: number };
  };
}

export interface StepSeries extends GoalSeriesBase {
  metric: 'steps';
  movement: { totalSteps: number; distanceKm: number; burnedKcal: number };
}

export interface WaterSeries extends GoalSeriesBase {
  metric: 'water';
  /** Per daily bucket: plain water vs other drinks (mL); null when the log has no drink entries */
  waterSplit: ({ waterMl: number; otherMl: number } | null)[];
  water: { totalMl: number; topDrink: { name: string; pct: number } | null };
}

export interface WeightSeries extends SeriesBase {
  metric: 'weight';
  /** Weight has no daily goal: the target is a line on the chart */
  goal: null;
  summary: null;
  weight: {
    unit: 'kg' | 'lbs';
    unitFactor: number;
    currentKg: number | null;
    netChangeKg: number | null;
    targetKg?: number;
    loggedCount: number;
    /** Latest weigh-in on or before today, even from an earlier period (null when none ever) */
    lastWeighIn: LastWeighIn | null;
  };
}

export type MetricSeries = CalorieSeries | StepSeries | WaterSeries | WeightSeries;
