import type { DailyLog, StepLogEntry } from '@/types';
import { isDeletableStepEntry, stepHistoryDays, stepRowsForDay } from '../stepHistory';

const entry = (id: string, steps: number, source?: StepLogEntry['source']): StepLogEntry => ({
  id,
  steps,
  durationMinutes: 10,
  caloriesBurned: 20,
  distanceKm: 0.5,
  loggedAt: '2026-11-10T10:00:00.000Z',
  source,
});

const day = (date: string, steps: number, stepEntries?: StepLogEntry[]): DailyLog => ({
  date,
  meals: [],
  waterMl: 0,
  activities: [],
  steps,
  stepEntries,
});

describe('stepRowsForDay', () => {
  test('stored entries win', () => {
    const rows = stepRowsForDay('2026-11-10', day('2026-11-10', 900, [entry('a', 900, 'manual')]));
    expect(rows.map(r => r.id)).toEqual(['a']);
  });

  test('a total without entries is split into derived sessions that add up', () => {
    const rows = stepRowsForDay('2026-11-10', day('2026-11-10', 3000));
    expect(rows.length).toBeGreaterThan(1);
    expect(rows.every(r => r.id.startsWith('synth_2026-11-10_'))).toBe(true);
    expect(rows.reduce((sum, r) => sum + r.steps, 0)).toBe(3000);
  });

  test('an empty day has no rows', () => {
    expect(stepRowsForDay('2026-11-10', undefined)).toEqual([]);
    expect(stepRowsForDay('2026-11-10', day('2026-11-10', 0))).toEqual([]);
  });
});

describe('isDeletableStepEntry', () => {
  test('Health Connect rows belong to the sync; the rest can be deleted', () => {
    expect(isDeletableStepEntry(entry('a', 1, 'health_connect'))).toBe(false);
    expect(isDeletableStepEntry(entry('a', 1, 'manual'))).toBe(true);
    expect(isDeletableStepEntry(entry('a', 1, 'synthetic'))).toBe(true);
    expect(isDeletableStepEntry(entry('a', 1))).toBe(true);
  });
});

describe('stepHistoryDays', () => {
  test('newest first with session totals; empty days are left out', () => {
    const logs = {
      '2026-11-08': day('2026-11-08', 0),
      '2026-11-09': day('2026-11-09', 300, [entry('a', 100, 'manual'), entry('b', 200, 'manual')]),
      '2026-11-10': day('2026-11-10', 1000, [entry('c', 1000, 'manual')]),
    };
    const days = stepHistoryDays(logs, '2026-11-11');
    expect(days.map(d => d.dateStr)).toEqual(['2026-11-10', '2026-11-09']);
    expect(days[1]).toMatchObject({ totalSteps: 300, totalTime: 20, totalCalories: 40 });
  });
});

describe('unitemisedSteps', () => {
  const { unitemisedSteps } = require('../stepHistory');
  const entry = (steps: number) => ({
    id: `e${steps}`,
    steps,
    durationMinutes: 1,
    caloriesBurned: 1,
    distanceKm: 0.1,
    loggedAt: '2026-12-01T08:00:00.000Z',
  });

  it('is the part of the total no session accounts for', () => {
    expect(unitemisedSteps({ steps: 4385, stepEntries: [entry(2000), entry(894)] })).toBe(1491);
  });

  it('is zero without sessions, when they add up, or when they exceed the total', () => {
    expect(unitemisedSteps(undefined)).toBe(0);
    expect(unitemisedSteps({ steps: 500, stepEntries: [] })).toBe(0);
    expect(unitemisedSteps({ steps: 300, stepEntries: [entry(300)] })).toBe(0);
    expect(unitemisedSteps({ steps: 100, stepEntries: [entry(300)] })).toBe(0);
  });
});
