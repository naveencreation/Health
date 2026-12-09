import {
  breathStepAt,
  coldMin,
  dayMin,
  entryDetail,
  entryFromRun,
  heatMin,
  minutesLabel,
  recoveryPhases,
  recoveryWeek,
  weekStartOf,
} from '../recoveryMath';
import type { RecoveryEntry } from '../trainingLocal';

const sauna: RecoveryEntry = {
  id: 'a',
  kind: 'sauna',
  date: '2026-11-17',
  heat: 10,
  rounds: 2,
  tempC: 80,
  feel: 4,
};
const contrast: RecoveryEntry = {
  id: 'b',
  kind: 'contrast',
  date: '2026-11-16',
  heat: 3,
  cold: 2,
  rounds: 3,
};

describe('recoveryMath', () => {
  it('sums heat and cold minutes', () => {
    expect(heatMin(sauna)).toBe(20);
    expect(coldMin(contrast)).toBe(6);
    expect(dayMin({ id: 'c', kind: 'breath', date: '2026-11-17', min: 5 })).toBe(5);
    expect(coldMin({ id: 'd', kind: 'cold', date: '2026-11-17', cold: 2.5 })).toBe(2.5);
  });
  it('finds the Monday of a week', () => {
    expect(weekStartOf('2026-11-17')).toBe('2026-11-16'); // Tuesday
    expect(weekStartOf('2026-11-22')).toBe('2026-11-16'); // Sunday
    expect(weekStartOf('2026-11-16')).toBe('2026-11-16');
  });
  it('totals the week', () => {
    const w = recoveryWeek(
      [sauna, contrast, { id: 'old', kind: 'cold', date: '2026-10-01', cold: 4 }],
      '2026-11-17'
    );
    expect(w.heat).toBe(29);
    expect(w.cold).toBe(6);
    expect(w.days[0]).toBe(15); // Monday: contrast 9 heat + 6 cold
    expect(w.days[1]).toBe(20);
    expect(w.longestColdMin).toBe(4);
  });
  it('describes entries and converts temperature', () => {
    expect(entryDetail(sauna, false)).toBe('10 min · 80 °C · 2 rounds · 4/5');
    expect(entryDetail(sauna, true)).toContain('176 °F');
    expect(minutesLabel(2.5)).toBe('2:30');
  });
  it('builds timer phases per kind', () => {
    expect(
      recoveryPhases({ kind: 'sauna', heat: 10, rest: 5, cold: 0, rounds: 2 }).map(p => p.kind)
    ).toEqual(['heat', 'rest', 'heat']);
    expect(
      recoveryPhases({ kind: 'contrast', heat: 3, rest: 0, cold: 2, rounds: 2 }).map(p => p.kind)
    ).toEqual(['heat', 'cold', 'heat', 'cold']);
    const cold = recoveryPhases({ kind: 'cold', heat: 0, rest: 0, cold: 2, rounds: 1 });
    expect(cold).toEqual([{ kind: 'cold', durSec: 120, round: 0, open: true }]);
  });
  it('turns a run into an entry, and drops one under 10 s', () => {
    const setup = { kind: 'sauna' as const, heat: 10, rest: 5, cold: 0, rounds: 2 };
    const ph = recoveryPhases(setup);
    expect(entryFromRun(setup, ph, 0, 590, 0, 5, '2026-11-17', 'x')).toBeNull();
    const e = entryFromRun(setup, ph, 2, 0, 0, 1500, '2026-11-17', 'x');
    expect(e).toMatchObject({ kind: 'sauna', heat: 10, rounds: 2, rest: 5, feel: 3 });
    const coldSetup = { kind: 'cold' as const, heat: 0, rest: 0, cold: 2, rounds: 1 };
    const c = entryFromRun(coldSetup, recoveryPhases(coldSetup), 0, 0, 30, 150, '2026-11-17', 'y');
    expect(c?.cold).toBe(2.5);
  });
  it('records only what was done on an early stop', () => {
    const sauna3 = { kind: 'sauna' as const, heat: 10, rest: 5, cold: 0, rounds: 3 };
    // stopped 4 min into the second heat round (phase index 2), 6 min left
    const s = entryFromRun(sauna3, recoveryPhases(sauna3), 2, 360, 0, 840, '2026-11-17', 's');
    expect(s).toMatchObject({ kind: 'sauna', rounds: 2, heat: 7, rest: 5 });
    const con = { kind: 'contrast' as const, heat: 4, rest: 0, cold: 3, rounds: 3 };
    // round 1 complete, then 1 min into round 2 heat (phase index 2), 3 min left
    const c = entryFromRun(con, recoveryPhases(con), 2, 180, 0, 600, '2026-11-17', 'c');
    expect(c).toMatchObject({ kind: 'contrast', rounds: 2, heat: 3, cold: 3 });
    // stopped during the first heat phase: no cold done
    const c0 = entryFromRun(con, recoveryPhases(con), 0, 100, 0, 140, '2026-11-17', 'd');
    expect(c0).toMatchObject({ rounds: 1, cold: 0 });
  });
  it('walks through a breathing pattern', () => {
    expect(breathStepAt('Box', 0).step.word).toBe('Breathe in');
    expect(breathStepAt('Box', 5).index).toBe(1);
    expect(breathStepAt('Box', 16).index).toBe(0); // cycle repeats
    expect(breathStepAt('Relax', 11).step.word).toBe('Breathe out');
  });
});
