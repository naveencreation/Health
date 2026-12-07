import { buildWorkoutCard } from '../cardBuilders';

describe('buildWorkoutCard', () => {
  it('validates, clamps sets/rest/count, and builds a workout card proposal', () => {
    const rawExercises = Array.from({ length: 14 }, (_, i) => ({
      exerciseId: `bench-press-${i}`,
      name: `Lift ${i}`,
      sets: 99,
      reps: '8-10',
      restSec: 999,
    }));

    const card = buildWorkoutCard({
      title: 'Upper Body Strength',
      estMinutes: 999,
      exercises: rawExercises,
    });

    expect(card).not.toBeNull();
    expect(card?.type).toBe('workout');
    if (card?.type === 'workout') {
      expect(card.data.estMinutes).toBe(180);
      expect(card.data.exercises).toHaveLength(10);
      expect(card.data.exercises[0].sets).toBe(8);
      expect(card.data.exercises[0].restSec).toBe(300);
    }
  });

  it('drops empty workout proposals', () => {
    expect(buildWorkoutCard({ title: 'Empty', exercises: [] })).toBeNull();
  });
});

describe('buildWorkoutCard catalogue resolution', () => {
  const { registerExerciseCatalogue } = require('../exerciseResolver');

  beforeAll(() => {
    registerExerciseCatalogue([
      {
        id: 'bench-press',
        slug: 'bench-press',
        name: 'Barbell Bench Press',
        aliases: ['flat bench'],
      },
      { id: 'cx_1', slug: 'my-curl', name: 'My Curl' },
    ]);
  });
  afterAll(() => registerExerciseCatalogue([]));

  it('resolves by id, slug, exact name and alias, and drops unknown exercises', () => {
    const card = buildWorkoutCard({
      exercises: [
        { exerciseId: 'bench-press', name: 'x' },
        { name: 'Barbell Bench Press' },
        { name: 'Flat Bench' },
        { slug: 'my-curl' },
        { exerciseId: 'made-up-lift', name: 'Made Up Lift' },
      ],
    });
    expect(card?.type).toBe('workout');
    if (card?.type === 'workout') {
      expect(card.data.exercises.map(e => e.exerciseId)).toEqual([
        'bench-press',
        'bench-press',
        'bench-press',
        'cx_1',
      ]);
      expect(card.data.exercises[0].name).toBe('Barbell Bench Press');
    }
  });

  it('returns null when nothing resolves', () => {
    expect(buildWorkoutCard({ exercises: [{ exerciseId: 'nope', name: 'Nope' }] })).toBeNull();
  });
});
