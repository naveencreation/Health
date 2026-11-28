import {
  CUP_PRESETS_ML,
  DEFAULT_CUP_PREF,
  isValidCustomCup,
  parseCupPref,
  parseCustomPresets,
  withCustomPreset,
} from '../hydrationPrefs';

describe('parseCupPref', () => {
  test('defaults to 300 mL of water', () => {
    expect(parseCupPref(null)).toEqual({ sizeMl: 300, beverage: 'water' });
    expect(DEFAULT_CUP_PREF.sizeMl).toBe(300);
  });

  test('reads a stored choice', () => {
    expect(parseCupPref(JSON.stringify({ size: 450, beverage: 'tea' }))).toEqual({
      sizeMl: 450,
      beverage: 'tea',
    });
  });

  test('falls back per field for bad values and for corrupt JSON', () => {
    expect(parseCupPref(JSON.stringify({ size: -5, beverage: 'nonsense' }))).toEqual(
      DEFAULT_CUP_PREF
    );
    expect(parseCupPref('{not json')).toEqual(DEFAULT_CUP_PREF);
  });
});

describe('custom presets', () => {
  test('parse keeps only sizes in range', () => {
    expect(parseCustomPresets(JSON.stringify([10, 450, 'x', 4000, 700]))).toEqual([450, 700]);
    expect(parseCustomPresets('oops')).toEqual([]);
    expect(parseCustomPresets(null)).toEqual([]);
  });

  test('withCustomPreset adds new sizes sorted and ignores known ones', () => {
    expect(withCustomPreset([450], 700)).toEqual([450, 700]);
    expect(withCustomPreset([450], 420)).toEqual([420, 450]);
    const saved = [450];
    expect(withCustomPreset(saved, 450)).toBe(saved);
    expect(withCustomPreset(saved, 350)).toBe(saved);
    expect(CUP_PRESETS_ML).toContain(350);
  });

  test('isValidCustomCup bounds', () => {
    expect(isValidCustomCup(49)).toBe(false);
    expect(isValidCustomCup(50)).toBe(true);
    expect(isValidCustomCup(3000)).toBe(true);
    expect(isValidCustomCup(3001)).toBe(false);
    expect(isValidCustomCup(NaN)).toBe(false);
  });
});
