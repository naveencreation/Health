/**
 * Shared pure helpers of the Hydration and Movement detail pages: chart axes and bar geometry,
 * counting rules, wording and dates. No React.
 */
import type { PeriodDay, PeriodRange, ReportTimeframe } from '@/services/insights/periodRange';
import type { SeriesSummary } from '@/services/insights/seriesSummary';
import { FULL_DAY_NAMES, MONTH_NAMES, SHORT_MONTHS, parseDateString } from '@/utils/dateUtils';
import { fmtLitres } from '@/utils/format';

export interface AxisTick {
  value: number;
  label: string;
}

export interface Axis {
  /** Value at the top of the plot */
  top: number;
  ticks: AxisTick[];
}

/** Whole-number words for the hero sentences; larger counts stay numerals. */
const NUMBER_WORDS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
];

export const numberWord = (n: number): string => NUMBER_WORDS[n] ?? String(n);

export const capitalizeFirst = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Water axis in litres. The plot is scaled to the larger of the goal and the tallest value, so the
 * goal line is always visible; ticks fall on whole steps below that top (0 to 3 L for a 3.3 L top).
 */
export function waterAxis(maxMl: number, goalMl: number): Axis {
  const top = Math.max(maxMl, goalMl, 1000);
  const step = [500, 1000, 2000, 5000, 10000].find(s => top / s <= 4.5) ?? 20000;
  const ticks: AxisTick[] = [];
  for (let v = 0; v <= top + 0.001; v += step) {
    ticks.push({ value: v, label: `${fmtLitres(v, 1)} L` });
  }
  return { top, ticks };
}

const stepLabel = (v: number): string => (v === 0 ? '0' : `${+(v / 1000).toFixed(1)}k`);

/**
 * Step axis: the top is the larger of the goal and the tallest bar rounded up to a whole tick step
 * (1k, 2k, 3k, 5k, 10k...) so that at most four steps fit: 0, 3k, 6k, 9k, 12k.
 */
export function stepAxis(maxSteps: number, goal: number): Axis {
  const raw = Math.max(maxSteps, goal, 1000);
  const step =
    [1000, 2000, 3000, 5000, 10000, 20000, 50000].find(s => Math.ceil(raw / s) <= 4) ?? 100000;
  const top = Math.ceil(raw / step) * step;
  const ticks: AxisTick[] = [];
  for (let v = 0; v <= top; v += step) ticks.push({ value: v, label: stepLabel(v) });
  return { top, ticks };
}

export interface DetailChartView {
  width: number;
  height: number;
  plotLeft: number;
  plotRight: number;
  /** y of the plot's top (the axis top value) and of the zero line */
  plotTop: number;
  baseline: number;
  labelY: number;
  /** x of the right-aligned y-axis labels and their y offset from the tick line */
  axisX: number;
  axisDy: number;
  /** Bar width and corner radius of the 7-bar week layout (the design's exact numbers) */
  weekBar: { x0: number; step: number; width: number };
  rx: number;
}

export const HYDRATION_CHART: DetailChartView = {
  width: 326,
  height: 184,
  plotLeft: 30,
  plotRight: 319,
  plotTop: 22,
  baseline: 154,
  labelY: 173,
  axisX: 24,
  axisDy: 3,
  weekBar: { x0: 38, step: 40, width: 22 },
  rx: 4,
};

export const MOVEMENT_CHART: DetailChartView = {
  width: 326,
  height: 198,
  plotLeft: 31,
  plotRight: 319,
  plotTop: 22,
  baseline: 166,
  labelY: 185,
  axisX: 25,
  axisDy: 3,
  weekBar: { x0: 39, step: 40, width: 23 },
  rx: 5,
};

export interface BarSlot {
  index: number;
  x: number;
  width: number;
  /** x of the bucket centre, for its label */
  cx: number;
}

/** Horizontal slots of `n` bars: the design's exact numbers for a week, an even spread otherwise. */
export function barSlots(n: number, view: DetailChartView): BarSlot[] {
  if (n === 7) {
    const { x0, step, width } = view.weekBar;
    return Array.from({ length: 7 }, (_, i) => ({
      index: i,
      x: x0 + step * i,
      width,
      cx: x0 + step * i + width / 2,
    }));
  }
  const span = view.plotRight - view.plotLeft;
  const step = span / Math.max(1, n);
  const width = Math.max(3, Math.min(view.weekBar.width, step * 0.58));
  return Array.from({ length: n }, (_, i) => {
    const x = view.plotLeft + step * i + (step - width) / 2;
    return { index: i, x, width, cx: x + width / 2 };
  });
}

/** y of a value on the plot. */
export const valueY = (value: number, top: number, view: DetailChartView): number =>
  view.baseline - (Math.max(0, value) / top) * (view.baseline - view.plotTop);

