import { SessionExercise } from '../../types/training.types';
import { nextExerciseWithWork, primaryAction } from '../sessionNav';

const ex = (uid: string, ...done: boolean[]): SessionExercise =>
  ({
    uid,
    exerciseId: uid,
    name: uid,
    sets: done.map((d, i) => ({ id: `${uid}${i}`, kind: 'N', done: d })),
  }) as unknown as SessionExercise;

describe('session navigation', () => {
  it('finds the next exercise with undone sets, wrapping round', () => {
    const list = [ex('a', false), ex('b', true), ex('c', true, false)];
    expect(nextExerciseWithWork(list, 0)).toBe(2);
    expect(nextExerciseWithWork(list, 2)).toBe(0);
    expect(nextExerciseWithWork([ex('a', true), ex('b', true)], 0)).toBe(-1);
  });

  it('primary button: set, then next, then finish', () => {
    expect(primaryAction([ex('a', true, false)], 0)).toBe('set');
    expect(primaryAction([ex('a', true), ex('b', false)], 0)).toBe('next');
    expect(primaryAction([ex('a', true), ex('b', true)], 1)).toBe('finish');
    // all done but not on the last exercise: plain next
    expect(primaryAction([ex('a', true), ex('b', true)], 0)).toBe('next');
  });
});
