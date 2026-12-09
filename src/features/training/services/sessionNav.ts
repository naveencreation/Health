import { SessionExercise } from '../types/training.types';

/** Delay before the pager moves on after the last set of an exercise is ticked. */
export const AUTO_ADVANCE_MS = 900;

const hasWork = (ex: SessionExercise) => ex.sets.some(s => !s.done);

/** Index of the next exercise (after `from`, wrapping round) that still has an undone set, or -1. */
export function nextExerciseWithWork(exercises: SessionExercise[], from: number): number {
  for (let k = 1; k <= exercises.length; k++) {
    const i = (from + k) % exercises.length;
    if (i !== from && hasWork(exercises[i])) return i;
  }
  return -1;
}

export type PrimaryAction = 'set' | 'next' | 'finish';

/**
 * What the big button does: tick the next undone set of this exercise, jump to the next exercise
 * with work left, or finish when every exercise is done.
 */
export function primaryAction(exercises: SessionExercise[], active: number): PrimaryAction {
  const ex = exercises[active];
  if (ex && hasWork(ex)) return 'set';
  if (nextExerciseWithWork(exercises, active) >= 0) return 'next';
  return exercises.length > 0 && active < exercises.length - 1 ? 'next' : 'finish';
}
