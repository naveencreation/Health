import { buildWeekBalance, WeekBalanceInput, WEEKLY_WEIGH_INS_TARGET } from '../weekBalance';

const base: WeekBalanceInput = {
  calorieHits: 4,
  calorieLogged: 5,
  proteinAvg: 62,
  proteinTarget: 100,
  waterAvg: 2400,
  waterGoal: 2500,
  stepHits: 2,
  stepLogged: 4,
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
    expect(v.steps).toBeCloseTo(0.5);
    expect(v.weighIns).toBeCloseTo(2 / 3);
  });

  it('clamps to 0-1 and survives zero denominators', () => {
    const { axes } = buildWeekBalance({
      ...base,
      proteinAvg: 300,
      calorieLogged: 0,
      stepLogged: 0,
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
    expect(b.weakest.id).toBe('steps');
  });

  it('passes hasData through', () => {
    expect(buildWeekBalance({ ...base, hasData: false }).hasData).toBe(false);
  });
});

describe('weigh-in axis', () => {
  it('fills at the weekly target and caps there', () => {
    const base = {
      calorieHits: 0,
      calorieLogged: 0,
      proteinAvg: 0,
      proteinTarget: 0,
      waterAvg: 0,
      waterGoal: 0,
      stepHits: 0,
      stepLogged: 0,
      hasData: true,
    };
    const axis = (weighInDays: number) =>
      buildWeekBalance({ ...base, weighInDays }).axes.find(a => a.id === 'weighIns')!.value;
    expect(axis(0)).toBe(0);
    expect(axis(WEEKLY_WEIGH_INS_TARGET)).toBe(1);
    expect(axis(WEEKLY_WEIGH_INS_TARGET + 4)).toBe(1);
  });
});

describe('filledAxes', () => {
  it('counts axes above zero so the UI can fall back from the radar', () => {
    const empty = {
      calorieHits: 0,
      calorieLogged: 0,
      proteinAvg: 0,
      proteinTarget: 100,
      waterAvg: 0,
      waterGoal: 2500,
      stepHits: 0,
      stepLogged: 0,
      weighInDays: 0,
      hasData: true,
    };
    expect(buildWeekBalance(empty).filledAxes).toBe(0);
    expect(buildWeekBalance({ ...empty, waterAvg: 500, weighInDays: 1 }).filledAxes).toBe(2);
  });

  it('scores steps by days on goal over logged days, like the Steps details', () => {
    const b = buildWeekBalance({
      calorieHits: 0,
      calorieLogged: 0,
      proteinAvg: 0,
      proteinTarget: 0,
      waterAvg: 0,
      waterGoal: 0,
      stepHits: 2,
      stepLogged: 4,
      weighInDays: 0,
      hasData: true,
    });
    expect(b.axes.find(a => a.id === 'steps')!.value).toBe(0.5);
  });
});
