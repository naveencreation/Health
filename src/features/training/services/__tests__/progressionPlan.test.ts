import { WorkoutSession } from '../../types/training.types';
import {
  buildWorkingHistory,
  HistoryEntry,
  stallCount,
  suggestNextPlan,
  DEFAULT_PROGRESSION_RULE,
} from '../progressionEngine';
import { formatLastLine, formatNextTarget } from '../lastNextFormat';

const h = (...sets: [number, number][]): HistoryEntry => ({
  sets: sets.map(([weightKg, reps]) => ({ weightKg, reps })),
});

describe('suggestNextPlan', () => {
  it('returns null without history', () => {
    expect(suggestNextPlan([], {})).toBeNull();
  });

  it('linear: raises the weight when every set matched the first set', () => {
    const p = suggestNextPlan([h([80, 8], [80, 8], [80, 8])], { kind: 'linear', jumpKg: 2.5 });
    expect(p).toMatchObject({ dir: 'up', weightKg: 82.5, reps: 8, reason: null, setCount: 3 });
  });

  it('linear: keeps the weight and explains when a set missed', () => {
    const p = suggestNextPlan([h([80, 8], [80, 8], [80, 6])], { kind: 'linear' });
    expect(p?.dir).toBe('same');
    expect(p?.weightKg).toBe(80);
    expect(p?.reps).toBe(8);
    expect(p?.reason).toBe('same weight until you hit every rep');
  });

  it('double: adds one rep per set, capped at the top of the range', () => {
    const p = suggestNextPlan([h([60, 10], [60, 12])], { kind: 'double', repMin: 8, repMax: 12 });
    expect(p?.sets.map(s => s.reps)).toEqual([11, 12]);
    expect(p?.reason).toBe('same weight, one more rep');
  });

  it('double: at the top of the range adds weight and resets reps', () => {
    const p = suggestNextPlan([h([60, 12], [60, 12])], { kind: 'double', repMin: 8, repMax: 12 });
    expect(p).toMatchObject({ dir: 'up', weightKg: 62.5, reps: 8, reason: null });
  });

  it('volume: adds a set first, then weight after the max sets', () => {
    const more = suggestNextPlan([h([50, 12], [50, 12], [50, 12])], { kind: 'volume', maxSets: 4 });
    expect(more?.setCount).toBe(4);
    expect(more?.reason).toBe('one more set');
    const full = suggestNextPlan([h([50, 12], [50, 12], [50, 12], [50, 12])], {
      kind: 'volume',
      maxSets: 4,
      baseSets: 3,
      repMin: 8,
    });
    expect(full).toMatchObject({ setCount: 3, weightKg: 52.5, reps: 8, reason: null });
  });

  it('amrap: one jump when the last set hit the target, two at double the target', () => {
    const one = suggestNextPlan([h([100, 5], [100, 5], [100, 7])], { kind: 'amrap', target: 5 });
    expect(one?.weightKg).toBe(102.5);
    expect(one?.reason).toBe('last set: as many as you can');
    const two = suggestNextPlan([h([100, 5], [100, 5], [100, 10])], { kind: 'amrap', target: 5 });
    expect(two?.weightKg).toBe(105);
    // a single miss at the same load already counts as a stall for amrap (N = 1)
    const miss = suggestNextPlan([h([100, 5], [100, 5], [100, 3])], { kind: 'amrap', target: 5 });
    expect(miss?.dir).toBe('down');
  });

  it('reps-only: adds a rep to every set once all hit the first set', () => {
    const p = suggestNextPlan([h([0, 10], [0, 10])], { repsOnly: true });
    expect(p?.sets.map(s => s.reps)).toEqual([11, 11]);
    const miss = suggestNextPlan([h([0, 10], [0, 8])], { repsOnly: true });
    expect(miss?.reason).toBe('same reps until you hit every set');
  });

  it('assisted machines lower the number to progress', () => {
    const p = suggestNextPlan([h([30, 8], [30, 8])], { kind: 'linear', assisted: true });
    expect(p?.weightKg).toBe(27.5);
  });

  it('suggests lighter after repeated misses at the same load', () => {
    const miss = h([100, 8], [100, 6]);
    const p = suggestNextPlan([miss, miss, miss], {
      kind: 'linear',
      deloadAfter: 3,
      deloadPct: 10,
    });
    expect(p?.dir).toBe('down');
    expect(p?.weightKg).toBe(90);
    expect(p?.reason).toBe('lighter: 3 workouts in a row without every rep');
  });

  it('does not call a rep gain at the same load a stall for range rules', () => {
    const rule = { ...DEFAULT_PROGRESSION_RULE, kind: 'double' as const };
    expect(stallCount([h([60, 10]), h([60, 9]), h([60, 8])], rule)).toBe(0);
  });

  it('holds the weight when the last session went past the effort cap', () => {
    const history: HistoryEntry = { sets: [{ weightKg: 80, reps: 8, rpe: 9.5 }] };
    const p = suggestNextPlan([history], { kind: 'linear', effortCap: 9 });
    expect(p?.dir).toBe('same');
    expect(p?.weightKg).toBe(80);
    expect(p?.reason).toBe('same weight: last time went past RPE 9');
  });
});

