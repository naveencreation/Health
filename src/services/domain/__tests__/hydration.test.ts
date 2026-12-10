import { countsTowardWater, effectiveWaterMl, getHydrationFactor } from '../hydration';

describe('hydration domain', () => {
  it('counts alcohol for 0 and other drinks fully', () => {
    ['beer', 'wine', 'Liquor'].forEach(id => {
      expect(getHydrationFactor(id)).toBe(0);
      expect(countsTowardWater(id)).toBe(false);
    });
    ['water', 'coffee', 'tea', 'nope', undefined].forEach(id => {
      expect(getHydrationFactor(id)).toBe(1);
      expect(countsTowardWater(id)).toBe(true);
    });
  });

  it('excludes alcohol but keeps untracked water', () => {
    expect(
      effectiveWaterMl({
        waterMl: 1100,
        waterEntries: [
          { amountMl: 300, beverageType: 'beer' },
          { amountMl: 500, beverageType: 'coffee' },
        ],
      })
    ).toBe(800);
    expect(effectiveWaterMl({ waterMl: 600, waterEntries: [] })).toBe(600);
    expect(effectiveWaterMl({ waterMl: 250 })).toBe(250);
    expect(effectiveWaterMl(undefined)).toBe(0);
  });
});
