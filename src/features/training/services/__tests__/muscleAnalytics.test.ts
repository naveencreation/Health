import { WorkoutSession } from '../../types/training.types';
import { classifyHeatmapTier, computeMuscleStats } from '../muscleAnalytics';

describe('muscleAnalytics', () => {
  const now = Date.parse('2026-12-06T12:00:00.000Z');
  const history: WorkoutSession[] = [
    {
      id: 's1',
      date: '2026-12-05',
      name: 'Push Day',
      startedAt: '2026-12-05T10:00:00.000Z',
      endedAt: '2026-12-05T11:00:00.000Z',
      durationSec: 3600,
      totalVolumeKg: 1000,
      completedSets: 4,
      estimatedGrossKcal: 200,
      estimatedNetKcal: 160,
      overlapStepsKcal: 0,
      countedKcal: 160,
      prCount: 0,
      updatedAt: '2026-12-05T11:00:00.000Z',
      exercises: [
        {
          uid: 'e1',
          exerciseId: 'bench-press',
          name: 'Bench Press',
          primaryMuscle: 'chest',
          exerciseType: 'weight_reps',
          restSec: 120,
          sets: [
            { id: 'w1', kind: 'W', weightKg: 40, reps: 10, done: true },
            { id: 'n1', kind: 'N', weightKg: 80, reps: 8, done: true },
            { id: 'n2', kind: 'N', weightKg: 80, reps: 8, done: true },
            { id: 'n3', kind: 'N', weightKg: 80, reps: 8, done: true },
          ],
        },
      ],
    },
  ];

  it('credits +1.0 primary and +0.5 secondary per working set, ignoring warm-ups', () => {
    const stats = computeMuscleStats(
      history,
      {
        'bench-press': {
          primaryMuscle: 'chest',
          secondaryMuscles: ['triceps', 'deltoids'],
        },
      },
      7,
      now
    );

    const chest = stats.find(m => m.id === 'chest')!;
    const triceps = stats.find(m => m.id === 'triceps')!;
    const calves = stats.find(m => m.id === 'calves')!;

    expect(chest.sets).toBe(3);
    expect(triceps.sets).toBe(1.5);
    expect(chest.lastTrainedDaysAgo).toBe(1);
    expect(calves.sets).toBe(0);
    expect(calves.underTrained).toBe(true);
    expect(classifyHeatmapTier(10, 10)).toBe(4);
    expect(classifyHeatmapTier(0, 10)).toBe(0);
  });

  it('applies configurable weeklySetTarget across muscles when provided', () => {
    const stats = computeMuscleStats(
      history,
      {
        'bench-press': {
          primaryMuscle: 'chest',
          secondaryMuscles: ['triceps', 'deltoids'],
        },
      },
      7,
      now,
      15
    );
    const chest = stats.find(m => m.id === 'chest')!;
    const calves = stats.find(m => m.id === 'calves')!;
    expect(chest.target).toBe(15);
    expect(calves.target).toBe(15);
    expect(chest.underTrained).toBe(true); // 3 < 15 / 3 = 5
  });
});
