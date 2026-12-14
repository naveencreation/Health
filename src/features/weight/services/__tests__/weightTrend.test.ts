import { weightTrendPoints, smoothPath, daysBetween } from '../weightTrend';

const e = (id: string, weightKg: number, loggedAt: string) => ({ id, weightKg, loggedAt });

describe('weightTrendPoints', () => {
  test('empty and null logs give no points', () => {
    expect(weightTrendPoints({}, '2026-10-10')).toEqual([]);
    expect(weightTrendPoints(null, '2026-10-10')).toEqual([]);
  });

  test('orders oldest to newest', () => {
    const logs: any = {
      '2026-10-05': { weightKg: 88 },
      '2026-10-01': { weightKg: 90 },
      '2026-10-03': { weightKg: 89 },
    };
    expect(weightTrendPoints(logs, '2026-10-10').map(p => p.date)).toEqual([
      '2026-10-01',
      '2026-10-03',
      '2026-10-05',
    ]);
  });

  test('keeps the latest weigh-in of each day', () => {
    const logs: any = {
      '2026-10-05': {
        weightEntries: [e('a', 88, '2026-10-05T07:00:00Z'), e('b', 87.5, '2026-10-05T20:00:00Z')],
      },
    };
    expect(weightTrendPoints(logs, '2026-10-10')).toEqual([{ date: '2026-10-05', kg: 87.5 }]);
  });

  test('ignores future days and applies maxDays', () => {
    const logs: any = {
      '2026-07-01': { weightKg: 95 },
      '2026-10-01': { weightKg: 90 },
      '2026-10-10': { weightKg: 89 },
      '2026-10-20': { weightKg: 50 },
    };
    expect(weightTrendPoints(logs, '2026-10-10', 90).map(p => p.date)).toEqual([
      '2026-10-01',
      '2026-10-10',
    ]);
    expect(weightTrendPoints(logs, '2026-10-10', 1).map(p => p.date)).toEqual(['2026-10-10']);
  });

  test('maxPoints keeps the newest', () => {
    const logs: any = {};
    for (let d = 1; d <= 9; d++) logs[`2026-10-0${d}`] = { weightKg: 90 - d };
    const pts = weightTrendPoints(logs, '2026-10-09', 90, 3);
    expect(pts.map(p => p.date)).toEqual(['2026-10-07', '2026-10-08', '2026-10-09']);
  });
});

describe('daysBetween', () => {
  test('counts whole days', () => {
    expect(daysBetween('2026-10-01', '2026-10-04')).toBe(3);
    expect(daysBetween('2026-10-30', '2026-11-02')).toBe(3);
  });
});

describe('smoothPath', () => {
  test('0, 1 and 2 points', () => {
    expect(smoothPath([])).toBe('');
    expect(smoothPath([{ x: 1, y: 2 }])).toBe('M 1 2');
    const two = smoothPath([
      { x: 0, y: 0 },
      { x: 10, y: 10 },
    ]);
    expect(two.startsWith('M 0 0')).toBe(true);
    expect(two.match(/C/g)).toHaveLength(1);
  });

  test('starts with M and has one C per segment', () => {
    const d = smoothPath([
      { x: 0, y: 10 },
      { x: 10, y: 20 },
      { x: 20, y: 15 },
      { x: 30, y: 30 },
    ]);
    expect(d.startsWith('M 0 10')).toBe(true);
    expect(d.match(/C/g)).toHaveLength(3);
    expect(d.endsWith('30 30')).toBe(true);
  });

  test('does not overshoot the local extremes', () => {
    const d = smoothPath([
      { x: 0, y: 10 },
      { x: 10, y: 50 },
      { x: 20, y: 10 },
    ]);
    const nums = d.replace(/[MC]/g, '').trim().split(/\s+/).map(Number);
    const ys = nums.filter((_, i) => i % 2 === 1);
    expect(Math.max(...ys)).toBeLessThanOrEqual(50);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(10);
  });
});
