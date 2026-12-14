import { buildPeriodReflection, type HabitStat } from '../periodReflection';

const none: HabitStat = { ratio: null, logged: 0 };
const habits = (o: Partial<Record<'steps' | 'water' | 'calories' | 'training', HabitStat>>) => ({
  steps: none,
  water: none,
  calories: none,
  training: none,
  ...o,
});

describe('buildPeriodReflection', () => {
  it('says to log more when fewer than 2 buckets are logged', () => {
    const r = buildPeriodReflection({
      period: 'week',
      habits: habits({ steps: { ratio: 1, logged: 1 } }),
    });
    expect(r.headline).toBe('Every week is a fresh start.');
    expect(r.body).toBe('Log a few days to see which habits are working for you.');
  });

  it('picks a strong headline at ratio 0.7 or more', () => {
    const r = buildPeriodReflection({
      period: 'week',
      habits: habits({ water: { ratio: 0.7, logged: 10 }, steps: { ratio: 0.5, logged: 10 } }),
    });
    expect(r.headline).toBe('A strong, steady week.');
    expect(r.body).toMatch(/^Hydration is your strongest/);
  });

  it('words the month from the design and puts it in the past for an older month', () => {
    const input = {
      period: 'month' as const,
      habits: habits({ steps: { ratio: 0.8, logged: 12 } }),
    };
    expect(buildPeriodReflection(input)).toEqual({
      headline: 'Good things grow with time.',
      body: 'Movement has been your most consistent recorded habit this month.',
    });
    expect(buildPeriodReflection({ ...input, isCurrent: false }).body).toBe(
      'Movement was your most consistent recorded habit that month.'
    );
    const low = buildPeriodReflection({
      period: 'month',
      habits: habits({ water: { ratio: 0.1, logged: 5 } }),
    });
    expect(low.headline).toBe('Every month is a fresh start.');
    expect(low.body).toMatch(/^Hydration has been/);
  });

  it('words the year from the design', () => {
    const r = buildPeriodReflection({
      period: 'year',
      habits: habits({ steps: { ratio: 0.6, logged: 200 } }),
    });
    expect(r).toEqual({
      headline: "Look how far you've come.",
      body: 'Movement became a more consistent part of your recorded routine as the year progressed.',
    });
  });

  it('keeps the not-enough-data copy for month and year', () => {
    expect(buildPeriodReflection({ period: 'month', habits: habits({}) }).headline).toBe(
      'Every month is a fresh start.'
    );
  });

  it('picks the middle and low headlines', () => {
    const mid = buildPeriodReflection({
      period: 'week',
      habits: habits({ steps: { ratio: 0.5, logged: 4 } }),
    });
    expect(mid.headline).toBe('Small steps, meaningful progress.');
    expect(mid.body).toMatch(/^Movement is/);
    const low = buildPeriodReflection({
      period: 'week',
      habits: habits({ calories: { ratio: 0.1, logged: 4 } }),
    });
    expect(low.headline).toBe('Every week is a fresh start.');
    expect(low.body).toMatch(/^Eating in your zone is/);
  });

  it('breaks ties steps > water > calories > training', () => {
    const tie = { ratio: 0.5, logged: 3 };
    expect(
      buildPeriodReflection({
        period: 'week',
        habits: habits({ training: tie, calories: tie, water: tie }),
      }).body
    ).toMatch(/^Hydration/);
    expect(
      buildPeriodReflection({ period: 'week', habits: habits({ training: tie, calories: tie }) })
        .body
    ).toMatch(/^Eating/);
    expect(
      buildPeriodReflection({ period: 'week', habits: habits({ training: tie, steps: tie }) }).body
    ).toMatch(/^Movement/);
  });

  describe('saved (offline) variant', () => {
    it('reads the week in the past tense, keeping the headline', () => {
      const r = buildPeriodReflection({
        period: 'week',
        saved: true,
        habits: habits({ steps: { ratio: 0.5, logged: 4 } }),
      });
      expect(r.headline).toBe('Small steps, meaningful progress.');
      expect(r.body).toBe(
        'Movement was your strongest recorded habit in your last saved overview.'
      );
    });

    it('reads the month in the past tense', () => {
      const r = buildPeriodReflection({
        period: 'month',
        saved: true,
        habits: habits({ water: { ratio: 0.9, logged: 10 } }),
      });
      expect(r.body).toBe(
        'Hydration was your most consistent recorded habit in your last saved overview.'
      );
    });

    it('keeps the year copy, which is already past tense', () => {
      const r = buildPeriodReflection({
        period: 'year',
        saved: true,
        habits: habits({ water: { ratio: 0.9, logged: 10 } }),
      });
      expect(r.body).toMatch(/^Hydration became a more consistent part/);
    });

    it('keeps the fresh-start copy when there is too little to read', () => {
      const r = buildPeriodReflection({ period: 'week', saved: true, habits: habits({}) });
      expect(r.body).toBe('Log a few days to see which habits are working for you.');
    });
  });
});
