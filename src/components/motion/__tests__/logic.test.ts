import {
  clampWithLimit,
  confettiParticles,
  countUpValue,
  decelerate,
  diffDigits,
  indexFromOffset,
  indexFromValue,
  isSwipeLocked,
  repeatIntervalAt,
  repeatSchedule,
  shouldClaimSwipe,
  snapToStep,
  stepCount,
  stepValue,
  swipeOutcome,
  swipeProgress,
  valueFromIndex,
} from '../logic';

describe('snapToStep', () => {
  it('snaps to the nearest step', () => {
    expect(snapToStep(61.2, 2.5)).toBe(60);
    expect(snapToStep(61.4, 2.5)).toBe(62.5);
    expect(snapToStep(62, 2.5)).toBe(62.5);
  });
  it('anchors on min and clamps', () => {
    expect(snapToStep(41, 5, 40, 100)).toBe(40);
    expect(snapToStep(500, 5, 40, 100)).toBe(100);
    expect(snapToStep(-3, 5, 0, 100)).toBe(0);
  });
  it('keeps decimals free of float noise', () => {
    expect(snapToStep(0.30000000000000004, 0.1)).toBe(0.3);
  });
});

describe('clampWithLimit / stepValue', () => {
  it('reports limits', () => {
    expect(clampWithLimit(5, 0, 10)).toEqual({
      value: 5,
      atMin: false,
      atMax: false,
      limited: false,
    });
    expect(clampWithLimit(-1, 0, 10)).toMatchObject({ value: 0, atMin: true, limited: true });
    expect(clampWithLimit(11, 0, 10)).toMatchObject({ value: 10, atMax: true, limited: true });
  });
  it('flags a step into a limit', () => {
    expect(stepValue(10, 1, 0, 10)).toEqual({ value: 10, changed: false, hitLimit: true });
    expect(stepValue(9.5, 1, 0, 10)).toEqual({ value: 10, changed: true, hitLimit: true });
    expect(stepValue(5, 2.5, 0, 10)).toEqual({ value: 7.5, changed: true, hitLimit: false });
    expect(stepValue(0.1, 0.2, 0, 10).value).toBe(0.3);
  });
});

describe('detent maths', () => {
  it('converts between offsets, indices and values', () => {
    expect(stepCount(40, 100, 2.5)).toBe(25);
    expect(valueFromIndex(4, 40, 2.5)).toBe(50);
    expect(indexFromValue(50, 40, 100, 2.5)).toBe(4);
    expect(indexFromValue(999, 40, 100, 2.5)).toBe(24);
    expect(indexFromOffset(29, 14, 10)).toBe(2);
    expect(indexFromOffset(-30, 14, 10)).toBe(0);
    expect(indexFromOffset(9999, 14, 10)).toBe(9);
  });
});

describe('hold-to-repeat schedule', () => {
  it('starts at 120 ms and accelerates to 60 ms', () => {
    const s = repeatSchedule(12);
    expect(s[0]).toBe(120);
    expect(s[8]).toBe(60);
    expect(s[11]).toBe(60);
    for (let i = 1; i < s.length; i += 1) expect(s[i]).toBeLessThanOrEqual(s[i - 1]);
  });
  it('never goes below 60 ms', () => {
    expect(repeatIntervalAt(1000)).toBe(60);
    expect(repeatIntervalAt(-3)).toBe(120);
  });
});

describe('swipe decisions', () => {
  it('claims only clearly horizontal moves', () => {
    expect(shouldClaimSwipe(20, 5)).toBe(true);
    expect(shouldClaimSwipe(-20, 5)).toBe(true);
    expect(shouldClaimSwipe(8, 0)).toBe(false);
    expect(shouldClaimSwipe(12, 30)).toBe(false);
    expect(shouldClaimSwipe(12, 12)).toBe(false);
  });
  it('locks at 40% of the width', () => {
    expect(swipeProgress(-100, 200)).toBe(0.5);
    expect(isSwipeLocked(-79, 200)).toBe(false);
    expect(isSwipeLocked(-80, 200)).toBe(true);
    expect(swipeOutcome(-80, 200)).toBe('commit');
    expect(swipeOutcome(-40, 200)).toBe('cancel');
    expect(swipeProgress(10, 0)).toBe(0);
  });
});

describe('diffDigits', () => {
  it('marks only changed digits and rolls up on increase', () => {
    const d = diffDigits('59', '60');
    expect(d.map(x => x.changed)).toEqual([true, true]);
    expect(d[0]).toMatchObject({ char: '6', prev: '5', direction: 1 });
    const same = diffDigits('105', '106');
    expect(same.map(x => x.changed)).toEqual([false, false, true]);
  });
  it('rolls down on decrease', () => {
    expect(diffDigits('60', '59')[0].direction).toBe(-1);
  });
  it('aligns from the right and treats new leading digits as new slots', () => {
    const d = diffDigits('99', '100');
    expect(d).toHaveLength(3);
    expect(d[0]).toMatchObject({ char: '1', prev: null, changed: true });
    expect(d[2]).toMatchObject({ char: '0', prev: '9' });
  });
  it('handles formatted text', () => {
    const d = diffDigits('1:30', '1:25');
    expect(d[1].changed).toBe(false);
    expect(d[0].changed).toBe(false);
    expect(d[2]).toMatchObject({ char: '2', prev: '3', direction: -1 });
  });
});

describe('countUp / confetti', () => {
  it('eases from 0 to the target', () => {
    expect(decelerate(0)).toBe(0);
    expect(decelerate(1)).toBe(1);
    expect(decelerate(0.5)).toBeGreaterThan(0.5);
    expect(countUpValue(0, 700, 80)).toBe(0);
    expect(countUpValue(700, 700, 80)).toBe(80);
    expect(countUpValue(10, 0, 80)).toBe(80);
  });
  it('creates deterministic particles', () => {
    const a = confettiParticles(24, 5);
    expect(a).toHaveLength(24);
    expect(confettiParticles(24, 5)).toEqual(a);
    expect(new Set(a.map(p => p.colorIndex)).size).toBe(5);
  });
});
