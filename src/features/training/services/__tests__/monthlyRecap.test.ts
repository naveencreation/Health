import { buildRecap, defaultRecapMonth, monthName, prevMonthKey } from '../monthlyRecap';
import { computeMedals } from '../medals';
import { makeSession } from '../__fixtures__/progressSessions';

const lookup = { 'bench-press': { primaryMuscle: 'chest' as const, secondaryMuscles: [] } };

describe('month helpers', () => {
  it('steps back across a year and names months', () => {
    expect(prevMonthKey('2026-01')).toBe('2025-12');
    expect(prevMonthKey('2026-12')).toBe('2026-11');
    expect(monthName('2026-12')).toBe('December');
  });
  it('shows last month in the first week when it had workouts', () => {
    const ss = [makeSession('2026-11-20')];
    expect(defaultRecapMonth(ss, '2026-12-03')).toBe('2026-11');
    expect(defaultRecapMonth(ss, '2026-12-15')).toBe('2026-12');
    expect(defaultRecapMonth([], '2026-12-03')).toBe('2026-12');
  });
});

describe('buildRecap', () => {
  const sessions = [
    makeSession('2026-11-10', { weightKg: 60, volume: 900 }),
    makeSession('2026-12-01', { weightKg: 60, volume: 1000, sec: 3000 }),
    makeSession('2026-12-02', { weightKg: 70, volume: 1400, sec: 4200 }),
    makeSession('2026-12-03', { weightKg: 72, volume: 800, exerciseId: 'newlift', hour: 7 }),
  ];
  const medals = computeMedals({ sessions, routines: [] });
  it('returns a single empty page for a month without workouts', () => {
    const r = buildRecap(sessions, '2026-09', lookup, medals);
    expect(r.pages).toEqual([{ t: 'empty' }]);
    expect(r.count).toBe(0);
  });
  it('builds the story pages for a populated month', () => {
    const r = buildRecap(sessions, '2026-12', lookup, medals);
    expect(r.count).toBe(3);
    expect(r.prevCount).toBe(1);
    expect(r.volumeKg).toBe(3200);
    const types = r.pages.map(p => p.t);
    expect(types[0]).toBe('hello');
    expect(types[types.length - 1]).toBe('share');
    expect(types).toEqual(
      expect.arrayContaining([
        'count',
        'time',
        'vol',
        'peak',
        'fresh',
        'lift',
        'muscle',
        'records',
        'habit',
      ])
    );
    const count = r.pages.find(p => p.t === 'count') as any;
    expect(count.longestRun).toBe(3);
    const peak = r.pages.find(p => p.t === 'peak') as any;
    expect(peak.date).toBe('2026-12-02');
    const rec = r.pages.find(p => p.t === 'records') as any;
    expect(rec.list[0].weightKg).toBe(70);
    const fresh = r.pages.find(p => p.t === 'fresh') as any;
    expect(fresh.names).toHaveLength(1);
  });
});
