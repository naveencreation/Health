import { WorkoutSession } from '../../types/training.types';
import { suggestNextTarget } from '../progressionEngine';

const mkSess = (
  id: string,
  iso: string,
  sets: { weightKg: number; reps: number; rpe?: number }[]
): WorkoutSession => ({
  id,
  date: iso.slice(0, 10),
  name: 'Session',
  startedAt: iso,
  endedAt: iso,
  durationSec: 2400,
  totalVolumeKg: 0,
  completedSets: sets.length,
  estimatedGrossKcal: 150,
  estimatedNetKcal: 120,
  overlapStepsKcal: 0,
  countedKcal: 120,
  prCount: 0,
  updatedAt: iso,
  exercises: [
    {
      uid: id,
      exerciseId: 'bench-press',
      name: 'Bench Press',
      primaryMuscle: 'chest',
      exerciseType: 'weight_reps',
      restSec: 120,
      sets: sets.map((s, idx) => ({ id: `${id}_${idx}`, kind: 'N', done: true, ...s })),
    },
  ],
});

describe('progressionEngine', () => {
  it('increments weight when all working sets hit repMax under RPE < 9.5', () => {
    const sugg = suggestNextTarget({
      exerciseId: 'bench-press',
      repMin: 8,
      repMax: 12,
      weightStepKg: 2.5,
      history: [
        mkSess('s1', '2026-12-01T18:00:00.000Z', [
          { weightKg: 60, reps: 12, rpe: 8 },
          { weightKg: 60, reps: 12, rpe: 8.5 },
        ]),
      ],
    });
    expect(sugg?.reason).toBe('increase_weight');
    expect(sugg?.targetWeightKg).toBe(62.5);
    expect(sugg?.targetReps).toBe(8);
  });

  it('holds weight when RPE >= 9.5', () => {
    const sugg = suggestNextTarget({
      exerciseId: 'bench-press',
      repMin: 8,
      repMax: 12,
      history: [mkSess('s1', '2026-12-01T18:00:00.000Z', [{ weightKg: 70, reps: 12, rpe: 9.5 }])],
    });
    expect(sugg?.reason).toBe('rpe_hold');
    expect(sugg?.targetWeightKg).toBe(70);
  });

  it('supports linear 5x5 progression and 3-session stall deload (-10%)', () => {
    const lin = suggestNextTarget({
      exerciseId: 'bench-press',
      mode: 'linear',
      repMin: 5,
      repMax: 5,
      weightStepKg: 2.5,
      history: [mkSess('s1', '2026-12-01T18:00:00.000Z', [{ weightKg: 80, reps: 5 }])],
    });
    expect(lin?.targetWeightKg).toBe(82.5);

    const stall = suggestNextTarget({
      exerciseId: 'bench-press',
      weightStepKg: 2.5,
      history: [
        mkSess('s3', '2026-12-05T18:00:00.000Z', [{ weightKg: 100, reps: 6 }]),
        mkSess('s2', '2026-12-03T18:00:00.000Z', [{ weightKg: 100, reps: 6 }]),
        mkSess('s1', '2026-12-01T18:00:00.000Z', [{ weightKg: 100, reps: 7 }]),
      ],
    });
    expect(stall?.reason).toBe('deload_stall');
    expect(stall?.targetWeightKg).toBe(90);
    expect(stall?.isDeload).toBe(true);
  });
});
