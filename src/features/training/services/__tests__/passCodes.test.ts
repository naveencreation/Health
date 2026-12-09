import {
  code39Runs,
  ean13CheckDigit,
  ean13Modules,
  isValidCode39,
  isValidEan13,
  isValidPassCode,
  modulesToRuns,
  normalizeEan13,
} from '../passCodes';

describe('passCodes', () => {
  it('computes the EAN-13 check digit', () => {
    expect(ean13CheckDigit('400638133393')).toBe(1);
    expect(normalizeEan13('400638133393')).toBe('4006381333931');
  });
  it('validates EAN-13', () => {
    expect(isValidEan13('4006381333931')).toBe(true);
    expect(isValidEan13('4006381333932')).toBe(false);
    expect(isValidEan13('400638133393')).toBe(true);
    expect(isValidEan13('abc')).toBe(false);
  });
  it('encodes EAN-13 as 95 modules with guards', () => {
    const m = ean13Modules('4006381333931');
    expect(m).toHaveLength(95);
    expect(m.startsWith('101')).toBe(true);
    expect(m.endsWith('101')).toBe(true);
    expect(m.slice(45, 50)).toBe('01010');
  });
  it('merges modules into runs', () => {
    expect(modulesToRuns('11001')).toEqual([
      { bar: true, width: 2 },
      { bar: false, width: 2 },
      { bar: true, width: 1 },
    ]);
  });
  it('validates and encodes Code 39', () => {
    expect(isValidCode39('CPF-208841')).toBe(true);
    expect(isValidCode39('abc_1')).toBe(false);
    expect(isValidCode39('')).toBe(false);
    const runs = code39Runs('A1');
    // 4 characters (* A 1 *): 9 elements each plus 3 gaps
    expect(runs).toHaveLength(4 * 9 + 3);
    expect(runs[0]).toEqual({ bar: true, width: 1 });
  });
  it('validates by pass type', () => {
    expect(isValidPassCode('Photo', '')).toBe(true);
    expect(isValidPassCode('EAN-13', '123')).toBe(false);
    expect(isValidPassCode('Code 39', 'GYM 12')).toBe(true);
  });
});
