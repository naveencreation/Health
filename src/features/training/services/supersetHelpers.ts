import { SessionExercise, WorkoutSession, WorkoutSet } from '../types/training.types';

/**
 * Assigns superset badges like `'A1'`, `'A2'`, `'B1'` only when at least 2 exercises
 * share the same `supersetGroup` identifier.
 */
export function getSupersetBadges(exercises: SessionExercise[]): Record<string, string> {
  const counts = new Map<string, number>();
  for (const ex of exercises) {
    if (ex.supersetGroup) {
      counts.set(ex.supersetGroup, (counts.get(ex.supersetGroup) ?? 0) + 1);
    }
  }

  const runningIndex = new Map<string, number>();
  const out: Record<string, string> = {};
  for (const ex of exercises) {
    const grp = ex.supersetGroup;
    if (!grp || (counts.get(grp) ?? 0) < 2) continue;
    const nextNum = (runningIndex.get(grp) ?? 0) + 1;
    runningIndex.set(grp, nextNum);
    out[ex.uid] = `${grp}${nextNum}`;
  }
  return out;
}

/**
 * Returns true if auto-rest should trigger after completing a working set on `exerciseUid`.
 * In a superset (2+ exercises sharing `supersetGroup`), only the final member triggers auto-rest.
 */
export function shouldTriggerAutoRest(
  exercises: SessionExercise[],
  exerciseUid: string,
  setKind: WorkoutSet['kind']
): boolean {
  if (setKind === 'W') return false;
  const target = exercises.find(e => e.uid === exerciseUid);
  if (!target || !target.supersetGroup) return true;

  const groupMembers = exercises.filter(e => e.supersetGroup === target.supersetGroup);
  if (groupMembers.length < 2) return true;
  return groupMembers[groupMembers.length - 1].uid === exerciseUid;
}

/**
 * Allocates the next unused superset group letter (`'A'`..`'Z'`).
 */
export function nextSupersetGroupLetter(exercises: SessionExercise[]): string {
  const used = new Set(exercises.map(e => e.supersetGroup).filter(Boolean) as string[]);
  for (let code = 65; code <= 90; code++) {
    const ch = String.fromCharCode(code);
    if (!used.has(ch)) return ch;
  }
  return `S${used.size + 1}`;
}

export interface PreviousSetValues {
  weightKg?: number | null;
  reps?: number | null;
  durationSec?: number | null;
}

/**
 * Finds the most recent completed session containing `exerciseId` and returns
 * per-set index previous values (`weightKg`, `reps`, `durationSec`).
 */
export function getPreviousPerformanceForExercise(
  exerciseId: string,
  sessions: WorkoutSession[]
): PreviousSetValues[] {
  const sorted = [...sessions].sort(
    (a, b) => (Date.parse(b.startedAt) || 0) - (Date.parse(a.startedAt) || 0)
  );
  for (const session of sorted) {
    const found = session.exercises.find(e => e.exerciseId === exerciseId);
    if (!found) continue;
    const doneSets = found.sets.filter(s => s.done && s.kind !== 'W');
    if (doneSets.length === 0) continue;
    return doneSets.map(s => ({
      weightKg: s.weightKg ?? null,
      reps: s.reps ?? null,
      durationSec: s.durationSec ?? null,
    }));
  }
  return [];
}

/**
 * Computes prior total working-set volume for the most recent session matching `routineId`,
 * or null if there is no previous matching session.
 */
export function getLastRoutineVolumeKg(
  routineId: string | null | undefined,
  sessions: WorkoutSession[]
): number | null {
  if (!routineId) return null;
  const sorted = [...sessions]
    .filter(s => s.routineId === routineId && s.totalVolumeKg > 0)
    .sort((a, b) => (Date.parse(b.startedAt) || 0) - (Date.parse(a.startedAt) || 0));
  return sorted.length > 0 ? sorted[0].totalVolumeKg : null;
}
