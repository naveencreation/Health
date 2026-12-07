import type { DailyLog } from '@/types';

interface ActivityUpsert {
  sessionId: string;
  date: string;
  name: string;
  durationMinutes: number;
  caloriesBurned: number;
  loggedAt: string;
}

/**
 * Decision D-A4: the "add workout burn to Today" setting applies from today onward. Past days
 * keep the calories they already counted, so a reconcile pass must not rewrite their burn.
 * Past sessions that have no activity yet (e.g. a date moved by the cloud) still use the current
 * setting. Pure.
 */
export function applyAddBackCutoff<T extends ActivityUpsert>(
  upserts: T[],
  logs: Record<string, DailyLog>,
  today: string
): T[] {
  const result: T[] = [];
  for (const item of upserts) {
    if (item.date >= today) {
      result.push(item);
      continue;
    }
    const existing = logs[item.date]?.activities?.find(a => a.id === `training_${item.sessionId}`);
    if (!existing) {
      result.push(item);
      continue;
    }
    const sameShape =
      existing.name === item.name &&
      existing.durationMinutes === item.durationMinutes &&
      existing.loggedAt === item.loggedAt;
    if (sameShape) continue; // only the burn differs: keep what the day already counted
    result.push({ ...item, caloriesBurned: existing.caloriesBurned });
  }
  return result;
}
