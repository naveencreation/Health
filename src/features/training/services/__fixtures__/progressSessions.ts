import { WorkoutSession } from '../../types/training.types';

export function makeSession(
  date: string,
  opts: {
    id?: string;
    volume?: number;
    sec?: number;
    sets?: number;
    exerciseId?: string;
    weightKg?: number;
    reps?: number;
    muscle?: any;
    hour?: number;
  } = {}
): WorkoutSession {
  const {
    id = `s_${date}`,
    volume = 1000,
    sec = 3600,
    sets = 3,
    exerciseId = 'bench-press',
    weightKg = 60,
    reps = 5,
    muscle = 'chest',
    hour = 18,
  } = opts;
  const startedAt = new Date(`${date}T${String(hour).padStart(2, '0')}:00:00`).toISOString();
  const endedAt = new Date(new Date(startedAt).getTime() + sec * 1000).toISOString();
  return {
    id,
    date,
    name: 'Push',
    startedAt,
    endedAt,
    durationSec: sec,
    totalVolumeKg: volume,
    completedSets: sets,
    estimatedGrossKcal: 0,
    estimatedNetKcal: 0,
    overlapStepsKcal: 0,
    countedKcal: 0,
    prCount: 0,
    updatedAt: endedAt,
    exercises: [
      {
        uid: `u_${id}`,
        exerciseId,
        name: 'Bench Press',
        primaryMuscle: muscle,
        exerciseType: 'weight_reps',
        restSec: 90,
        sets: Array.from({ length: sets }, (_, i) => ({
          id: `${id}_${i}`,
          kind: 'N',
          weightKg,
          reps,
          done: true,
        })) as any,
      },
    ],
  } as WorkoutSession;
}