describe('buildWorkingHistory', () => {
  const sess = (id: string, iso: string, sets: any[], deleted = false): WorkoutSession =>
    ({
      id,
      startedAt: iso,
      deleted,
      exercises: [{ exerciseId: 'bench', sets }],
    }) as unknown as WorkoutSession;

  it('keeps done working sets, newest first, skipping warm-ups and deleted sessions', () => {
    const out = buildWorkingHistory('bench', [
      sess('a', '2026-12-01T10:00:00Z', [
        { kind: 'N', done: true, weightKg: 60, reps: 8 },
        { kind: 'W', done: true, weightKg: 20, reps: 10 },
        { kind: 'N', done: false, weightKg: 60, reps: 8 },
      ]),
      sess('b', '2026-12-05T10:00:00Z', [{ kind: 'N', done: true, weightKg: 62.5, reps: 8 }]),
      sess('c', '2026-12-06T10:00:00Z', [{ kind: 'N', done: true, weightKg: 99, reps: 1 }], true),
    ]);
    expect(out).toHaveLength(2);
    expect(out[0].sets[0].weightKg).toBe(62.5);
    expect(out[1].sets).toHaveLength(1);
  });
});

describe('LAST / NEXT formatting', () => {
  it('formats the LAST row with RPE tags and bodyweight sets', () => {
    expect(
      formatLastLine(
        [
          { weightKg: 90, reps: 8 },
          { weightKg: 92.5, reps: 6, rpe: 8 },
        ],
        'kg'
      )
    ).toBe('90×8 · 92.5×6 @8');
    expect(formatLastLine([{ weightKg: 0, reps: 12 }], 'kg')).toBe('12');
  });

  it('converts to lb and shows a changed set count', () => {
    const plan = suggestNextPlan([h([50, 12], [50, 12], [50, 12])], {
      kind: 'volume',
      maxSets: 4,
    })!;
    expect(formatNextTarget(plan, 3, 'kg')).toBe('50 kg × 12 · 4 sets');
    expect(formatNextTarget(plan, 4, 'lbs')).toMatch(/lbs × 12$/);
  });
});

describe('suggestNextPlan in lb mode', () => {
  it('lands the next target on the lb step grid', () => {
    const { kgToDisplay } = require('@/utils/units');
    const p = suggestNextPlan([h([61.23, 8], [61.23, 8])], {
      kind: 'linear',
      jumpKg: 2.27,
      weightUnit: 'lbs',
    });
    expect(p?.dir).toBe('up');
    expect(kgToDisplay(p!.weightKg, 'lbs')).toBe(140);
  });
});
