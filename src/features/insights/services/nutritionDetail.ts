/**
 * View model of the Nutrition detail page: hero numbers and wording, the daily calorie bars with
 * the goal zone, macro averages and energy shares, and the small facts. Pure: every string the
 * page prints is built here.
 *
 * Semantics (CALORIFY_INSIGHTS_IMPLEMENTATION 3.1): a day with no food record is missing, not zero;
 * a day with food entries that add up to 0 kcal is a recorded zero. The average is the recorded
 * kcal over the days that have food records, and a year is averaged from its days, never from its
 * monthly averages. Wording is "logged" / "recorded", never "intake".
 */
import type { DailyLog, UserGoals } from '@/types';
import {
  bucketDatesOf,
  completedBucketCount,
  comparisonPhrase,
  type PeriodDay,
  type PeriodRange,
  type ReportTimeframe,
} from '@/services/insights/periodRange';
import { CALORIE_ZONE_FRACTION, meetsGoal } from '@/services/insights/seriesSummary';
import { macroShares } from '@/services/insights/macroShares';
import { buildPeriodChange } from '@/services/insights/metricTrend';
import { extractLogNutrition } from '@/features/nutrition/services';
import { fmtInt } from '@/utils/format';
import {
  capitalizeFirst,
  changeValue,
  extremes,
  fullDateLabel,
  isCurrentPeriod,
  numberWord,
  periodWords,
  readoutDate,
  type Axis,
  type DetailChartView,
} from './detailShared';

/** Below this share of elapsed days with a food record the data is "limited". */
const LIMITED_SHARE = 0.5;

/** Logged days each period needs before the comparison with the previous one is trusted. */
const MIN_COMPARE_DAYS = 3;

/** The design's plot: a 0 to 2,400 kcal axis with the goal zone in the upper part. */
export const NUTRITION_CHART: DetailChartView = {
  width: 326,
  height: 184,
  plotLeft: 33,
  plotRight: 319,
  plotTop: 14,
  baseline: 154,
  labelY: 173,
  axisX: 27,
  axisDy: 3,
  weekBar: { x0: 38, step: 40, width: 22 },
  rx: 4,
};

/**
 * Calorie axis: the plot is scaled to the larger of the goal zone's top and the tallest bar,
 * rounded up to a whole tick step so that at most four steps fit (0, 1,000, 2,000, 3,000).
 */
export function calorieAxis(maxKcal: number, zoneHigh: number): Axis {
  const raw = Math.max(maxKcal, zoneHigh, 1000);
  const step =
    [500, 1000, 1500, 2000, 2500, 5000, 10000].find(s => Math.ceil(raw / s) <= 4) ?? 20000;
  const top = Math.ceil(raw / step) * step;
  const ticks = [];
  for (let v = 0; v <= top; v += step) ticks.push({ value: v, label: fmtInt(v) });
  return { top, ticks };
}

export interface NutritionBar {
  index: number;
  /** Rounded kcal of the bucket; null when no food was recorded */
  kcal: number | null;
  /** A food record exists (so a recorded 0 kcal is still logged) */
  logged: boolean;
  /** The bucket has begun, so a missing record is a gap rather than the future */
  started: boolean;
  axis: string;
  /** What tapping the bar prints under the chart */
  readout: string;
}

export interface MacroRow {
  key: 'protein' | 'carbs' | 'fat';
  label: string;
  /** Average grams per logged day, rounded */
  grams: number;
  gramsText: string;
  /** '/ 171 g', or null when no target is set */
  targetText: string | null;
  /** Average against the target, 0-1 for the track; null without a target */
  progress: number | null;
  /** Share of macro energy in whole percent; null when there is no usable total */
  sharePct: number | null;
}

export interface Fact {
  value: string;
  caption: string;
}

