import { WorkoutSession } from '../../types/training.types';
import { buildPriorExerciseBaseline, detectSessionPrs, detectSetPrs } from '../prDetector';

const makeSession = (
  id: string,
  startedAt: string,
  sets: { id: string; kind?: 'N' | 'W'; weightKg: number; reps: number; rpe?: number }[]
): WorkoutSession => ({
  id,
  date: startedAt.slice(0, 10),
  name: 'Push Day',
  startedAt,
  endedAt: startedAt,
  durationSec: 2400,
  totalVolumeKg: 0,
  completedSets: sets.length,
  estimatedGrossKcal: 200,
  estimatedNetKcal: 160,
  overlapStepsKcal: 0,
  countedKcal: 160,
  prCount: 0,
  updatedAt: startedAt,
  exercises: [
    {
      uid: `ex_${id}`,
      exerciseId: 'bench-press',
      name: 'Bench Press',
      primaryMuscle: 'chest',
      exerciseType: 'weight_reps',
      restSec: 120,
      sets: sets.map(s => ({
        id: s.id,
        kind: s.kind ?? 'N',
        weightKg: s.weightKg,
        reps: s.reps,
        rpe: s.rpe,
        done: true,
      })),
    },
  ],
});

describe('prDetector', () => {
  const hist: WorkoutSession[] = [
    makeSession('s1', '2026-11-20T18:00:00.000Z', [
      { id: 'a1', kind: 'W', weightKg: 95, reps: 1 }, // warm-up ignored
      { id: 'a2', weightKg: 80, reps: 5 },
    ]),
  ];

  it('ignores warm-ups in baseline and detects weight, e1RM, volume, and rep_ladder PRs', () => {
    const baseline = buildPriorExerciseBaseline('bench-press', hist, 'weight_reps', 72);
    expect(baseline.maxWeightKg).toBe(80);

    const heavierPr = detectSetPrs(
      'bench-press',
      'Bench Press',
      { id: 'new1', kind: 'N', weightKg: 85, reps: 5, done: true },
      baseline,
      'weight_reps',
      72
    );
    expect(heavierPr.map(p => p.kind)).toEqual(
      expect.arrayContaining(['weight', 'e1rm', 'volume'])
    );

    const repLadderPr = detectSetPrs(
      'bench-press',
      'Bench Press',
      { id: 'new2', kind: 'N', weightKg: 80, reps: 7, done: true },
      baseline,
      'weight_reps',
      72
    );
    expect(repLadderPr.map(p => p.kind)).toContain('rep_ladder');
  });

  it('detects session PRs without self-comparing current session id', () => {
    const cur = makeSession('s2', '2026-12-01T18:00:00.000Z', [
      { id: 'b1', weightKg: 85, reps: 6 },
    ]);
    const hits = detectSessionPrs(cur, [...hist, cur], 72);
    expect(hits.some(h => h.kind === 'weight' && h.weightKg === 85)).toBe(true);
    // Re-evaluating s1 alone finds no prior baseline to beat
    expect(detectSessionPrs(hist[0], hist, 72)).toHaveLength(0);
  });

  it('detects rep_ladder across working weights >= 60% of prior max', () => {
    const base = makeSession('s_max', '2026-11-10T18:00:00.000Z', [
      { id: 'm1', weightKg: 100, reps: 3 },
      { id: 'm2', weightKg: 65, reps: 8 },
    ]);
    const next = makeSession('s_rep', '2026-11-15T18:00:00.000Z', [
      { id: 'm3', weightKg: 65, reps: 10 },
    ]);
    const hits = detectSessionPrs(next, [base, next], 72);
    expect(hits.some(h => h.kind === 'rep_ladder' && h.weightKg === 65 && h.reps === 10)).toBe(
      true
    );
  });

  it('detects bw_reps PRs on pure bodyweight sets and weight PR when weighted load is added', () => {
    const bw1: WorkoutSession = {
      ...makeSession('bw1', '2026-11-10T18:00:00.000Z', []),
      bodyWeightKg: 70,
      exercises: [
        {
          uid: 'ex_pu1',
          exerciseId: 'pull-up',
          name: 'Pull-up',
          primaryMuscle: 'upper-back',
          exerciseType: 'bodyweight_reps',
          restSec: 90,
          sets: [{ id: 'p1', kind: 'N', weightKg: 0, reps: 12, done: true }],
        },
      ],
    };
    const bw2: WorkoutSession = {
      ...makeSession('bw2', '2026-11-15T18:00:00.000Z', []),
      bodyWeightKg: 70,
      exercises: [
        {
          uid: 'ex_pu2',
          exerciseId: 'pull-up',
          name: 'Pull-up',
          primaryMuscle: 'upper-back',
          exerciseType: 'bodyweight_reps',
          restSec: 90,
          sets: [{ id: 'p2', kind: 'N', weightKg: 0, reps: 15, done: true }],
        },
      ],
    };
    const bwHits = detectSessionPrs(bw2, [bw1, bw2], 70);
    expect(bwHits.some(h => h.kind === 'bw_reps' && h.value === 15)).toBe(true);

    const weighted: WorkoutSession = {
      ...makeSession('bw3', '2026-11-20T18:00:00.000Z', []),
      bodyWeightKg: 70,
      exercises: [
        {
          uid: 'ex_pu3',
          exerciseId: 'pull-up',
          name: 'Pull-up',
          primaryMuscle: 'upper-back',
          exerciseType: 'bodyweight_reps',
          restSec: 90,
          sets: [{ id: 'p3', kind: 'N', weightKg: 10, reps: 8, done: true }],
        },
      ],
    };
    const wHits = detectSessionPrs(weighted, [bw1, bw2, weighted], 70);
    expect(wHits.some(h => h.kind === 'weight' && h.weightKg === 10)).toBe(true);
  });

  it('uses per-session bodyWeightKg without mutating legacy sessions lacking bodyWeightKg', () => {
    const legacySession: WorkoutSession = {
      ...makeSession('leg1', '2026-11-01T18:00:00.000Z', []),
      exercises: [
        {
          uid: 'ex_l1',
          exerciseId: 'pull-up',
          name: 'Pull-up',
          primaryMuscle: 'upper-back',
          exerciseType: 'bodyweight_reps',
          restSec: 90,
          sets: [{ id: 'l1', kind: 'N', weightKg: 0, reps: 10, done: true }],
        },
      ],
    };
    const heavierBwSession: WorkoutSession = {
      ...makeSession('cur1', '2026-11-10T18:00:00.000Z', []),
      bodyWeightKg: 85,
      exercises: [
        {
          uid: 'ex_c1',
          exerciseId: 'pull-up',
          name: 'Pull-up',
          primaryMuscle: 'upper-back',
          exerciseType: 'bodyweight_reps',
          restSec: 90,
          sets: [{ id: 'c1', kind: 'N', weightKg: 0, reps: 10, done: true }],
        },
      ],
    };
    const baseline = buildPriorExerciseBaseline(
      'pull-up',
      [heavierBwSession],
      'bodyweight_reps',
      70
    );
    // 85 * 0.65 * 10 = 552.5 kg (uses session's own 85 kg instead of current 70 kg)
    expect(baseline.maxSetVolumeKg).toBe(552.5);
    detectSessionPrs(heavierBwSession, [legacySession, heavierBwSession], 70);
    expect(legacySession.bodyWeightKg).toBeUndefined();
  });

  it('counts every occurrence of an exercise within one past session', () => {
    const a = makeSession('dup', '2026-11-21T18:00:00.000Z', [{ id: 'd1', weightKg: 60, reps: 5 }]);
    const second = makeSession('dup2', '2026-11-21T18:00:00.000Z', [
      { id: 'd2', weightKg: 100, reps: 3 },
    ]);
    a.exercises.push({ ...second.exercises[0], uid: 'ex_dup_b' });
    const baseline = buildPriorExerciseBaseline('bench-press', [a], 'weight_reps', 72);
    expect(baseline.maxWeightKg).toBe(100);
  });
});
