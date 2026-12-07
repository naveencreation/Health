import { calculateWarmupRamp } from '../warmupCalculator';

describe('warmupCalculator', () => {
  const gym = {
    barKg: 20,
    platesPairs: { '25': 4, '20': 4, '15': 2, '10': 4, '5': 4, '2.5': 4, '1.25': 4 },
  };

  it('builds the 40/60/80/90% loadable ramp', () => {
    const ramp = calculateWarmupRamp(100, gym);
    expect(ramp).toEqual([
      { pct: 40, weightKg: 40, reps: 10 },
      { pct: 60, weightKg: 60, reps: 5 },
      { pct: 80, weightKg: 80, reps: 3 },
      { pct: 90, weightKg: 90, reps: 1 },
    ]);
  });

  it('skips duplicate floor entries when working weight is close to the bar weight', () => {
    expect(calculateWarmupRamp(20, gym)).toEqual([]);
    const light = calculateWarmupRamp(30, gym);
    expect(light.every(r => r.weightKg >= 20 && r.weightKg < 30)).toBe(true);
    // Bar weight (20 kg) appears at most once
    expect(light.filter(r => r.weightKg === 20).length).toBeLessThanOrEqual(1);
  });
});
