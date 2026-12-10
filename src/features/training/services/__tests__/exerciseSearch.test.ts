import { getExerciseCatalog } from '../../data/exerciseCatalog';
import { PROGRAM_TEMPLATES, sortProgramsForPlace } from '../../data/programTemplates';
import type { EquipmentType } from '../../types/training.types';
import {
  applyExerciseVisibility,
  countExercisesForMuscles,
  searchExercises,
} from '../exerciseSearch';

describe('exerciseSearch', () => {
  const catalog = getExerciseCatalog();

  it('hides a built-in exercise from selection without changing the shared catalogue', () => {
    const visible = applyExerciseVisibility(catalog, { 'bench-press': { hidden: true } });
    expect(
      searchExercises({ exercises: visible, query: 'bench press' }).some(
        ex => ex.id === 'bench-press'
      )
    ).toBe(false);
    expect(
      searchExercises({ exercises: visible, query: 'bench press', includeArchived: true }).some(
        ex => ex.id === 'bench-press'
      )
    ).toBe(true);
    expect(catalog.find(ex => ex.id === 'bench-press')?.archived).not.toBe(true);
    expect(
      searchExercises({
        exercises: applyExerciseVisibility(catalog, { 'bench-press': { hidden: false } }),
        query: 'bench press',
      }).some(ex => ex.id === 'bench-press')
    ).toBe(true);
  });

  it('expands common gym abbreviations and ranks exact/prefix matches first', () => {
    const incDb = searchExercises({ exercises: catalog, query: 'inc db' });
    expect(incDb.length).toBeGreaterThan(0);
    expect(incDb.some(e => e.id === 'incline-dumbbell-press')).toBe(true);
    expect(searchExercises({ exercises: catalog, query: 'inc db press' })[0].id).toBe(
      'incline-dumbbell-press'
    );

    const rdl = searchExercises({ exercises: catalog, query: 'rdl' });
    expect(rdl.some(e => e.id === 'romanian-deadlift')).toBe(true);

    const ohp = searchExercises({ exercises: catalog, query: 'ohp' });
    expect(ohp.some(e => e.id === 'overhead-press')).toBe(true);
  });

  it('applies AND across filter groups and OR within each group + myGymOnly filter', () => {
    const filtered = searchExercises({
      exercises: catalog,
      muscles: ['chest', 'triceps'],
      equipment: ['Dumbbell'],
      myGymOnly: true,
      gym: { equipment: ['Dumbbell', 'Bodyweight'] },
    });
    expect(filtered.length).toBeGreaterThan(0);
    for (const ex of filtered) {
      expect(ex.equipment).toBe('Dumbbell');
      expect(
        ex.primaryMuscle === 'chest' ||
          ex.primaryMuscle === 'triceps' ||
          ex.secondaryMuscles.includes('chest') ||
          ex.secondaryMuscles.includes('triceps')
      ).toBe(true);
    }
  });

  it('searches across 302 exercises in well under 50 ms', () => {
    // Warm WeakMap index first
    searchExercises({ exercises: catalog, query: 'bench' });

    const start = performance.now();
    const res = searchExercises({ exercises: catalog, query: 'dumbbell chest' });
    const elapsedMs = performance.now() - start;

    expect(res.length).toBeGreaterThan(0);
    expect(elapsedMs).toBeLessThan(50);
  });

  it('sorts Beginner -> Intermediate -> Advanced with alphabetical tie-breaking when beginnerFirst is true', () => {
    const res = searchExercises({
      exercises: catalog,
      muscles: ['chest'],
      beginnerFirst: true,
    });
    expect(res.length).toBeGreaterThan(5);

    const rank: Record<string, number> = { Beginner: 0, Intermediate: 1, Advanced: 2 };
    for (let i = 1; i < res.length; i++) {
      const prev = res[i - 1];
      const curr = res[i];
      expect(rank[prev.level]).toBeLessThanOrEqual(rank[curr.level]);
      if (prev.level === curr.level) {
        expect(prev.name.localeCompare(curr.name)).toBeLessThanOrEqual(0);
      }
    }

    // Query relevance score still overrides beginnerFirst ranking
    const queryRes = searchExercises({
      exercises: catalog,
      query: 'bench press',
      beginnerFirst: true,
    });
    expect(queryRes[0].id).toBe('bench-press');
  });
});

describe('countExercisesForMuscles', () => {
  const all = getExerciseCatalog();
  const bodyweightGym = { equipment: ['Bodyweight'] } as never;

  it('matches the list length for the same muscles and filters', () => {
    const filters = { myGymOnly: true, gym: bodyweightGym };
    expect(countExercisesForMuscles(all, ['chest'], filters)).toBe(
      searchExercises({ exercises: all, muscles: ['chest'], ...filters }).length
    );
  });

  it('honours the gym filter so a filtered count is not larger than the unfiltered one', () => {
    const open = countExercisesForMuscles(all, ['chest']);
    const gymOnly = countExercisesForMuscles(all, ['chest'], {
      myGymOnly: true,
      gym: bodyweightGym,
    });
    expect(gymOnly).toBeLessThan(open);
  });
});

describe('My place filter for a bodyweight-only place', () => {
  // Mirrors the Bodyweight Only seed in TrainingContext (asserted in GymProfilesScreen.test)
  const bodyweight = { equipment: ['Bodyweight'] as EquipmentType[] };
  const commercial = {
    equipment: [
      'Barbell',
      'Dumbbell',
      'Cable',
      'Machine',
      'Bodyweight',
      'Cardio',
    ] as EquipmentType[],
  };
  const names = (gym: { equipment: EquipmentType[] }) =>
    searchExercises({ exercises: getExerciseCatalog(), myGymOnly: true, gym }).map(e => e.slug);

  it('hides cardio machines and bar-dependent moves', () => {
    const slugs = names(bodyweight);
    for (const hidden of ['swimming', 'skierg', 'active-hang', 'pull-up', 'chin-up', 'dead-hang']) {
      expect(slugs).not.toContain(hidden);
    }
    expect(slugs).toContain('push-up');
    expect(slugs).toContain('running');
  });

  it('keeps bar moves and cardio machines for a full gym', () => {
    const slugs = names(commercial);
    expect(slugs).toContain('pull-up');
    expect(slugs).toContain('skierg');
  });

  it('sorts ready-made plans that fit the place first', () => {
    const sorted = sortProgramsForPlace(PROGRAM_TEMPLATES, bodyweight.equipment);
    expect(sorted[0].equipmentLabel).toBe('Bodyweight');
    expect(sorted).toHaveLength(PROGRAM_TEMPLATES.length);
  });
});