export interface NutritionDetail {
  hasData: boolean;
  avgText: string;
  /** The calorie goal, or null when none is set (the goal chip and zone are hidden) */
  goal: number | null;
  goalText: string | null;
  limited: boolean;
  headline: string;
  body: string;
  coverage: { flags: boolean[]; text: string };
  chart: {
    axis: Axis;
    /** ±10% around the goal; null without a goal */
    band: { low: number; high: number } | null;
    zoneText: string | null;
    bars: NutritionBar[];
    note: string;
    title: string;
    unit: string;
    tapHint: string;
  };
  macros: {
    /** Any macro grams were recorded */
    hasMacros: boolean;
    rows: MacroRow[];
    /** Percent of macro energy per macro (sums to 100); null at a zero total */
    shares: { protein: number; carbs: number; fat: number } | null;
  };
  highestLabel: string;
  lowestLabel: string;
  highest: Fact | null;
  lowest: Fact | null;
  /** Counted days inside the goal zone; null without a goal or with nothing to evaluate */
  zone: { hits: number; evaluated: number; text: string } | null;
  comparison: { value: string; caption: string };
  comparisonTitle: string;
  ria: { headline: string; body: string };
}

interface DayRecord {
  date: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

/** A date's food record: present when the day has at least one meal entry. */
function dayRecord(date: string, logs: Record<string, DailyLog>): DayRecord | null {
  const log = logs[date];
  if (!log || !Array.isArray(log.meals) || log.meals.length === 0) return null;
  const n = extractLogNutrition(log);
  return { date, kcal: n.calories, protein: n.protein, carbs: n.carbs, fat: n.fat };
}

interface Collected {
  /** Every dated food record up to today */
  records: DayRecord[];
  /** The days the averages and goal counts use: today is left out while it is in progress */
  counted: DayRecord[];
}

/**
 * The food records of some buckets. Today is unfinished, so it leaves the averages unless it is
 * the only recorded day (then the average is "so far today").
 */
function collect(
  days: readonly PeriodDay[],
  logs: Record<string, DailyLog>,
  todayStr: string
): Collected {
  const records: DayRecord[] = [];
  for (const day of days) {
    for (const date of bucketDatesOf(day)) {
      if (date > todayStr) continue;
      const rec = dayRecord(date, logs);
      if (rec) records.push(rec);
    }
  }
  const finished = records.filter(r => r.date !== todayStr);
  return { records, counted: finished.length > 0 ? finished : records };
}

const mean = (rs: readonly DayRecord[], pick: (r: DayRecord) => number): number =>
  rs.length > 0 ? rs.reduce((t, r) => t + pick(r), 0) / rs.length : 0;

/** Round percentages so that they add up to exactly 100 (largest remainder). */
function roundShares(raw: { protein: number; carbs: number; fat: number }) {
  const keys = ['protein', 'carbs', 'fat'] as const;
  const floors = keys.map(k => Math.floor(raw[k] * 100));
  let left = 100 - floors.reduce((t, v) => t + v, 0);
  const order = keys
    .map((k, i) => ({ i, rem: raw[k] * 100 - floors[i] }))
    .sort((a, b) => b.rem - a.rem);
  for (const { i } of order) {
    if (left <= 0) break;
    floors[i] += 1;
    left -= 1;
  }
  return { protein: floors[0], carbs: floors[1], fat: floors[2] };
}

/** The hero headline and body, chosen by how many buckets have a food record. */
export function nutritionHeadline(input: {
  logged: number;
  elapsed: number;
  timeframe: ReportTimeframe;
  /** Past periods say 'that week' (default: current) */
  isCurrent?: boolean;
}): { headline: string; body: string } {
  const { logged, elapsed, timeframe } = input;
  const w = periodWords(timeframe, input.isCurrent ?? true);
  if (logged === 0) {
    return {
      headline: 'Nothing recorded yet.',
      body: `Log a meal to start building your nutrition picture for ${w.thisWord} ${w.period}.`,
    };
  }
  if (logged * 2 < elapsed) {
    const have = logged === 1 ? 'has food records' : 'have food records';
    return {
      headline: 'Every entry adds clarity.',
      body: `${capitalizeFirst(numberWord(logged))} ${logged === 1 ? w.bucket : w.buckets} ${have}. More complete logs will help you understand your eating patterns.`,
    };
  }
  if (logged === elapsed && elapsed >= 3) {
    return {
      headline: 'A clear picture.',
      body: `Every ${w.bucket} ${w.thisWord} ${w.period} has food records, so your averages describe everything you logged.`,
    };
  }
  return {
    headline: 'Taking shape.',
    body: `You have food records on ${logged} of ${elapsed} ${w.buckets}. A few more logged meals will make your patterns clearer.`,
  };
}

function riaLines(
  loggedDays: number,
  limited: boolean,
  zone: { hits: number; evaluated: number } | null
): { headline: string; body: string } {
  if (loggedDays === 0 || limited) {
    return {
      headline: 'Find a rhythm that works for you.',
      body: 'Start with consistent meal logging and explore your patterns when more records are available.',
    };
  }
  if (zone && zone.evaluated > 0) {
    return {
      headline: 'A pattern worth exploring.',
      body: `${zone.hits} of ${zone.evaluated} recorded days landed in your target range. Reflect on what shaped those days.`,
    };
  }
  return {
    headline: 'Your recorded rhythm.',
    body: 'Explore what shaped your recorded days and what a steady routine could look like.',
  };
}

const kcalText = (n: number) => `${fmtInt(n)} kcal`;

export function buildNutritionDetail(input: {
  timeframe: ReportTimeframe;
  range: PeriodRange;
  prevRange: PeriodRange;
  dailyLogs: Record<string, DailyLog>;
  userGoals: UserGoals;
  todayStr: string;
}): NutritionDetail {
  const { timeframe, range, prevRange, dailyLogs, userGoals, todayStr } = input;
  const isCurrent = isCurrentPeriod(range.allDates, todayStr);
  const w = periodWords(timeframe, isCurrent);
  const yearly = timeframe === 'yearly';

  const rawGoal = userGoals?.dailyCalorieBudget;
  const goal =
    typeof rawGoal === 'number' && Number.isFinite(rawGoal) && rawGoal > 0 ? rawGoal : null;
  const band = goal
    ? { low: goal * (1 - CALORIE_ZONE_FRACTION), high: goal * (1 + CALORIE_ZONE_FRACTION) }
    : null;

  const all = collect(range.days, dailyLogs, todayStr);
  const elapsedBuckets = range.days.filter(d => d.dateStr <= todayStr).length;
  const elapsedDays = range.allDates.filter(d => d <= todayStr).length;

  // Chart buckets: a day's total, or a month's average per logged day
  const bars: NutritionBar[] = range.days.map((day, index) => {
    const started = day.dateStr <= todayStr;
    const recs = started ? collect([day], dailyLogs, todayStr).records : [];
    const logged = recs.length > 0;
    const value = logged ? Math.round(yearly ? mean(recs, r => r.kcal) : recs[0].kcal) : null;
    const date = readoutDate(day, timeframe);
    const readout =
      value === null
        ? `${date} · No entries`
        : `${date} · ${kcalText(value)} ${yearly ? 'a day on average' : 'recorded'}`;
    return {
      index,
      kcal: value,
      logged,
      started,
      axis: day.tooltipLabel,
      readout,
    };
  });
  const loggedFlags = bars.map(b => b.logged);
  const loggedBuckets = loggedFlags.filter(Boolean).length;

  const hasData = all.records.length > 0;
  const avg = mean(all.counted, r => r.kcal);
  const limited = elapsedDays > 0 && all.records.length / elapsedDays < LIMITED_SHARE;

  // Highest and lowest: counted days, or the months of a year
  const extremeValues = bars.map(b => b.kcal);
  const extremeFlags = bars.map((b, i) =>
    yearly ? b.logged : b.logged && all.counted.some(r => r.date === range.days[i].dateStr)
  );
  const ext = extremes(extremeValues, extremeFlags);
  const fact = (e: { index: number; value: number }): Fact => ({
    value: fmtInt(e.value),
    caption: fullDateLabel(range.days[e.index], timeframe),
  });

  // Goal-zone days: counted food days within ±10% of the goal
  const zone =
    goal && all.counted.length > 0
      ? (() => {
          const hits = all.counted.filter(r => meetsGoal(r.kcal, goal, 'band')).length;
          return { hits, evaluated: all.counted.length, text: `${hits}/${all.counted.length}` };
        })()
      : null;

  // Macros: average grams per counted day; energy shares from those grams (4/4/9 kcal per gram)
  const avgGrams = {
    protein: mean(all.counted, r => r.protein),
    carbs: mean(all.counted, r => r.carbs),
    fat: mean(all.counted, r => r.fat),
  };
  const shareMap = hasData ? macroShares(avgGrams) : null;
  const shares = shareMap
    ? roundShares({
        protein: shareMap.protein.share,
        carbs: shareMap.carbs.share,
        fat: shareMap.fat.share,
      })
    : null;
  const targets = {
    protein: userGoals?.targetProtein,
    carbs: userGoals?.targetCarbs,
    fat: userGoals?.targetFat,
  };
  const row = (key: MacroRow['key'], label: string): MacroRow => {
    const grams = Math.round(avgGrams[key]);
    const t = targets[key];
    const target = typeof t === 'number' && Number.isFinite(t) && t > 0 ? t : null;
    return {
      key,
      label,
      grams,
      gramsText: `${fmtInt(grams)} g`,
      targetText: target ? `/ ${fmtInt(target)} g` : null,
      progress: target ? Math.max(0, Math.min(1, avgGrams[key] / target)) : null,
      sharePct: shares ? shares[key] : null,
    };
  };

  // Comparison with the previous period over the same number of finished buckets
  const done = completedBucketCount(range, todayStr);
  const aligned = done < range.days.length;
  const n = aligned ? done : range.days.length;
  let comparison = { value: '—', caption: 'More complete logs needed' };
  if (n > 0) {
    const cur = collect(range.days.slice(0, n), dailyLogs, todayStr);
    const prev = collect(prevRange.days.slice(0, n), dailyLogs, todayStr);
    const prevAvg = mean(prev.counted, r => r.kcal);
    if (
      cur.counted.length >= MIN_COMPARE_DAYS &&
      prev.counted.length >= MIN_COMPARE_DAYS &&
      prevAvg > 0
    ) {
      const change = buildPeriodChange(
        'calories',
        mean(cur.counted, r => r.kcal),
        prevAvg,
        comparisonPhrase(range, aligned)
      );
      if (change) {
        comparison = { value: changeValue(change.text, change.direction), caption: change.text };
      }
    }
  }

  const hero = nutritionHeadline({
    isCurrent,
    logged: loggedBuckets,
    elapsed: elapsedBuckets,
    timeframe,
  });
  const maxKcal = Math.max(0, ...bars.map(b => b.kcal ?? 0));

  return {
    hasData,
    avgText: hasData ? fmtInt(avg) : '–',
    goal,
    goalText: goal ? kcalText(goal) : null,
    limited,
    headline: hero.headline,
    body: hero.body,
    coverage: { flags: loggedFlags, text: `${loggedBuckets} of ${elapsedBuckets} ${w.buckets}` },
    chart: {
      axis: calorieAxis(maxKcal, band?.high ?? 0),
      band,
      zoneText: band ? `Target range · ${fmtInt(band.low)}–${fmtInt(band.high)} kcal` : null,
      bars,
      note: yearly
        ? 'Each bar is the average per logged day in that month, worked out from the days themselves. Months without records are not counted as zero, and recorded totals may not reflect everything you consumed.'
        : `Missing ${w.buckets} are not counted as zero. Recorded totals may not reflect everything you consumed.`,
      title: yearly ? 'Average recorded calories' : 'Daily recorded calories',
      unit: yearly ? 'kcal a day' : 'kcal',
      tapHint: `Tap a ${w.bucket} to explore its recorded value`,
    },
    macros: {
      hasMacros: hasData && avgGrams.protein + avgGrams.carbs + avgGrams.fat > 0,
      rows: [row('protein', 'Protein'), row('carbs', 'Carbohydrates'), row('fat', 'Fat')],
      shares,
    },
    highestLabel: yearly ? 'Highest monthly average' : 'Highest recorded day',
    lowestLabel: yearly ? 'Lowest monthly average' : 'Lowest recorded day',
    highest: ext ? fact(ext.high) : null,
    lowest: ext && extremeFlags.filter(Boolean).length > 1 ? fact(ext.low) : null,
    zone,
    comparison,
    comparisonTitle: `Compared with ${w.lastPeriod}`,
    ria: riaLines(all.records.length, limited, zone),
  };
}
