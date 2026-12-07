import { calculateE1rm, calculateSetVolumeKg } from '@/services/domain/trainingMath';
import { WorkoutSession } from '../types/training.types';

export interface WeeklyWorkoutBucket {
  label: string;
  weekStartDate: string;
  workouts: number;
  volumeKg: number;
}

export interface ExerciseTrendPoint {
  date: string;
  label: string;
  bestE1rmKg: number;
  bestWeightKg: number;
  volumeKg: number;
}

function getMondayStartMs(date: Date): number {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dow = (d.getDay() + 6) % 7; // Mon = 0 .. Sun = 6
  d.setDate(d.getDate() - dow);
  return d.getTime();
}

/** Local calendar math: adding 7*86400000 ms drifts an hour across a DST change. */
function addDaysMs(ms: number, days: number): number {
  const d = new Date(ms);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

function toIsoDate(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function buildWeeklyWorkoutBuckets(
  history: WorkoutSession[],
  weeksCount: number = 6,
  now: Date = new Date()
): WeeklyWorkoutBucket[] {
  const currentMonMs = getMondayStartMs(now);
  const buckets: WeeklyWorkoutBucket[] = [];

  for (let i = weeksCount - 1; i >= 0; i--) {
    const startMs = addDaysMs(currentMonMs, -i * 7);
    const endMs = addDaysMs(startMs, 7);
    let workouts = 0;
    let volumeKg = 0;

    for (const s of history) {
      if (s.deleted) continue;
      const t = Date.parse(s.startedAt);
      if (t >= startMs && t < endMs) {
        workouts++;
        volumeKg += Number(s.totalVolumeKg) || 0;
      }
    }

    buckets.push({
      label: i === 0 ? 'Now' : `W-${i}`,
      weekStartDate: toIsoDate(startMs),
      workouts,
      volumeKg: Math.round(volumeKg),
    });
  }

  return buckets;
}

export function buildExerciseTrendPoints(
  exerciseId: string,
  history: WorkoutSession[],
  monthsBack: number = 6,
  now: Date = new Date(),
  fallbackBodyWeightKg: number = 70,
  bwFactor: number = 0.65
): ExerciseTrendPoint[] {
  const cutoff = new Date(now);
  cutoff.setMonth(cutoff.getMonth() - Math.max(1, monthsBack));
  const cutoffMs = cutoff.getTime();

  return history
    .filter(s => !s.deleted && (Date.parse(s.startedAt) || 0) >= cutoffMs)
    .sort((a, b) => (Date.parse(a.startedAt) || 0) - (Date.parse(b.startedAt) || 0))
    .map(s => {
      const ex = s.exercises.find(e => e.exerciseId === exerciseId);
      if (!ex) return null;
      const working = ex.sets.filter(st => st.done && st.kind !== 'W');
      if (working.length === 0) return null;

      const sessionBw =
        s.bodyWeightKg != null && s.bodyWeightKg > 0 ? s.bodyWeightKg : fallbackBodyWeightKg;
      let bestE1rmKg = 0;
      let bestWeightKg = 0;
      let volumeKg = 0;
      for (const st of working) {
        const w = Number(st.weightKg) || 0;
        const r = Number(st.reps) || 0;
        if (w > bestWeightKg) bestWeightKg = w;
        const e1 = calculateE1rm(w, r, st.rpe);
        if (e1 > bestE1rmKg) bestE1rmKg = e1;
        volumeKg += calculateSetVolumeKg(st, ex.exerciseType, sessionBw, bwFactor);
      }
      return {
        date: s.date,
        label: s.date.slice(5),
        bestE1rmKg: Math.round(bestE1rmKg * 10) / 10,
        bestWeightKg,
        volumeKg: Math.round(volumeKg),
      };
    })
    .filter((pt): pt is ExerciseTrendPoint => pt !== null);
}

/** Counts consecutive weeks (ending with current or immediately previous week) meeting `weeklyGoal`. */
export function computeWeeklyTrainingStreak(
  history: WorkoutSession[],
  weeklyGoal: number = 3,
  now: Date = new Date()
): number {
  const goal = Math.max(1, weeklyGoal);
  const buckets = buildWeeklyWorkoutBuckets(history, 52, now);
  let idx = buckets.length - 1;
  // Current in-progress week doesn't break streak if goal isn't met yet
  if (idx >= 0 && buckets[idx].workouts < goal) idx--;
  let streak = 0;
  while (idx >= 0 && buckets[idx].workouts >= goal) {
    streak++;
    idx--;
  }
  return streak;
}
