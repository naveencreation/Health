import { isFilledUntickedSet, markFilledSetsDonePatches } from '../finishSets';
import type { SessionExercise, WorkoutSet } from '../../types/training.types';

const set = (p: Partial<WorkoutSet>): WorkoutSet => ({ id: 's', kind: 'N', done: false, ...p });

describe('filled but unticked sets', () => {
  it('counts typed weight, reps or distance, not empties, ticked sets or timed defaults', () => {
    expect(isFilledUntickedSet(set({ weightKg: 60, reps: 5 }))).toBe(true);
    expect(isFilledUntickedSet(set({ reps: 12 }))).toBe(true);
    expect(isFilledUntickedSet(set({ distanceKm: 3 }))).toBe(true);
    expect(isFilledUntickedSet(set({}))).toBe(false);
    expect(isFilledUntickedSet(set({ durationSec: 600 }))).toBe(false);
    expect(isFilledUntickedSet(set({ reps: 5, done: true }))).toBe(false);
  });

  it('builds a tick patch only for filled sets and borrows blanks from last time', () => {
    const ex = {
      uid: 'u1',
      sets: [
        set({ id: 'a', weightKg: 50, prevReps: 8 }),
        set({ id: 'b' }),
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
