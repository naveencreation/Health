/** Geometry for the Insights overview mini charts. Pure: no React. */

export const BAR_VIEW = { width: 140, height: 78, baseline: 62, top: 6, labelY: 76 } as const;

/** The drawing area of a bar chart: viewBox size, bar baseline, headroom line and label row. */
export interface BarView {
  width: number;
  height: number;
  baseline: number;
  top: number;
  labelY: number;
}

export interface BarStyle {
  /** Bar width as a share of its slot */
  widthRatio?: number;
  /** Bar width never exceeds this */
  maxWidth?: number;
  /** Corner radius cap */
  rx?: number;
}

export interface BarSpec {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  rx: number;
  logged: boolean;
}

export interface ZoneSpec {
  top: number;
  bottom: number;
  mid: number;
}

export interface BarLayout {
  bars: BarSpec[];
  zone: ZoneSpec | null;
  /** Centre x of each bucket, for axis labels */
  centers: number[];
}

/**
 * One bar per bucket, scaled to the larger of the tallest value and the top of the target zone.
 * Unlogged buckets (0 / null) become 2px stubs. `goal` <= 0 omits the zone.
 */
export function layoutBars(
  values: (number | null)[],
  goal: number,
  zoneFraction: number,
  view: BarView = BAR_VIEW,
  style: BarStyle = {}
): BarLayout {
  const n = Math.max(1, values.length);
  const slot = view.width / n;
  const width = Math.min(style.maxWidth ?? 11, slot * (style.widthRatio ?? 0.55));
  const rxCap = style.rx ?? 3;
  const zoneTop = goal > 0 ? goal * (1 + zoneFraction) : 0;
  const zoneBottom = goal > 0 ? goal * (1 - zoneFraction) : 0;
  const max = Math.max(zoneTop, ...values.map(v => v ?? 0), 1);
  const avail = view.baseline - view.top;
  const scale = avail / max;
  const bars: BarSpec[] = values.map((v, index) => {
    const x = slot * index + (slot - width) / 2;
    if (!v || v <= 0) {
      return {
        index,
        x,
        y: view.baseline - 2,
        width,
        height: 2,
        rx: Math.min(1, width / 2),
        logged: false,
      };
    }
    const height = Math.max(4, v * scale);
    return {
      index,
      x,
      y: view.baseline - height,
      width,
      height,
      rx: Math.min(rxCap, height / 2, width / 2),
      logged: true,
    };
  });
  const zone: ZoneSpec | null =
    goal > 0
      ? {
          top: view.baseline - zoneTop * scale,
          bottom: view.baseline - zoneBottom * scale,
          mid: view.baseline - goal * scale,
        }
      : null;
  return { bars, zone, centers: values.map((_, i) => slot * i + slot / 2) };
}

export interface RingSegment {
  /** SVG arc path */
  d: string;
  on: boolean;
}

const RING = { c: 58, r: 46, circumference: 2 * Math.PI * 46 };

const point = (deg: number) => {
  const rad = (deg * Math.PI) / 180;
  return { x: RING.c + RING.r * Math.cos(rad), y: RING.c + RING.r * Math.sin(rad) };
};

const arc = (startDeg: number, sweepDeg: number): string => {
  const a = point(startDeg);
  const b = point(startDeg + sweepDeg);
  const large = sweepDeg > 180 ? 1 : 0;
  return `M${a.x.toFixed(2)} ${a.y.toFixed(2)} A${RING.r} ${RING.r} 0 ${large} 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
};

/** One short arc per day (the design's dash is 32 of 289 units, starting at -87 degrees). */
export function ringSegments(hitFlags: boolean[]): RingSegment[] {
  const n = hitFlags.length;
  if (n === 0) return [];
  const sweep = (32 / RING.circumference) * 360;
  return hitFlags.map((on, i) => ({ d: arc(-87 + (i * 360) / n, sweep), on }));
}

/** A continuous arc from 12 o'clock for hits/total; null when there is nothing to draw. */
export function ringArc(hits: number, total: number): string | null {
  if (!(total > 0) || !(hits > 0)) return null;
  const f = Math.min(1, hits / total);
  if (f >= 1) return arc(-90, 359.9);
  return arc(-90, f * 360);
}

/** Water-glass surface y for a fill fraction (0-1): empty at the glass floor, full at its rim. */
export function glassSurfaceY(fraction: number): number {
  const f = Math.max(0, Math.min(1, fraction));
  return 72 - 63 * f;
}

export interface WeekBarSpec {
  /** Left edge of the bar and its track */
  x: number;
  /** Top of the filled part; the track always spans y 5 to 70 */
  fillY: number;
  fillHeight: number;
  labelX: number;
}

export const WEEK_BARS = { track: { top: 5, height: 65, width: 18 }, step: 28, labelY: 84 } as const;

/**
 * Bars for the sessions of each calendar week of a month: a track per week and a fill that grows
 * with the count. The track is one session taller than the busiest week, so no fill reaches the top.
 */
export function layoutWeekBars(counts: readonly number[]): WeekBarSpec[] {
  const { track, step } = WEEK_BARS;
  const perSession = track.height / (Math.max(0, ...counts) + 1);
  return counts.map((n, i) => {
    const fillHeight = n > 0 ? n * perSession : 0;
    const x = 5 + i * step;
    return {
      x,
      fillY: track.top + track.height - fillHeight,
      fillHeight,
      labelX: x + track.width / 2,
    };
  });
}
