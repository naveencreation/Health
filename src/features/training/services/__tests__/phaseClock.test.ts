import { initClock, phaseProgress, skipClock, tickClock, PhaseSpec } from '../phaseClock';

const P: PhaseSpec[] = [{ durMs: 3000 }, { durMs: 2000 }, { durMs: 1000 }];

describe('phaseClock', () => {
  it('counts down inside a phase', () => {
    const s = tickClock(initClock(P), 1000, P);
    expect(s).toMatchObject({ index: 0, leftMs: 2000, elapsedMs: 1000, done: false });
    expect(phaseProgress(s, P)).toBeCloseTo(1 / 3);
  });
  it('carries leftovers across phases (catching up after a freeze)', () => {
    const s = tickClock(initClock(P), 4000, P);
    expect(s).toMatchObject({ index: 1, leftMs: 1000, done: false });
  });
  it('finishes after the last phase with exact elapsed', () => {
    const s = tickClock(initClock(P), 99000, P);
    expect(s.done).toBe(true);
    expect(s.elapsedMs).toBe(6000);
  });
  it('keeps counting up in an open phase', () => {
    const open: PhaseSpec[] = [{ durMs: 2000, open: true }];
    let s = tickClock(initClock(open), 2000, open);
    expect(s.done).toBe(false);
    expect(s.leftMs).toBe(0);
    s = tickClock(s, 1500, open);
    expect(s.extraMs).toBe(1500);
    expect(phaseProgress(s, open)).toBe(1);
    s = tickClock(initClock(open), 3500, open);
    expect(s.extraMs).toBe(1500);
  });
  it('skips forward and back, and past the end', () => {
    let s = skipClock(initClock(P), 1, P);
    expect(s).toMatchObject({ index: 1, leftMs: 2000 });
    s = skipClock(s, -1, P);
    expect(s.index).toBe(0);
    s = skipClock(skipClock(skipClock(initClock(P), 1, P), 1, P), 1, P);
    expect(s.done).toBe(true);
    expect(skipClock(initClock(P), -1, P).index).toBe(0);
  });
  it('ignores ticks when done or with no time', () => {
    const d = tickClock(initClock(P), 99000, P);
    expect(tickClock(d, 1000, P)).toBe(d);
    const i = initClock(P);
    expect(tickClock(i, 0, P)).toBe(i);
  });
});
