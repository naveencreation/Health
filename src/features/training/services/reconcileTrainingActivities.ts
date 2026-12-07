import type { DailyLog } from '@/types';
import type { WorkoutSession } from '../types/training.types';

/** Identify only differences, so reconciliation is idempotent after cloud or log hydration. */
export function reconcileTrainingActivities(
  sessions: WorkoutSession[],
  logs: Record<string, DailyLog>,
  addBack: boolean
) {
  const removes: { sessionId: string; date: string }[] = [];
  const upserts: {
    sessionId: string;
    date: string;
    name: string;
    durationMinutes: number;
    caloriesBurned: number;
    loggedAt: string;
  }[] = [];
  const byId = new Map(sessions.map(session => [session.id, session]));
  for (const [date, log] of Object.entries(logs)) {
    for (const activity of log.activities ?? []) {
      if (!activity.id.startsWith('training_')) continue;
      const sessionId = activity.id.slice('training_'.length);
      const session = byId.get(sessionId);
      if (session && (session.deleted || session.date !== date)) removes.push({ sessionId, date });
    }
  }
  for (const session of sessions) {
    if (session.deleted) continue;
    const durationMinutes = Math.max(1, Math.round(session.durationSec / 60));
    const caloriesBurned = addBack ? Math.max(0, Math.round(session.countedKcal)) : 0;
    const activity = logs[session.date]?.activities?.find(a => a.id === `training_${session.id}`);
    if (
      !activity ||
      activity.name !== session.name ||
      activity.durationMinutes !== durationMinutes ||
      activity.caloriesBurned !== caloriesBurned ||
      activity.loggedAt !== session.startedAt
    ) {
      upserts.push({
        sessionId: session.id,
        date: session.date,
        name: session.name,
        durationMinutes,
        caloriesBurned,
        loggedAt: session.startedAt,
      });
    }
  }
  return { removes, upserts };
}
