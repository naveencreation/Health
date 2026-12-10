import type { DailyLog } from '@/types';
import { weighInsNewestFirst } from '@/services/domain/weight';

export interface LastWeighIn {
  weightKg: number;
  /** Local YYYY-MM-DD of the day it was logged */
  dateStr: string;
}

/**
 * The most recent weigh-in on or before `todayStr` (any cut-off date, e.g. a viewed period's end). Delegates to the shared
 * `services/domain/weight` ordering so Insights and the Weight tracker agree.
 */
export function findLastWeighIn(
  dailyLogs: Record<string, DailyLog>,
  todayStr: string
): LastWeighIn | null {
  const hit = weighInsNewestFirst(dailyLogs, todayStr)[0];
  return hit ? { weightKg: hit.kg, dateStr: hit.date } : null;
}
