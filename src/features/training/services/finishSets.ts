import type { SessionExercise, WorkoutSet } from '../types/training.types';

/**
 * A set the user actually edited (typed, stepped or copied numbers into) but never ticked. Defaults
 * (cardio's 1 km, the previous set's carried-over values, routine targets) do not count. Warm-ups count too. Timed defaults (a run
 * pre-set to 10:00) are not "typed", so only weight, reps or distance make a set filled.
 */
export function isFilledUntickedSet(set: WorkoutSet): boolean {
  if (set.done || !set.edited) return false;
  return (
    (Number(set.weightKg) || 0) > 0 ||
    (Number(set.reps) || 0) > 0 ||
    (Number(set.distanceKm) || 0) > 0
  );
}

export interface FilledSetFix {
  exUid: string;
  setId: string;
  patch: Pick<WorkoutSet, 'done' | 'completedAt'> &
    Partial<Pick<WorkoutSet, 'weightKg' | 'reps' | 'durationSec'>>;
}

/** The patches that tick every filled-but-unticked set, borrowing last time's blanks like a tick does. */
export function markFilledSetsDonePatches(
  exercises: SessionExercise[],
  nowIso: string
): FilledSetFix[] {
  const out: FilledSetFix[] = [];
  for (const ex of exercises) {
    for (const s of ex.sets) {
      if (!isFilledUntickedSet(s)) continue;
      out.push({
        exUid: ex.uid,
        setId: s.id,
        patch: {
          done: true,
          completedAt: nowIso,
          weightKg: s.weightKg ?? s.prevWeightKg ?? undefined,
          reps: s.reps ?? s.prevReps ?? undefined,
          durationSec: s.durationSec ?? s.prevDurationSec ?? undefined,
        },
      });
    }
  }
  return out;
}
