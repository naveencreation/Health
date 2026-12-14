import { METRICS } from './metricRegistry';
import type { CalorieSeries, StepSeries, WaterSeries } from './metricSeries.types';
import type { PeriodDay, ReportTimeframe } from './periodRange';
import { fmtShortDate, fmtSignedDelta } from '@/utils/format';
import { kgToDisplay, type WeightUnit } from '@/utils/units';

export interface Highlight {
  key: 'best' | 'lowest' | 'logged' | 'goal';
  label: string;
  value: string;
}

/** Name of one bucket for a highlight: 'Tuesday' (week), 'Tue 9' (month), 'December' (year). */
function bucketLabel(day: PeriodDay, timeframe: ReportTimeframe): string {
  if (timeframe === 'yearly') return day.tooltipTitle;
  if (timeframe === 'weekly') return day.dayName.split(' ')[0];
  return `${day.dayName.split(' ')[0].slice(0, 3)} ${day.dayNum}`;
}

/**
 * The plain list under "Highlights" for the Eating, Hydration and Activity detail pages: best and lowest
 * logged bucket, how many buckets were logged, and how many met the goal.
 * Buckets follow the summary: today is left out while it is in progress, unless it is the only
 * logged one. Yearly buckets are months, so the wording says months.
 */
export function buildHighlights(
  series: CalorieSeries | WaterSeries | StepSeries,
  days: PeriodDay[],
  timeframe: ReportTimeframe,
  todayStr: string
): Highlight[] {
  const s = series.summary;
  if (!s) return [];
  const yearly = timeframe === 'yearly';
  const noun = yearly ? 'month' : 'day';
  const format = METRICS[series.metric].formatValue;

  const counted: { index: number; value: number }[] = [];
  series.values.forEach((v, i) => {
    if (v === null || v <= 0 || i >= series.elapsed || !days[i]) return;
    if (!yearly && !s.partialToday && days[i].dateStr === todayStr) return;
    counted.push({ index: i, value: v });
  });

  const rows: Highlight[] = [];
  if (counted.length > 0) {
    const best = counted.reduce((a, b) => (b.value > a.value ? b : a));
    rows.push({
      key: 'best',
      label: `Best ${noun}`,
      value: `${bucketLabel(days[best.index], timeframe)} · ${format(best.value)}`,
    });
    if (counted.length > 1) {
      const low = counted.reduce((a, b) => (b.value < a.value ? b : a));
      rows.push({
        key: 'lowest',
        label: `Lowest logged ${noun}`,
        value: `${bucketLabel(days[low.index], timeframe)} · ${format(low.value)}`,
      });
    }
  }
  const outOf = s.partialToday ? s.elapsed : s.completeBuckets;
  rows.push({
    key: 'logged',
    label: `${yearly ? 'Months' : 'Days'} logged`,
    value: `${s.logged} of ${Math.max(outOf, s.logged)}`,
  });
  if (!s.partialToday) {
    const goalLabel =
      series.metric === 'calories'
        ? `${yearly ? 'Months' : 'Days'} in your zone`
        : `${yearly ? 'Months' : 'Days'} you hit your goal`;
    rows.push({ key: 'goal', label: goalLabel, value: `${s.hits} of ${s.logged}` });
  }
  return rows;
}

/** Takeaway text counts buckets as "days"; a yearly view counts months. */
export function bucketWording(text: string, timeframe: ReportTimeframe): string {
  if (timeframe !== 'yearly') return text;
  return text.replace(
    /(\d+) days?\b/g,
    (_m, n: string) => `${n} ${n === '1' ? 'month' : 'months'}`
  );
}

export interface DrinkMix {
  waterMl: number;
  otherMl: number;
  /** Plain water as a whole percent of everything counted */
  waterPct: number;
}

/** Plain water vs other drinks over a period; null when no drink entries were logged. */
export function summarizeDrinkMix(
  splits: ({ waterMl: number; otherMl: number } | null)[]
): DrinkMix | null {
  let waterMl = 0;
  let otherMl = 0;
  for (const s of splits) {
    if (!s) continue;
    waterMl += s.waterMl;
    otherMl += s.otherMl;
  }
  const total = waterMl + otherMl;
  if (!(total > 0)) return null;
  return { waterMl, otherMl, waterPct: Math.round((waterMl / total) * 100) };
}

export interface WeightHighlight {
  key: 'count' | 'lowest' | 'highest' | 'change';
  label: string;
  value: string;
}

const WEIGHT_PERIOD_WORD: Record<ReportTimeframe, string> = {
  weekly: 'week',
  monthly: 'month',
  yearly: 'year',
};

/**
 * Highlights of the weigh-ins inside one viewed period. `points` are the period's weigh-ins in kg,
 * oldest to newest; values are shown in the user's `unit`. Rows that do not apply are left out:
 * lowest and highest need two weigh-ins, and so does the change.
 */
export function buildWeightHighlights(
  points: { date: string; kg: number }[],
  period: ReportTimeframe,
  unit: WeightUnit = 'kg'
): WeightHighlight[] {
  if (points.length === 0) return [];
  const show = (kg: number) => `${kgToDisplay(kg, unit).toFixed(1)} ${unit}`;
  const rows: WeightHighlight[] = [
    { key: 'count', label: 'Weigh-ins', value: String(points.length) },
  ];
  if (points.length < 2) return rows;

  // Ties keep the earliest weigh-in
  const low = points.reduce((a, b) => (b.kg < a.kg ? b : a));
  const high = points.reduce((a, b) => (b.kg > a.kg ? b : a));
  rows.push({
    key: 'lowest',
    label: 'Lowest',
    value: `${show(low.kg)} · ${fmtShortDate(low.date)}`,
  });
  rows.push({
    key: 'highest',
    label: 'Highest',
    value: `${show(high.kg)} · ${fmtShortDate(high.date)}`,
  });
  const change = kgToDisplay(points[points.length - 1].kg, unit) - kgToDisplay(points[0].kg, unit);
  rows.push({
    key: 'change',
    label: `Change over the ${WEIGHT_PERIOD_WORD[period]}`,
    value: fmtSignedDelta(change, unit),
  });
  return rows;
}
