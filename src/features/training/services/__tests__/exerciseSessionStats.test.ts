import {
  buildExerciseSessionStats,
  filterByRange,
  linearSlope,
  rangeStartDate,
} from '../exerciseSessionStats';
import { WorkoutSession } from '../../types/training.types';

const mk = (id: string, date: string, startedAt: string, sets: any[], deleted = false) =>
  ({
    id,
    date,
    name: id,
    startedAt,
    deleted,
    exercises: [{ exerciseId: 'bench-press', sets }],
  }) as unknown as WorkoutSession;

describe('buildExerciseSessionStats', () => {
  const ex = { id: 'bench-press', exerciseType: 'weight_reps' as const };

  it('orders oldest first, ignores warm-ups, undone sets and deleted sessions', () => {
    const stats = buildExerciseSessionStats(
      ex,
      [
        mk('b', '2026-12-05', '2026-12-05T10:00:00Z', [
          { id: '1', kind: 'N', weightKg: 80, reps: 5, done: true },
        ]),
        mk('a', '2026-12-01', '2026-12-01T10:00:00Z', [
          { id: '2', kind: 'W', weightKg: 100, reps: 5, done: true },
          { id: '3', kind: 'N', weightKg: 60, reps: 10, done: true },
          { id: '4', kind: 'N', weightKg: 90, reps: 10, done: false },
        ]),
        mk('x', '2026-12-03', '2026-12-03T10:00:00Z', [], false),
        mk(
          'gone',
          '2026-12-04',
          '2026-12-04T10:00:00Z',
          [{ id: '5', kind: 'N', weightKg: 200, reps: 1, done: true }],
          true
        ),
      ],
      75
    );
    expect(stats.map(s => s.sessionId)).toEqual(['a', 'b']);
    expect(stats[0].heaviestKg).toBe(60);
    expect(stats[0].volumeKg).toBe(600);
    expect(stats[0].bestReps).toBe(10);
    expect(stats[1].bestSet?.weightKg).toBe(80);
    expect(stats[1].usedFallbackBw).toBe(true);
  });
});

describe('range helpers', () => {
  const now = new Date(2026, 11, 9);
  it('computes the start day of a range', () => {
    expect(rangeStartDate('30D', now)).toBe('2026-11-09');
    expect(rangeStartDate('All', now)).toBeNull();
  });
  it('filters by date', () => {
    const items = [{ date: '2026-10-01' }, { date: '2026-12-01' }];
    expect(filterByRange(items, '30D', now)).toEqual([{ date: '2026-12-01' }]);
    expect(filterByRange(items, 'All', now)).toHaveLength(2);
  });
});

describe('linearSlope', () => {
  it('fits a line', () => {
    expect(linearSlope([0, 1, 2], [1, 3, 5])).toBeCloseTo(2);
    expect(linearSlope([0], [1])).toBe(0);
    expect(linearSlope([1, 1], [1, 5])).toBe(0);
  });
});
