/** Geometry of the charts that stand in for a goal-based one when no goal is set. Pure: no React. */
import { SHORT_MONTHS, parseDateString } from '@/utils/dateUtils';

export const DAY_LINE_VIEW = { width: 140, baseline: 61, top: 13, labelY: 75 } as const;

export interface DayLineLayout {
  /** One dot per logged bucket */
  dots: { x: number; y: number; index: number }[];
  /** Straight segments between neighbouring logged buckets (gaps stay gaps) */
  path: string;
  /** x of every bucket, for the axis labels */
  centers: number[];
}

/**
 * A line over daily readings, scaled from zero to the largest value. Buckets without a reading
 * are gaps, never zeros, so the line only joins neighbours that were both logged.
 */
export function layoutDayLine(values: (number | null)[]): DayLineLayout {
  const { width, baseline, top } = DAY_LINE_VIEW;
  const n = Math.max(1, values.length);
  const slot = width / n;
  const max = Math.max(1, ...values.map(v => v ?? 0));
  const centers = values.map((_, i) => slot * i + slot / 2 - 1);
  const dots: DayLineLayout['dots'] = [];
  let path = '';
  values.forEach((v, i) => {
    if (!v || v <= 0) return;
    const x = centers[i];
    const y = baseline - (v / max) * (baseline - top);
    dots.push({ x, y, index: i });
    const joined = i > 0 && !!values[i - 1] && (values[i - 1] as number) > 0;
    path += `${joined ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  return { dots, path, centers };
}

export const WEIGH_VIEW = {
  x0: 12,
  x1: 298,
  yTop: 22,
  yBottom: 62,
  baseline: 74,
  dateY: 91,
} as const;

export interface WeighInInput {
  /** YYYY-MM-DD */
  date: string;
  /** In the display unit */
  value: number;
}

export interface WeighInPlot {
  dots: { x: number; y: number }[];
  linePath: string;
  areaPath: string;
  /** Value and date captions: the first weigh-in, the middle one and the last */
  labels: {
    key: 'first' | 'middle' | 'last';
    x: number;
    valueY: number;
    anchor: 'start' | 'middle' | 'end';
    value: number;
    date: string;
  }[];
}

const dayLabel = (dateStr: string): string => {
  const d = parseDateString(dateStr);
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
};

/** Smallest gap between two captions before the middle one is dropped */
const MIN_LABEL_GAP = 46;

/**
 * The weigh-ins of a period as a line. Points sit by date between the first and the last
 * weigh-in; higher is higher. Null without any weigh-in.
 */
export function layoutWeighIns(points: readonly WeighInInput[]): WeighInPlot | null {
  const n = points.length;
  if (n === 0) return null;
  const { x0, x1, yTop, yBottom, baseline } = WEIGH_VIEW;
  const t0 = parseDateString(points[0].date).getTime();
  const t1 = parseDateString(points[n - 1].date).getTime();
  const values = points.map(p => p.value);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const dots = points.map(p => {
    const x =
      n === 1 || t1 === t0
        ? n === 1
          ? (x0 + x1) / 2
          : x0
        : x0 + ((parseDateString(p.date).getTime() - t0) / (t1 - t0)) * (x1 - x0);
    const y =
      hi === lo ? (yTop + yBottom) / 2 : yTop + ((hi - p.value) / (hi - lo)) * (yBottom - yTop);
    return { x, y };
  });
  const linePath = dots
    .map((d, i) => `${i ? 'L' : 'M'}${d.x.toFixed(1)} ${d.y.toFixed(1)}`)
    .join('');
  const areaPath =
    n < 2
      ? ''
      : `${linePath}L${dots[n - 1].x.toFixed(1)} ${baseline}L${dots[0].x.toFixed(1)} ${baseline}Z`;

  const at = (i: number, key: 'first' | 'middle' | 'last', anchor: 'start' | 'middle' | 'end') => ({
    key,
    x: dots[i].x,
    valueY: dots[i].y - 9,
    anchor,
    value: points[i].value,
    date: dayLabel(points[i].date),
  });
  if (n === 1) return { dots, linePath, areaPath, labels: [at(0, 'first', 'middle')] };
  const labels = [at(0, 'first', 'start')];
  const mid = Math.floor((n - 1) / 2);
  if (
    n >= 3 &&
    dots[mid].x - dots[0].x >= MIN_LABEL_GAP &&
    dots[n - 1].x - dots[mid].x >= MIN_LABEL_GAP
  ) {
    labels.push(at(mid, 'middle', 'middle'));
  }
  labels.push(at(n - 1, 'last', 'end'));
  return { dots, linePath, areaPath, labels };
}