/**
 * Which bucket labels the x-axis prints: all of them for a week or a year, every fifth day of a
 * month (plus the first).
 */
export function showsAxisLabel(range: PeriodRange, index: number): boolean {
  if (range.timeframe !== 'monthly') return true;
  const day = range.days[index]?.dayNum ?? 0;
  return day === 1 || day % 5 === 0;
}

/** The x-axis text of a bucket: 'Mon' for a week, '15' for a month, 'Jan' for a year. */
export function axisText(day: PeriodDay, timeframe: ReportTimeframe): string {
  return timeframe === 'monthly' ? String(day.dayNum) : day.tooltipLabel;
}

/**
 * Per bucket: does it count toward the averages and goal totals? The same rule as the series
 * summary: a logged bucket, except today while it is still in progress (unless it is the only
 * one logged). Grouped buckets (a month of a year) always count.
 */
export function countedFlags(
  values: readonly (number | null)[],
  days: readonly PeriodDay[],
  elapsed: number,
  todayStr: string,
  summary: SeriesSummary | null
): boolean[] {
  const daily = !days.some(d => d.monthDates);
  return values.map((v, i) => {
    if (!v || v <= 0 || i >= elapsed || !days[i]) return false;
    if (daily && !summary?.partialToday && days[i].dateStr === todayStr) return false;
    return true;
  });
}

/** Per bucket: a value was recorded in a bucket that has started. */
export const loggedFlags = (values: readonly (number | null)[], elapsed: number): boolean[] =>
  values.map((v, i) => i < elapsed && !!v && v > 0);

export interface Extreme {
  index: number;
  value: number;
}

/** Highest and lowest counted bucket; ties keep the earliest. Null without counted buckets. */
export function extremes(
  values: readonly (number | null)[],
  counted: readonly boolean[]
): { high: Extreme; low: Extreme } | null {
  let high: Extreme | null = null;
  let low: Extreme | null = null;
  values.forEach((v, index) => {
    if (!counted[index] || v === null) return;
    if (!high || v > high.value) high = { index, value: v };
    if (!low || v < low.value) low = { index, value: v };
  });
  return high && low ? { high, low } : null;
}

/** 'Sunday, 13 Dec' for a day; 'December 2026' for a month bucket of the year view. */
export function fullDateLabel(day: PeriodDay, timeframe: ReportTimeframe): string {
  const d = parseDateString(day.dateStr);
  if (timeframe === 'yearly') return `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
  return `${FULL_DAY_NAMES[d.getDay()]}, ${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
}

/** 'Sun 13 Dec' for a day, 'December' for a month. */
export function readoutDate(day: PeriodDay, timeframe: ReportTimeframe): string {
  return timeframe === 'yearly' ? day.tooltipTitle : day.tooltipTitle.replace(',', '');
}

export interface PeriodWords {
  /** 'week' | 'month' | 'year' */
  period: string;
  /** 'This week' ('That week' for a past period) */
  thisPeriod: string;
  /** 'this' ('that' for a past period), for sentences like 'four days this week' */
  thisWord: string;
  /** 'last week' */
  lastPeriod: string;
  /** Plural of one bucket: 'days' | 'months' */
  buckets: string;
  /** Singular of one bucket */
  bucket: string;
}

export function periodWords(timeframe: ReportTimeframe, isCurrent = true): PeriodWords {
  const period = timeframe === 'weekly' ? 'week' : timeframe === 'monthly' ? 'month' : 'year';
  return {
    period,
    thisPeriod: `${isCurrent ? 'This' : 'That'} ${period}`,
    thisWord: isCurrent ? 'this' : 'that',
    lastPeriod: `last ${period}`,
    buckets: timeframe === 'yearly' ? 'months' : 'days',
    bucket: timeframe === 'yearly' ? 'month' : 'day',
  };
}

/** Whether a period still includes today (its words say 'this'), not a past one ('that'). */
export function isCurrentPeriod(dates: readonly string[], todayStr: string): boolean {
  return dates.length > 0 && dates[dates.length - 1] >= todayStr;
}

/** '2 days' / '1 day' */
export const countNoun = (n: number, singular: string, plural: string): string =>
  `${n} ${n === 1 ? singular : plural}`;

/** The signed whole percent of a comparison line ('Up 12% vs ...' becomes '+12%'); '0%' when unchanged. */
export function changeValue(text: string, direction: 'up' | 'down' | 'same'): string {
  if (direction === 'same') return '0%';
  const m = /(\d+)%/.exec(text);
  if (!m) return '—';
  return `${direction === 'up' ? '+' : '−'}${m[1]}%`;
}
