import type { WorkoutSession } from '../types/training.types';
import { buildExerciseTrendPoints } from './trainingAnalytics';

export interface StrengthHighlight {
  exerciseId: string;
  name: string;
  /** Latest best estimated 1RM, kg. */
  e1rmKg: number;
  /** Gain over the best e1RM before the latest session, kg. */
  deltaKg: number;
  /** Local day of the latest session. */
  date: string;
}

/**
 * The exercise whose estimated 1RM rose the most in its latest session compared with everything
 * before it (last 12 months). Null until some exercise has a session that beat an earlier one.
 */
export function computeStrengthHighlight(
  sessions: WorkoutSession[],
  now: Date = new Date()
): StrengthHighlight | null {
  const active = sessions.filter(s => !s.deleted);
  const names = new Map<string, string>();
  for (const session of active) {
    for (const ex of session.exercises) names.set(ex.exerciseId, ex.name);
  }

  let best: StrengthHighlight | null = null;
  for (const [exerciseId, name] of names) {
    const points = buildExerciseTrendPoints(exerciseId, active, 12, now).filter(
      p => p.bestE1rmKg > 0
    );
    if (points.length < 2) continue;
    const latest = points[points.length - 1];
    const priorBest = Math.max(...points.slice(0, -1).map(p => p.bestE1rmKg));
    const deltaKg = Math.round((latest.bestE1rmKg - priorBest) * 10) / 10;
    if (deltaKg <= 0) continue;
    if (!best || deltaKg > best.deltaKg) {
      best = { exerciseId, name, e1rmKg: latest.bestE1rmKg, deltaKg, date: latest.date };
    }
  }
  return best;
}
