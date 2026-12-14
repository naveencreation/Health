import { glassSurfaceY, layoutBars, layoutWeekBars, ringArc, ringSegments } from '../overviewChart';

describe('layoutBars', () => {
  it('scales to the zone top and turns unlogged buckets into stubs', () => {
    const l = layoutBars([0, 550, 0, 640, 135, null, 0], 2000, 0.1);
    expect(l.bars).toHaveLength(7);
    expect(l.bars[0]).toMatchObject({ logged: false, height: 2 });
    // Design: 550 kcal is about 14-15 high, 640 about 16-17, 135 sits at the 4px minimum
    expect(l.bars[1].height).toBeGreaterThan(13);
    expect(l.bars[1].height).toBeLessThan(16);
    expect(l.bars[4].height).toBe(4);
    expect(l.zone?.top).toBeCloseTo(6, 5);
    expect(l.zone!.bottom).toBeGreaterThan(l.zone!.top);
  });
  it('grows the scale when a bucket exceeds the zone and omits the zone without a goal', () => {
    const l = layoutBars([4000, 100], 0, 0.1);
    expect(l.zone).toBeNull();
    expect(l.bars[0].y).toBeCloseTo(6, 5);
  });
  it('makes thin bars for a month', () => {
    const l = layoutBars(new Array(30).fill(1000), 2000, 0.1);
    expect(l.bars[0].width).toBeLessThan(3);
    expect(l.bars[0].rx).toBeLessThanOrEqual(l.bars[0].width / 2);
  });
});

describe('ring and glass helpers', () => {
  it('draws one arc per day with on flags', () => {
    const s = ringSegments([true, true, false]);
    expect(s.map(x => x.on)).toEqual([true, true, false]);
    expect(s[0].d.startsWith('M')).toBe(true);
    expect(ringSegments([])).toEqual([]);
  });
  it('draws a continuous arc only when there are hits', () => {
    expect(ringArc(0, 5)).toBeNull();
    expect(ringArc(3, 0)).toBeNull();
    expect(ringArc(2, 4)).toContain('A46 46 0');
    expect(ringArc(5, 5)).not.toBeNull();
  });
  it('maps fill to the glass surface', () => {
    expect(glassSurfaceY(0)).toBe(72);
    expect(glassSurfaceY(1)).toBe(9);
    expect(glassSurfaceY(0.24)).toBeCloseTo(56.88, 2);
    expect(glassSurfaceY(5)).toBe(9);
  });
});

describe('layoutBars with another view', () => {
  it('uses the view baseline, headroom and bar style', () => {
    const view = { width: 156, height: 88, baseline: 71, top: 12.8, labelY: 85 };
    const l = layoutBars(new Array(12).fill(1000), 1894, 0.1, view, { widthRatio: 0.58, maxWidth: 20, rx: 2 });
    expect(l.bars[0].width).toBeCloseTo(7.54, 1);
    expect(l.bars[0].x).toBeCloseTo(2.73, 1);
    expect(l.bars[0].rx).toBe(2);
    expect(l.zone?.top).toBeCloseTo(12.8, 5);
    expect(l.bars[0].y + l.bars[0].height).toBe(71);
  });
});

describe('layoutWeekBars', () => {
  it('draws the design: 3 sessions 39 high and 4 sessions 52 high with room above the busiest week', () => {
    const bars = layoutWeekBars([3, 4, 3, 4, 0]);
    expect(bars.map(b => b.x)).toEqual([5, 33, 61, 89, 117]);
    expect(bars[0].fillHeight).toBeCloseTo(39, 5);
    expect(bars[1].fillHeight).toBeCloseTo(52, 5);
    expect(bars[1].fillY).toBeCloseTo(18, 5);
    expect(bars[4].fillHeight).toBe(0);
    expect(bars[0].labelX).toBe(14);
  });
  it('stays empty when nothing was trained', () => {
    expect(layoutWeekBars([0, 0, 0, 0]).every(b => b.fillHeight === 0)).toBe(true);
  });
});
