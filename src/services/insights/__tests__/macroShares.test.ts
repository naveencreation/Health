import { macroShares } from '../macroShares';

describe('macroShares', () => {
  it('splits energy with Atwater factors', () => {
    const s = macroShares({ protein: 50, carbs: 100, fat: 20 });
    expect(s).not.toBeNull();
    // 200 + 400 + 180 kcal
    expect(s!.totalKcal).toBe(780);
    expect(s!.protein.kcal).toBe(200);
    expect(s!.carbs.share).toBeCloseTo(400 / 780);
    expect(s!.fat.grams).toBe(20);
    expect(s!.protein.share + s!.carbs.share + s!.fat.share).toBeCloseTo(1);
  });

  it('returns null when there are no macros', () => {
    expect(macroShares({ protein: 0, carbs: 0, fat: 0 })).toBeNull();
    expect(macroShares(null)).toBeNull();
    expect(macroShares(undefined)).toBeNull();
  });

  it('ignores negative values', () => {
    const s = macroShares({ protein: -5, carbs: 10, fat: 0 });
    expect(s!.protein.share).toBe(0);
    expect(s!.carbs.share).toBe(1);
  });
});
