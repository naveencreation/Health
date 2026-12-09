import {
  activityLevel,
  buildActivityGrid,
  buildCardioPool,
  buildFocusPool,
  computeWeekStats,
  defaultPicks,
  defaultTargetFor,
  doneExerciseIds,
  estimateSessionMinutes,
  ALL_MUSCLES,
  MUSCLE_GROUPS,
  lastSessionSummary,
  mondayKey,
  relativeDayLabel,
  suggestFocus,
} from '../sessionBuilder';
import { ExerciseDefinition, MuscleId, WorkoutSession } from '../../types/training.types';

const ex = (
  id: string,
  primary: MuscleId,
  extra: Partial<ExerciseDefinition> = {}
): ExerciseDefinition => ({
  id,
  slug: id,
  name: id,
  exerciseType: 'weight_reps',
  equipment: 'Barbell',
  primaryMuscle: primary,
  secondaryMuscles: [],
  level: 'Beginner',
  isCompound: true,
  met: 5,
  aliases: [],
  steps: [],
  cues: [],
  ...extra,
});

const session = (
  id: string,
  date: string,
  exercises: { id: string; muscle: MuscleId; sets?: number }[],
  extra: Partial<WorkoutSession> = {}
): WorkoutSession =>
  ({
    id,
    date,
    name: id,
    startedAt: `${date}T10:00:00.000Z`,
    endedAt: `${date}T11:00:00.000Z`,
    durationSec: 3600,
    totalVolumeKg: 1000,
    completedSets: 0,
    prCount: 0,
    exercises: exercises.map(e => ({
      uid: `${id}-${e.id}`,
      exerciseId: e.id,
      name: e.id,
      primaryMuscle: e.muscle,
      exerciseType: 'weight_reps',
      restSec: 90,
      sets: Array.from({ length: e.sets ?? 3 }, (_, i) => ({
        id: `${id}-${e.id}-${i}`,
        kind: 'N' as const,
        weightKg: 90,
        reps: 8,
        done: true,
      })),
    })),
    updatedAt: `${date}T11:00:00.000Z`,
    ...extra,
  }) as WorkoutSession;

describe('suggestFocus', () => {
  it('moves to the next family after the one trained most last time', () => {
    const push = session('s1', '2026-12-01', [{ id: 'bench', muscle: 'chest' }]);
    expect(suggestFocus([push]).family).toBe('pull');
    const pull = session('s2', '2026-12-02', [{ id: 'row', muscle: 'upper-back' }]);
    expect(suggestFocus([push, pull]).family).toBe('legs');
    const legs = session('s3', '2026-12-03', [{ id: 'squat', muscle: 'quadriceps' }]);
    const s = suggestFocus([push, pull, legs]);
    expect(s.family).toBe('push');
    expect(s.label).toBe('PUSH DAY');
    expect(s.hasHistory).toBe(true);
  });

  it('uses the weekday number when there is no history', () => {
    const s = suggestFocus([], new Date(2026, 11, 7)); // Monday, getDay() = 1
    expect(s.family).toBe('pull');
    expect(s.hasHistory).toBe(false);
  });

  it('reports hasHistory false when no logged muscle maps to a family', () => {
    const abs = session('s2', '2026-12-01', [{ id: 'crunch', muscle: 'abs' }]);
    const r = suggestFocus([abs], new Date(2026, 11, 7));
    expect(r.hasHistory).toBe(false);
    expect(r.family).toBe('pull');
  });

  it('ignores deleted sessions', () => {
    const gone = session('s1', '2026-12-01', [{ id: 'bench', muscle: 'chest' }], { deleted: true });
    expect(suggestFocus([gone]).hasHistory).toBe(false);
  });
});

describe('focus pool and default picks', () => {
  const catalog = [
    ex('bench', 'chest'),
    ex('fly', 'chest'),
    ex('dip', 'triceps', { secondaryMuscles: ['chest'] }),
    ex('pushdown', 'triceps'),
    ex('ohp', 'deltoids', { secondaryMuscles: ['triceps'] }),
    ex('lat-raise', 'deltoids'),
    ex('squat', 'quadriceps'),
    ex('gone', 'chest', { archived: true }),
  ];

  it('keeps primary or secondary matches, skips archived and ranks done-before first', () => {
    const done = new Set(['fly']);
    const pool = buildFocusPool(catalog, ['chest'], done);
    expect(pool.map(e => e.id)).toEqual(['fly', 'bench', 'dip']);
  });

  it('returns nothing to auto-pick when no muscle is selected', () => {
    expect(defaultPicks(catalog, [], new Set())).toEqual([]);
  });

  it('takes the whole pool when it has six or fewer', () => {
    const pool = buildFocusPool(catalog, ['chest'], new Set());
    expect(defaultPicks(pool, ['chest'], new Set())).toHaveLength(pool.length);
  });

  it('picks the best primary per muscle first, then fills to the target', () => {
    const pool = buildFocusPool(catalog, ['chest', 'triceps', 'deltoids'], new Set(['pushdown']));
    const picks = defaultPicks(pool, ['chest', 'triceps', 'deltoids'], new Set(['pushdown']), 4);
    expect(picks).toHaveLength(4);
    expect(picks).toContain('pushdown');
    expect(picks.some(id => ['bench', 'fly'].includes(id))).toBe(true);
    expect(picks.some(id => ['ohp', 'lat-raise'].includes(id))).toBe(true);
    expect(new Set(picks).size).toBe(picks.length);
  });

  it('builds a cardio pool from Cardio equipment only', () => {
    const list = [ex('run', 'quadriceps', { equipment: 'Cardio' }), ex('bench', 'chest')];
    expect(buildCardioPool(list).map(e => e.id)).toEqual(['run']);
  });
});

