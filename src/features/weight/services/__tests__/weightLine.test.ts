import {
  layoutWeightLine,
  positionsByDate,
  weightChange,
  weightPointsPerDay,
  weightPointsPerMonth,
} from '../weightLine';

const logs: any = {
  '2026-10-30': { weightKg: 94 },
  '2026-11-02': { weightKg: 92.8 },
  '2026-11-10': {
    weightEntries: [
      { weightKg: 92, loggedAt: '2026-11-10T07:00:00.000Z' },
      { weightKg: 91.7, loggedAt: '2026-11-10T20:00:00.000Z' },
    ],
  },
  '2026-11-28': { weightKg: 91.2 },
  '2026-12-02': { weightKg: 90.5 },
};

describe('weightPointsPerDay', () => {
  it('keeps the latest weigh-in of each day inside the range, oldest first', () => {
    const pts = weightPointsPerDay(logs, '2026-11-01', '2026-11-30', '2026-11-30');
    expect(pts).toEqual([
      { date: '2026-11-02', kg: 92.8 },
      { date: '2026-11-10', kg: 91.7 },
      { date: '2026-11-28', kg: 91.2 },
    ]);
  });
  it('never looks past today', () => {
    expect(weightPointsPerDay(logs, '2026-11-01', '2026-11-30', '2026-11-20')).toHaveLength(2);
  });
});

describe('weightPointsPerMonth', () => {
  it('takes the latest weigh-in of each month and leaves empty months null', () => {
    const m = weightPointsPerMonth(logs, 2026, '2026-12-13');
    expect(m[9]).toEqual({ date: '2026-10-30', kg: 94 });
    expect(m[10]).toEqual({ date: '2026-11-28', kg: 91.2 });
    expect(m[11]?.kg).toBe(90.5);
    expect(m[0]).toBeNull();
  });
});

describe('weightChange', () => {
  it('is last minus first, null under two points', () => {
    expect(weightChange([{ kg: 92.8 }, { kg: 91.7 }, { kg: 91.2 }])).toBe(-1.6);
    expect(weightChange([{ kg: 92.8 }])).toBeNull();
    expect(weightChange([])).toBeNull();
  });
});

describe('layoutWeightLine', () => {
  const geo = { x0: 12, x1: 298, yTop: 20, yBottom: 90 };
  it('matches the month design: 92.8 at the top, the 90 kg goal at the bottom', () => {
    const l = layoutWeightLine(
      [
        { pos: 0, value: 92.8 },
        { pos: 1, value: 91.2 },
      ],
      90,
      geo,
      90
    );
    expect(l.points[0]).toEqual({ x: 12, y: 20, value: 92.8 });
    expect(l.points[1].x).toBe(298);
    expect(l.points[1].y).toBeCloseTo(60, 0);
    expect(l.goalY).toBe(90);
    expect(l.linePath.startsWith('M12 20L298')).toBe(true);
    expect(l.areaPath.endsWith('L12 90Z')).toBe(true);
  });
  it('puts equal values in the middle and omits a missing goal', () => {
    const l = layoutWeightLine([{ pos: 0, value: 80 }, { pos: 1, value: 80 }], null, geo, 90);
    expect(l.goalY).toBeNull();
    expect(l.points[0].y).toBe(55);
  });
});

describe('positionsByDate', () => {
  it('spreads dates from the first to the last', () => {
    expect(positionsByDate(['2026-11-02', '2026-11-15', '2026-11-28'])).toEqual([0, 0.5, 1]);
    expect(positionsByDate(['2026-11-02'])).toEqual([0]);
    expect(positionsByDate([])).toEqual([]);
  });
});
