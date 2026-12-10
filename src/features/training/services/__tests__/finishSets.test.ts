import { isFilledUntickedSet, markFilledSetsDonePatches } from '../finishSets';
import type { SessionExercise, WorkoutSet } from '../../types/training.types';

const set = (p: Partial<WorkoutSet>): WorkoutSet => ({ id: 's', kind: 'N', done: false, ...p });

describe('filled but unticked sets', () => {
  it('counts typed weight, reps or distance, not empties, ticked sets or timed defaults', () => {
    expect(isFilledUntickedSet(set({ weightKg: 60, reps: 5, edited: true }))).toBe(true);
    expect(isFilledUntickedSet(set({ reps: 12, edited: true }))).toBe(true);
    expect(isFilledUntickedSet(set({ distanceKm: 3, edited: true }))).toBe(true);
    expect(isFilledUntickedSet(set({}))).toBe(false);
    expect(isFilledUntickedSet(set({ durationSec: 600 }))).toBe(false);
    expect(isFilledUntickedSet(set({ reps: 5, done: true, edited: true }))).toBe(false);
  });

  it('ignores defaults the user never touched', () => {
    // cardio default 1 km, a set carried over from the previous one, a routine target weight
    expect(isFilledUntickedSet(set({ distanceKm: 1, durationSec: 600 }))).toBe(false);
    expect(isFilledUntickedSet(set({ weightKg: 60, reps: 8 }))).toBe(false);
    expect(isFilledUntickedSet(set({ weightKg: 60, edited: false }))).toBe(false);
  });

  it('builds a tick patch only for filled sets and borrows blanks from last time', () => {
    const ex = {
      uid: 'u1',
      sets: [
        set({ id: 'a', weightKg: 50, prevReps: 8, edited: true }),
        set({ id: 'b' }),
        set({ id: 'd', weightKg: 40, reps: 5 }),
        set({ id: 'c', done: true, reps: 3 }),
      ],
    } as unknown as SessionExercise;
    const out = markFilledSetsDonePatches([ex], '2026-12-10T10:00:00.000Z');
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      exUid: 'u1',
      setId: 'a',
      patch: { done: true, weightKg: 50, reps: 8, completedAt: '2026-12-10T10:00:00.000Z' },
    });
  });
});
