import type { DailyLog } from '@/types';
import { cleanDailyLog, isMockDailyLog } from './schemas';

/**
 * Cloud dailyLogs docs as in-app logs. Docs dated after `today` (legacy or rogue) are dropped;
 * `mockDates` lists docs that still hold legacy sample data and should be re-saved cleaned.
 */
export function cloudLogsFromDocs(
  docs: ReadonlyArray<{ id: string; data(): unknown }>,
  today: string
): { logs: Record<string, DailyLog>; mockDates: string[] } {
  const logs: Record<string, DailyLog> = {};
  const mockDates: string[] = [];
  for (const d of docs) {
    if (d.id > today) continue;
    const raw = d.data() as DailyLog;
    logs[d.id] = cleanDailyLog(raw);
    if (isMockDailyLog(raw)) mockDates.push(d.id);
  }
  return { logs, mockDates };
}

/**
 * Merges cloud logs into local logs at hydration (the rules below are today's, see TD-C1).
 * Dates in `pending` have local edits the cloud never received, so the local log wins entirely
 * (the sync effect re-uploads it).
 */
export function mergeCloudLogs(
  local: Record<string, DailyLog>,
  cloud: Record<string, DailyLog>,
  pending: ReadonlySet<string>
): Record<string, DailyLog> {
  const merged: Record<string, DailyLog> = { ...local };

  for (const [dateKey, cloudLog] of Object.entries(cloud)) {
    const localLog = local[dateKey];
    if (!localLog) {
      merged[dateKey] = cloudLog;
    } else if (!pending.has(dateKey)) {
      const localEntries = localLog.waterEntries || [];
      const cloudEntries = cloudLog.waterEntries || [];

      merged[dateKey] = {
        ...cloudLog,
        meals: cloudLog.meals && cloudLog.meals.length > 0 ? cloudLog.meals : localLog.meals || [],
        waterMl: Math.max(cloudLog.waterMl || 0, localLog.waterMl || 0),
        waterEntries: cloudEntries.length >= localEntries.length ? cloudEntries : localEntries,
        steps: Math.max(cloudLog.steps || 0, localLog.steps || 0),
        activities:
          cloudLog.activities && cloudLog.activities.length > 0
            ? cloudLog.activities
            : localLog.activities || [],
      };
    }
  }
  return merged;
}
