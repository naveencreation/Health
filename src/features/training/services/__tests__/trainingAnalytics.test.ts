import { WorkoutSession } from '../../types/training.types';
import {
  buildExerciseTrendPoints,
  buildWeeklyWorkoutBuckets,
  computeWeeklyTrainingStreak,
} from '../trainingAnalytics';

const mk = (id: string, iso: string, vol: number, w: number, r: number): WorkoutSession => ({
  id,
  date: iso.slice(0, 10),
  name: 'Workout',
  startedAt: iso,
  endedAt: iso,
  durationSec: 2400,
  totalVolumeKg: vol,
  completedSets: 3,
  estimatedGrossKcal: 200,
  estimatedNetKcal: 160,
  overlapStepsKcal: 0,
  countedKcal: 160,
  prCount: 0,
  updatedAt: iso,
  exercises: [
    {
      uid: `u_${id}`,
      exerciseId: 'squat',
      name: 'Squat',
      primaryMuscle: 'quadriceps',
      exerciseType: 'weight_reps',
      restSec: 120,
      sets: [{ id: `st_${id}`, kind: 'N', weightKg: w, reps: r, done: true }],
    },
  ],
});

describe('trainingAnalytics', () => {
  it('aggregates weekly workouts, e1RM trend points, and weekly goal streaks', () => {
    const now = new Date(2026, 11, 6, 12, 0, 0); // Sun Dec 6 2026
    const history: WorkoutSession[] = [
      mk('1', '2026-12-01T18:00:00', 3000, 100, 5),
      mk('2', '2026-12-03T18:00:00', 3200, 102.5, 5),
      mk('3', '2026-12-05T18:00:00', 3400, 105, 5),
      mk('4', '2026-11-24T18:00:00', 2900, 95, 5),
      mk('5', '2026-11-26T18:00:00', 2950, 95, 6),
      mk('6', '2026-11-28T18:00:00', 3000, 97.5, 5),
    ];

    const buckets = buildWeeklyWorkoutBuckets(history, 4, now);
    expect(buckets).toHaveLength(4);
    expect(buckets[3].workouts).toBe(3);
    expect(buckets[3].volumeKg).toBe(9600);

    expect(computeWeeklyTrainingStreak(history, 3, now)).toBe(2);

    const pts = buildExerciseTrendPoints('squat', history, 3, now);
    expect(pts.length).toBe(6);
    expect(pts[pts.length - 1].bestWeightKg).toBe(105);
  });

  it('steps weeks by calendar days so week starts stay Mondays across DST', () => {
    // Late March / early April spans the DST change in many zones
    const now = new Date(2026, 3, 8, 12, 0, 0);
    const buckets = buildWeeklyWorkoutBuckets([], 8, now);
    for (const b of buckets) {
      const [y, m, d] = b.weekStartDate.split('-').map(Number);
      expect(new Date(y, m - 1, d).getDay()).toBe(1);
    }
    expect(buckets[7].weekStartDate).toBe('2026-04-06');
    expect(buckets[0].weekStartDate).toBe('2026-02-16');
  });
});
