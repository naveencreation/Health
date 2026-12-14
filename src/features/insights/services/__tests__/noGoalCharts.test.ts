import { layoutDayLine, layoutWeighIns, WEIGH_VIEW } from '../noGoalCharts';

describe('layoutDayLine', () => {
  it('places the dots on the day centres, scaled to the largest value', () => {
    const l = layoutDayLine([1000, 500, null, 2000, 0, 1000, 1500]);
    expect(l.centers[0]).toBeCloseTo(9);
    expect(l.centers[1]).toBeCloseTo(29);
    expect(l.dots.map(d => d.index)).toEqual([0, 1, 3, 5, 6]);
    const tallest = l.dots.find(d => d.index === 3)!;
    expect(tallest.y).toBeCloseTo(13);
    const half = l.dots.find(d => d.index === 0)!;
    expect(half.y).toBeCloseTo(37);
  });

  it('joins neighbouring logged days only; gaps stay gaps', () => {
    const l = layoutDayLine([1, 2, null, 3, 0, 4, 5]);
    // Runs: 0-1, 3, 5-6
    expect(l.path.match(/M/g)).toHaveLength(3);
    expect(l.path.match(/L/g)).toHaveLength(2);
  });

  it('draws nothing without readings', () => {
    const l = layoutDayLine([null, 0, null]);
    expect(l.dots).toEqual([]);
    expect(l.path).toBe('');
  });
});

describe('layoutWeighIns', () => {
  it('is null without a weigh-in', () => {
    expect(layoutWeighIns([])).toBeNull();
  });

  it("matches the design's three weigh-ins: first, middle and last captions", () => {
    const p = layoutWeighIns([
      { date: '2026-12-07', value: 91.5 },
      { date: '2026-12-10', value: 91.4 },
      { date: '2026-12-13', value: 91.2 },
    ])!;
    expect(p.dots[0]).toEqual({ x: WEIGH_VIEW.x0, y: WEIGH_VIEW.yTop });
    expect(p.dots[2].x).toBe(WEIGH_VIEW.x1);
    expect(p.dots[2].y).toBe(WEIGH_VIEW.yBottom);
    expect(p.dots[1].x).toBeCloseTo(155);
    expect(p.labels.map(l => [l.key, l.anchor, l.date])).toEqual([
      ['first', 'start', '7 Dec'],
      ['middle', 'middle', '10 Dec'],
      ['last', 'end', '13 Dec'],
    ]);
    expect(p.areaPath.startsWith('M')).toBe(true);
    expect(p.areaPath.endsWith('Z')).toBe(true);
  });

  it('centres a lone weigh-in and drops the middle caption when it would crowd', () => {
    const one = layoutWeighIns([{ date: '2026-12-07', value: 80 }])!;
    expect(one.dots[0].x).toBe(155);
    expect(one.labels).toHaveLength(1);
    expect(one.areaPath).toBe('');
    const crowded = layoutWeighIns([
      { date: '2026-12-01', value: 80 },
      { date: '2026-12-02', value: 80.2 },
      { date: '2026-12-30', value: 79 },
    ])!;
    expect(crowded.labels.map(l => l.key)).toEqual(['first', 'last']);
  });

  it('draws a flat line mid-height when the weight did not change', () => {
    const p = layoutWeighIns([
      { date: '2026-12-07', value: 80 },
      { date: '2026-12-09', value: 80 },
    ])!;
    expect(p.dots[0].y).toBe(42);
  });
});
