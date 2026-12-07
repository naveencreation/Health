import { computeStrengthHighlight } from '../strengthHighlight';
import type { WorkoutSession } from '../../types/training.types';

const session = (
  id: string,
  date: string,
  exerciseId: string,
  name: string,
  w: number,
  r: number
) =>
  ({
    id,
    date,
    name: 'Session',
    startedAt: `${date}T10:00:00.000Z`,
    endedAt: `${date}T11:00:00.000Z`,
    durationSec: 3600,
    totalVolumeKg: 0,
    exercises: [
      {
        uid: `${id}-u`,
        exerciseId,
        name,
        exerciseType: 'weight_reps',
        sets: [{ id: `${id}-s`, kind: 'N', weightKg: w, reps: r, done: true }],
      },
    ],
  }) as unknown as WorkoutSession;

describe('computeStrengthHighlight', () => {
  const now = new Date('2026-12-07T12:00:00');

  it('is null with a single session per exercise', () => {
    expect(
      computeStrengthHighlight(
        [session('a', '2026-12-01', 'bench-press', 'Bench press', 80, 5)],
        now
      )
    ).toBeNull();
  });

  it('picks the exercise with the biggest e1RM gain in its latest session', () => {
    const result = computeStrengthHighlight(
      [
        session('a', '2026-11-20', 'bench-press', 'Bench press', 80, 5),
        session('b', '2026-12-02', 'bench-press', 'Bench press', 85, 5),
        session('c', '2026-11-21', 'squat', 'Squat', 100, 5),
        session('d', '2026-12-03', 'squat', 'Squat', 120, 5),
      ],
      now
    );
    expect(result?.exerciseId).toBe('squat');
    expect(result?.deltaKg).toBeGreaterThan(0);
  });

  it('ignores an exercise whose latest session did not beat its best', () => {
    expect(
      computeStrengthHighlight(
        [
          session('a', '2026-11-20', 'bench-press', 'Bench press', 90, 5),
          session('b', '2026-12-02', 'bench-press', 'Bench press', 80, 5),
        ],
        now
      )
    ).toBeNull();
  });
});
