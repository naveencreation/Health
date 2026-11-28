import { buildWeekBalance, WeekBalanceInput, WEEKLY_WEIGH_INS_TARGET } from '../weekBalance';

const base: WeekBalanceInput = {
  calorieHits: 4,
  elapsed: 5,
  proteinAvg: 62,
  proteinTarget: 100,
  waterAvg: 2400,
  waterGoal: 2500,
  stepAvg: 6400,
  stepGoal: 8000,
  weighInDays: 2,
  hasData: true,
};

describe('buildWeekBalance', () => {
  it('computes each axis as a goal ratio', () => {
    const { axes } = buildWeekBalance(base);
    const v = Object.fromEntries(axes.map(a => [a.id, a.value]));
    expect(v.calories).toBeCloseTo(0.8);
    expect(v.protein).toBeCloseTo(0.62);
    expect(v.water).toBeCloseTo(0.96);
    expect(v.steps).toBeCloseTo(0.8);
    expect(v.weighIns).toBeCloseTo(2 / 3);
  });

  it('clamps to 0-1 and survives zero denominators', () => {
    const { axes } = buildWeekBalance({
      ...base,
      proteinAvg: 300,
      elapsed: 0,
      stepGoal: 0,
      weighInDays: 9,
    });
    const v = Object.fromEntries(axes.map(a => [a.id, a.value]));
    expect(v.protein).toBe(1);
    expect(v.calories).toBe(0);
    expect(v.steps).toBe(0);
    expect(v.weighIns).toBe(1);
  });

  it('names the strongest and weakest axis', () => {
    const b = buildWeekBalance(base);
    expect(b.strongest.id).toBe('water');
    expect(b.weakest.id).toBe('protein');
  });

  it('passes hasData through', () => {
    expect(buildWeekBalance({ ...base, hasData: false }).hasData).toBe(false);
  });
});

describe('weigh-in axis', () => {
  it('fills at the weekly target and caps there', () => {
    const base = {
      calorieHits: 0,
      elapsed: 0,
      proteinAvg: 0,
      proteinTarget: 0,
      waterAvg: 0,
      waterGoal: 0,
      stepAvg: 0,
      stepGoal: 0,
      hasData: true,
    };
    const axis = (weighInDays: number) =>
      buildWeekBalance({ ...base, weighInDays }).axes.find(a => a.id === 'weighIns')!.value;
    expect(axis(0)).toBe(0);
    expect(axis(WEEKLY_WEIGH_INS_TARGET)).toBe(1);
    expect(axis(WEEKLY_WEIGH_INS_TARGET + 4)).toBe(1);
  });
});
