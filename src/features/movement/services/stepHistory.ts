import type { DailyLog, StepLogEntry } from '@/types';
import { synthesizeSessionsFromTotal } from '@/services/domain/stepSessions';

/**
 * The session rows to list for one day: the stored entries when there are any, otherwise the
 * day's total split into derived sessions (`synth_<date>_<n>`, which `removeStepEntry`
 * recognises, so deleting one is a real delete).
 */
export function stepRowsForDay(
  date: string,
  log: Pick<DailyLog, 'steps' | 'stepEntries'> | undefined
): StepLogEntry[] {
  if (log?.stepEntries && log.stepEntries.length > 0) return log.stepEntries;
  return log && log.steps > 0 ? synthesizeSessionsFromTotal(log.steps, date) : [];
}

/**
 * Whether the user may delete a session. Health Connect rows belong to the sync. Entries saved
 * before the `source` field existed count as manual so they stay deletable.
 */
export const isDeletableStepEntry = (entry: StepLogEntry): boolean =>
  !entry.source || entry.source === 'manual' || entry.source === 'synthetic';

export interface StepDayGroup {
  dateStr: string;
  entries: StepLogEntry[];
  totalSteps: number;
  totalTime: number;
  totalCalories: number;
  totalDistance: number;
}

/** Every day with steps (plus `alwaysInclude`), newest first, with session totals. Empty days are left out. */
export function stepHistoryDays(
  logs: Record<string, DailyLog | undefined>,
  alwaysInclude?: string
): StepDayGroup[] {
  const dates = new Set<string>();
  if (alwaysInclude) dates.add(alwaysInclude);
  for (const date of Object.keys(logs)) {
    const log = logs[date];
    if (log && (log.steps > 0 || (log.stepEntries && log.stepEntries.length > 0))) dates.add(date);
  }

  return [...dates]
    .sort((a, b) => b.localeCompare(a))
    .map(dateStr => {
      const entries = stepRowsForDay(dateStr, logs[dateStr]);
      return {
        dateStr,
        entries,
        totalSteps: entries.reduce((sum, e) => sum + (e.steps || 0), 0),
        totalTime: entries.reduce((sum, e) => sum + (e.durationMinutes || 0), 0),
        totalCalories: entries.reduce((sum, e) => sum + (e.caloriesBurned || 0), 0),
        totalDistance: entries.reduce((sum, e) => sum + (e.distanceKm || 0), 0),
      };
    })
    .filter(day => day.entries.length > 0);
}

/**
 * Steps in the day's total that no listed session accounts for (a Health Connect total that is
 * larger than its sessions, for example). Zero when there are no sessions or they add up.
 */
export function unitemisedSteps(log: Pick<DailyLog, 'steps' | 'stepEntries'> | undefined): number {
  const entries = log?.stepEntries;
  if (!log || !entries || entries.length === 0) return 0;
  const listed = entries.reduce((sum, e) => sum + (e.steps || 0), 0);
  return Math.max(0, (log.steps || 0) - listed);
}
