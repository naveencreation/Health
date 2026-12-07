import { calculateBarbellPlates } from '../plateCalculator';

describe('plateCalculator', () => {
  const fullGym = {
    barKg: 20,
    platesPairs: { '25': 4, '20': 4, '15': 2, '10': 4, '5': 4, '2.5': 4, '1.25': 4 },
  };

  it('solves exact plate combinations respecting pair inventory', () => {
    const res = calculateBarbellPlates(102.5, fullGym);
    expect(res.exact).toBe(true);
    expect(res.loadedKg).toBe(102.5);
    expect(res.perSide.map(p => p.kg)).toEqual([25, 15, 1.25]);
  });

  it('reports closest lower and higher weights when stock cannot match exact target', () => {
    const homeGym = {
      barKg: 20,
      platesPairs: { '10': 1, '5': 1 }, // max 50 kg total
    };
    const res = calculateBarbellPlates(47.5, homeGym);
    expect(res.exact).toBe(false);
    expect(res.nearestLowerKg).toBe(40);
    expect(res.nearestHigherKg).toBe(50);
  });
});
