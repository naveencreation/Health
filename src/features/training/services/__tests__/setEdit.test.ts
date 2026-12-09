import { WorkoutSet } from '../../types/training.types';
import { fieldsFor, stepSetValue } from '../setEdit';

const s = (id: string, over: Partial<WorkoutSet> = {}): WorkoutSet => ({
  id,
  kind: 'N',
  weightKg: 60,
  reps: 8,
  done: false,
  ...over,
});

describe('stepSetValue', () => {
  it('steps the value and carries it to later undone sets of the same kind that had the old value', () => {
    const sets = [
      s('a'),
      s('b'),
      s('c', { weightKg: 70 }),
      s('d', { done: true }),
      s('e', { kind: 'D' }),
    ];
    const res = stepSetValue(sets, 'a', 'weightKg', 1, 2.5);
    expect(res.limited).toBe(false);
    expect(res.patches).toEqual([
      { setId: 'a', patch: { weightKg: 62.5 } },
      { setId: 'b', patch: { weightKg: 62.5 } },
    ]);
  });

  it('stops at the lower limit', () => {
    const res = stepSetValue([s('a', { reps: 0 })], 'a', 'reps', -1, 1);
    expect(res).toEqual({ patches: [], limited: true });
  });

  it('keeps durations at 15 s or more and whole seconds', () => {
    const sets = [s('a', { durationSec: 30 })];
    expect(stepSetValue(sets, 'a', 'durationSec', -1, 15).patches[0].patch).toEqual({
      durationSec: 15,
    });
    expect(stepSetValue([s('a', { durationSec: 15 })], 'a', 'durationSec', -1, 15).limited).toBe(
      true
    );
  });

  it('ignores an unknown set', () => {
    expect(stepSetValue([s('a')], 'zzz', 'reps', 1, 1).limited).toBe(true);
  });

  it('maps tracking types to their editable fields', () => {
    expect(fieldsFor('weight_reps')).toEqual({ primary: 'weightKg', secondary: 'reps' });
    expect(fieldsFor('duration')).toEqual({ primary: 'durationSec', secondary: null });
    expect(fieldsFor('distance_duration').secondary).toBe('distanceKm');
  });
});

describe('stepSetValue limits and lb stepping', () => {
  it('a decrement at or below the duration minimum is limited and changes nothing', () => {
    const sets = [s('a', { durationSec: 0 }), s('b', { durationSec: 15 })];
    expect(stepSetValue(sets, 'a', 'durationSec', -1, 15)).toEqual({ patches: [], limited: true });
    expect(stepSetValue(sets, 'b', 'durationSec', -1, 15).limited).toBe(true);
    expect(stepSetValue(sets, 'a', 'durationSec', 1, 15).patches[0].patch).toEqual({
      durationSec: 15,
    });
  });

  it('45 taps of +5 lb from 0 shows exactly 225 lb', () => {
    const { kgToDisplay, displayToKg } = require('@/utils/units');
    const stepKg = displayToKg(5, 'lbs');
    let sets = [s('a', { weightKg: 0 })];
    for (let i = 0; i < 45; i++) {
      const res = stepSetValue(sets, 'a', 'weightKg', 1, stepKg, 'lbs');
      sets = [{ ...sets[0], ...res.patches[0].patch }];
    }
    expect(kgToDisplay(sets[0].weightKg ?? 0, 'lbs')).toBe(225);
  });
});
