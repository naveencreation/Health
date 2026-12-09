import {
  autoRange,
  computePace,
  dailyWeighIns,
  goalGap,
  inRange,
  leastSquares,
  summariseTrend,
  weeklyAverages,
} from '../bodyweightStats';

const row = (date: string, weightKg: number, loggedAt?: string) => ({ date, weightKg, loggedAt });

describe('dailyWeighIns', () => {
  it('keeps the latest weigh-in of each day, oldest first, and drops zeros', () => {
    const out = dailyWeighIns([
      row('2026-12-02', 80, '2026-12-02T20:00:00Z'),
      row('2026-12-02', 79, '2026-12-02T07:00:00Z'),
      row('2026-12-01', 81),
      row('2026-12-03', 0),
    ]);
    expect(out).toEqual([
      { date: '2026-12-01', kg: 81, note: undefined },
      { date: '2026-12-02', kg: 80, note: undefined },
    ]);
  });
});

describe('ranges', () => {
  const list = [{ date: '2026-09-01' }, { date: '2026-11-20' }, { date: '2026-12-05' }];
  it('filters by window and widens until 3 points', () => {
    expect(inRange(list, '30D', '2026-12-09')).toHaveLength(2);
    const r = autoRange(list, '30D', '2026-12-09');
    expect(r.range).toBe('1Y');
    expect(r.list).toHaveLength(3);
    expect(autoRange(list, '30D', '2028-06-01').range).toBe('All');
  });
});

describe('least squares', () => {
  it('fits a line', () => {
    const f = leastSquares([
      { x: 0, y: 1 },
      { x: 1, y: 3 },
      { x: 2, y: 5 },
    ]);
    expect(f.m).toBeCloseTo(2);
    expect(f.b).toBeCloseTo(1);
  });
});

describe('pace', () => {
  const mk = (kgs: number[], start = '2026-11-20') =>
    kgs.map((kg, i) => ({
      date: new Date(new Date(`${start}T00:00:00`).getTime() + i * 3 * 86400000)
        .toISOString()
        .slice(0, 10),
      kg,
    }));
  it('needs 3 entries spanning a week', () => {
    expect(computePace(mk([80, 79.8]), '2026-12-09', 75, 'auto')).toBeNull();
    expect(computePace(mk([80, 79.9, 79.8]), '2026-12-09', 75, 'auto')).toBeNull();
  });
  it('judges a loss against the lose range', () => {
    const p = computePace(mk([80, 79.75, 79.5, 79.25, 79]), '2026-12-09', 75, 'auto')!;
    expect(p.aim).toBe('lose');
    expect(p.perWeekKg).toBeCloseTo(-0.583, 2);
    expect(p.text).toBe('On pace');
    expect(p.tone).toBe('good');
  });
  it('flags going the other way and holds', () => {
    expect(computePace(mk([78, 78.4, 78.8, 79.2, 79.6]), '2026-12-09', 75, 'lose')!.text).toBe(
      'Going the other way'
    );
    expect(computePace(mk([80, 80, 80.05, 80, 80]), '2026-12-09', 80, 'auto')!.text).toBe(
      'On pace'
    );
  });
});

describe('weekly averages', () => {
  it('averages per Monday-start week and leaves empty weeks null', () => {
    const w = weeklyAverages(
      [
        { date: '2026-12-07', kg: 80 },
        { date: '2026-12-08', kg: 82 },
      ],
      '2026-12-09',
      3
    );
    expect(w.map(x => x.kg)).toEqual([null, null, 81]);
    expect(w[2].date).toBe('2026-12-07');
  });
});

describe('summariseTrend', () => {
  it('says steady under 2 percent of the mean', () => {
    const t = summariseTrend([
      { date: '2026-12-01', v: 80 },
      { date: '2026-12-05', v: 80.1 },
      { date: '2026-12-09', v: 80 },
    ]);
    expect(t.sentence).toBe('Steady over this period');
  });
  it('says up or down about X a week, then a month for long spans', () => {
    const down = summariseTrend(
      [
        { date: '2026-12-01', v: 82 },
        { date: '2026-12-05', v: 81 },
        { date: '2026-12-09', v: 80 },
      ],
      'kg'
    );
    expect(down.sentence).toBe('Down about 1.8 kg a week');
    const up = summariseTrend([
      { date: '2026-01-01', v: 70 },
      { date: '2026-02-15', v: 73 },
      { date: '2026-04-01', v: 76 },
    ]);
    expect(up.sentence).toMatch(/^Up about .* a month$/);
  });
  it('asks for more entries with fewer than 3', () => {
    expect(summariseTrend([{ date: '2026-12-01', v: 80 }]).sentence).toMatch(/couple more times/);
    expect(summariseTrend([]).highest).toBe(0);
  });
});

describe('goalGap', () => {
  it('reports reached, lose and gain', () => {
    expect(goalGap(80.1, 80).kind).toBe('reached');
    expect(goalGap(85, 80)).toEqual({ kind: 'lose', kg: 5 });
    expect(goalGap(75, 80)).toEqual({ kind: 'gain', kg: 5 });
  });
});
