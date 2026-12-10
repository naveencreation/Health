/** A calorie day is "in zone" when within this fraction of the goal (a 300 kcal day is not on target). */
export const CALORIE_ZONE_FRACTION = 0.1;

export type GoalRule = 'band' | 'floor';

/** Whether one bucket's value counts as meeting the goal under the metric's rule. */
export function meetsGoal(value: number, goal: number, rule: GoalRule): boolean {
  return rule === 'band' ? Math.abs(value - goal) <= goal * CALORIE_ZONE_FRACTION : value >= goal;
}

export interface SeriesPoint {
  dateStr: string;
  value: number;
}

export interface SeriesSummary {
  /** Average of the counted (logged) buckets */
  avg: number;
  diff: number; // avg - goal
  /** Counted buckets that met the goal */
  hits: number;
  /** Buckets that have started (future ones can't meet a goal) */
  elapsed: number;
  /** Buckets that avg/hits/max/min are based on: logged ones, without today while it is in progress */
  logged: number;
  /** Buckets that have finished (today excluded); equals elapsed unless excludeToday is set */
  completeBuckets: number;
  /** True when today is the only logged bucket, so avg is "so far today" */
  partialToday: boolean;
  max: number;
  min: number;
}

export interface SummarizeOptions {
  /**
   * Daily buckets only: while today is unfinished, leave it out of avg/hits/min/max unless it is
   * the only logged day (then `partialToday` is set).
   */
  excludeToday?: boolean;
}

/**
 * Period summary for a per-bucket series. Empty buckets (value 0) don't count toward avg/min/max.
 * 'band': within CALORIE_ZONE_FRACTION of the goal counts (calories).
 * 'floor': at or over the goal counts (steps, water).
 */
export function summarizeSeries(
  points: SeriesPoint[],
  goal: number,
  todayStr: string,
  mode: GoalRule,
  opts: SummarizeOptions = {}
): SeriesSummary | null {
  const loggedAll = points.filter(p => p.value > 0);
  if (loggedAll.length === 0) return null;
  let counted = loggedAll;
  let partialToday = false;
  if (opts.excludeToday) {
    const finished = loggedAll.filter(p => p.dateStr !== todayStr);
    if (finished.length > 0) counted = finished;
    else partialToday = true;
  }
  const values = counted.map(p => p.value);
  const avg = Math.round(values.reduce((s, v) => s + v, 0) / values.length);
  const elapsed = points.filter(p => p.dateStr <= todayStr).length;
  return {
    avg,
    diff: avg - goal,
    hits: values.filter(v => meetsGoal(v, goal, mode)).length,
    elapsed,
    logged: values.length,
    completeBuckets: opts.excludeToday ? points.filter(p => p.dateStr < todayStr).length : elapsed,
    partialToday,
    max: Math.max(...values),
    min: Math.min(...values),
  };
}