describe('lastSessionSummary and doneExerciseIds', () => {
  it('summarises the most recent finished sets', () => {
    const older = session('a', '2026-11-01', [{ id: 'bench', muscle: 'chest', sets: 1 }]);
    const newer = session('b', '2026-12-01', [{ id: 'bench', muscle: 'chest', sets: 4 }]);
    expect(lastSessionSummary('bench', [older, newer], 'kg')).toBe('90×8 · 90×8 · 90×8');
    expect(lastSessionSummary('squat', [older, newer], 'kg')).toBeNull();
  });

  it('collects ids with at least one done set', () => {
    const s = session('a', '2026-11-01', [{ id: 'bench', muscle: 'chest' }]);
    s.exercises[0].sets.forEach(x => (x.done = false));
    expect(doneExerciseIds([s]).has('bench')).toBe(false);
    s.exercises[0].sets[0].done = true;
    expect(doneExerciseIds([s]).has('bench')).toBe(true);
  });
});

describe('week stats and activity grid', () => {
  const today = new Date(2026, 11, 9); // Wednesday

  it('finds Monday of the week', () => {
    expect(mondayKey(today)).toBe('2026-12-07');
    expect(mondayKey(new Date(2026, 11, 13))).toBe('2026-12-07');
  });

  it('totals only this calendar week', () => {
    const inWeek = session('a', '2026-12-08', [], {
      completedSets: 12,
      prCount: 2,
      totalVolumeKg: 5000,
    });
    const before = session('b', '2026-12-06', [], {
      completedSets: 99,
      prCount: 9,
      totalVolumeKg: 9999,
    });
    expect(computeWeekStats([inWeek, before], today)).toEqual({
      workouts: 1,
      sets: 12,
      prs: 2,
      volumeKg: 5000,
    });
  });

  it('excludes sessions after Sunday of the current week', () => {
    const nextTue = session('n', '2026-12-15', [], { completedSets: 5 });
    const sun = session('m', '2026-12-13', [], { completedSets: 7 });
    expect(computeWeekStats([nextTue, sun], today).sets).toBe(7);
  });

  it('maps finished sets to heat levels', () => {
    expect([0, 5, 12, 20, 40].map(activityLevel)).toEqual([0, 1, 2, 3, 4]);
  });

  it('builds twelve Monday-first columns ending this week and counts sessions', () => {
    const a = session('a', '2026-12-08', [], { completedSets: 12 });
    const grid = buildActivityGrid([a], 12, today);
    expect(grid.columns).toHaveLength(12);
    expect(grid.columns[11][0].date).toBe('2026-12-07');
    expect(grid.columns[11][1].level).toBe(2);
    expect(grid.columns[11][4].future).toBe(true);
    expect(grid.sessionCount).toBe(1);
  });
});

describe('relativeDayLabel', () => {
  const now = new Date(2026, 11, 9, 12);
  it('words recent days', () => {
    expect(relativeDayLabel('2026-12-09', now)).toBe('today');
    expect(relativeDayLabel('2026-12-08', now)).toBe('yesterday');
    expect(relativeDayLabel('2026-12-06', now)).toBe('3 days ago');
    expect(relativeDayLabel('nope', now)).toBe('');
  });
});

describe('beginner defaultPicks', () => {
  const pool = [
    ex('barbell-adv', 'chest', { level: 'Advanced', equipment: 'Barbell' }),
    ex('barbell-int', 'chest', { level: 'Intermediate', equipment: 'Barbell' }),
    ex('barbell-beg', 'chest', { level: 'Beginner', equipment: 'Barbell' }),
    ex('machine-beg', 'chest', { level: 'Beginner', equipment: 'Machine' }),
    ex('db-int', 'triceps', { level: 'Intermediate', equipment: 'Dumbbell' }),
    ex('cable-beg', 'triceps', { level: 'Beginner', equipment: 'Cable' }),
    ex('bw-adv', 'triceps', { level: 'Advanced', equipment: 'Bodyweight' }),
  ];

  it('targets four and prefers beginner, then machine-style equipment', () => {
    const picks = defaultPicks(pool, ['chest', 'triceps'], new Set(), undefined, {
      beginnerMode: true,
    });
    expect(picks).toHaveLength(4);
    expect(picks[0]).toBe('machine-beg');
    expect(picks[1]).toBe('cable-beg');
    expect(picks).not.toContain('barbell-adv');
  });

  it('is unchanged without the option', () => {
    expect(defaultPicks(pool, ['chest', 'triceps'], new Set())).toHaveLength(6);
  });
});

describe('estimateSessionMinutes', () => {
  it('is 10 minutes an exercise with a 25 minute floor', () => {
    expect(estimateSessionMinutes(1)).toBe(25);
    expect(estimateSessionMinutes(3)).toBe(30);
    expect(estimateSessionMinutes(6)).toBe(60);
  });
});

describe('muscle groups', () => {
  it('cover all fifteen muscles exactly once', () => {
    expect(ALL_MUSCLES).toHaveLength(15);
    expect(new Set(ALL_MUSCLES).size).toBe(15);
    for (const g of MUSCLE_GROUPS) expect(g.muscles.length).toBeGreaterThan(0);
  });
});

describe('defaultTargetFor', () => {
  it('words the target by exercise type', () => {
    expect(defaultTargetFor({ exerciseType: 'weight_reps' } as any)).toBe('3 sets × 8–12 reps');
    expect(defaultTargetFor({ exerciseType: 'duration' } as any)).toBe('3 sets × 45 sec');
    expect(defaultTargetFor({ exerciseType: 'distance_duration' } as any)).toBe('1 km in 10 min');
  });
});
