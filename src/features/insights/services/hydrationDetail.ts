/**
 * View model of the Hydration detail page: hero numbers and wording, the stacked daily bars, the
 * drink mix and the small facts. Pure: every string the page prints is built here.
 */
import type { DailyLog, UserGoals } from '@/types';
import {
  bucketDatesOf,
  type PeriodDay,
  type PeriodRange,
  type ReportTimeframe,
} from '@/services/insights/periodRange';
import { summarizeDrinkMix } from '@/services/insights/categoryHighlights';
import type { WaterSeries } from '@/services/insights/metricSeries.types';
import { fmtLitres } from '@/utils/format';
import {
  computeHydrationAnalytics,
  effectiveWaterMl,
  splitWaterByDay,
  type WaterSplit,
} from '@/features/hydration/services';
import { buildMetricComparison, buildMetricSeries } from './metricSeries';
import {
  capitalizeFirst,
  changeValue,
  countedFlags,
  extremes,
  fullDateLabel,
  loggedFlags,
  numberWord,
  periodWords,
  isCurrentPeriod,
  readoutDate,
  waterAxis,
  type Axis,
} from './detailShared';

/** Below this share of elapsed buckets with a record the data is "limited". */
const LIMITED_SHARE = 0.5;

export interface HydrationBar {
  index: number;
  /** Mean litres-worth of the bucket in mL (null when nothing was recorded) */
  ml: number | null;
  waterMl: number;
  otherMl: number;
  logged: boolean;
  /** The bucket has begun, so a missing record is a gap rather than the future */
  started: boolean;
  axis: string;
  /** What tapping the bar prints under the chart */
  readout: string;
}

export interface DrinkMixView {
  totalText: string;
  waterPct: number;
  otherPct: number;
  waterText: string;
  otherText: string;
  /** Name of the most used drink besides plain water, when there is one */
  topOther: string | null;
  waterMl: number;
  otherMl: number;
}

export interface Fact {
  value: string;
  caption: string;
}

export interface HydrationDetail {
  hasData: boolean;
  avgText: string;
  goalText: string;
  /** Recorded average as a share of the goal, 0-1 for the bar and the glass */
  goalFraction: number;
  percentText: string;
  limited: boolean;
  headline: string;
  body: string;
  coverage: { flags: boolean[]; text: string };
  chart: {
    axis: Axis;
    goalMl: number;
    bars: HydrationBar[];
    note: string;
    title: string;
    unit: string;
    tapHint: string;
  };
  mix: DrinkMixView | null;
  mixPeriod: string;
  highestLabel: string;
  lowestLabel: string;
  highest: Fact | null;
  lowest: Fact | null;
  atGoalTitle: string;
  atGoal: string;
  comparison: { value: string; caption: string };
  comparisonTitle: string;
}

/** The hero headline and body, chosen by how much of the period has drink records. */
export function hydrationHeadline(input: {
  logged: number;
  elapsed: number;
  avgMl: number;
  goalMl: number;
  timeframe: ReportTimeframe;
  /** Past periods say 'that week' (default: current) */
  isCurrent?: boolean;
}): { headline: string; body: string } {
  const { logged, elapsed, avgMl, goalMl, timeframe } = input;
  const w = periodWords(timeframe, input.isCurrent ?? true);
  const reached = goalMl > 0 && avgMl >= goalMl;
  if (logged === 0) {
    return {
      headline: 'Nothing recorded yet.',
      body: `Log a drink to start building your hydration picture for ${w.thisWord} ${w.period}.`,
    };
  }
  if (logged * 2 < elapsed) {
    const have = logged === 1 ? 'has a drink record' : 'have drink records';
    return {
      headline: 'A little more consistency.',
      body: `${capitalizeFirst(numberWord(logged))} ${logged === 1 ? w.bucket : w.buckets} ${have}. Regular logging will help reveal your hydration patterns.`,
    };
  }
  if (logged === elapsed && elapsed >= 3) {
    if (reached) {
      return {
        headline: 'Beautifully hydrated.',
        body: `Every ${w.bucket} ${w.thisWord} ${w.period} has a drink record, and your average reaches your goal. Keep the rhythm going.`,
      };
    }
    const pct = goalMl > 0 ? Math.round((avgMl / goalMl) * 100) : 0;
    return {
      headline: 'Steady and consistent.',
      body: `Every ${w.bucket} ${w.thisWord} ${w.period} has a drink record. Your average is ${pct}% of your goal, so a little more through the day will close the gap.`,
    };
  }
  if (reached) {
    return {
      headline: 'On track with your goal.',
      body: `Your recorded average reaches your daily goal across ${logged} of ${elapsed} ${w.buckets}. Logging every ${w.bucket} keeps the picture clear.`,
    };
  }
  return {
    headline: 'Building a good habit.',
    body: `You have drink records on ${logged} of ${elapsed} ${w.buckets}. A few more logged drinks will bring your average closer to your goal.`,
  };
}

const stubLog = (dateStr: string, log: DailyLog | undefined): PeriodDay => ({
  dateStr,
  dayNum: 0,
  dayName: '',
  axisLabel: '',
  tooltipLabel: '',
  tooltipTitle: '',
  log,
});

/**
 * Plain water vs other drinks of one date; a date with a total but no drink entries counts as
 * plain water, so the mix agrees with the bars.
 */
function splitOfDate(date: string, logs: Record<string, DailyLog>): WaterSplit | null {
  const log = logs[date];
  const split = splitWaterByDay([stubLog(date, log)])[0];
  if (split) return split;
  const ml = effectiveWaterMl(log);
  return ml > 0 ? { waterMl: ml, otherMl: 0 } : null;
}

/** The split of one chart bucket: a day's own, or the per-logged-day average of a month. */
function bucketSplit(day: PeriodDay, logs: Record<string, DailyLog>): WaterSplit | null {
  const splits = bucketDatesOf(day)
    .map(d => splitOfDate(d, logs))
    .filter((s): s is WaterSplit => s !== null);
  if (splits.length === 0) return null;
  const n = day.monthDates ? splits.length : 1;
  return {
    waterMl: Math.round(splits.reduce((t, s) => t + s.waterMl, 0) / n),
    otherMl: Math.round(splits.reduce((t, s) => t + s.otherMl, 0) / n),
  };
}

const litresText = (ml: number) => `${fmtLitres(ml, 1)} L`;

function readoutOf(
  day: PeriodDay,
  timeframe: ReportTimeframe,
  ml: number | null,
  split: WaterSplit | null
) {
  const date = readoutDate(day, timeframe);
  if (!ml || ml <= 0) return `${date} · No entries`;
  const avg = timeframe === 'yearly' ? ' a day on average' : '';
  const parts =
    split && split.otherMl > 0
      ? ` (water ${fmtLitres(split.waterMl, 1)}, other ${fmtLitres(split.otherMl, 1)})`
      : '';
  return `${date} · ${litresText(ml)}${avg}${parts}`;
}

export function buildHydrationDetail(input: {
  timeframe: ReportTimeframe;
  range: PeriodRange;
  prevRange: PeriodRange;
  dailyLogs: Record<string, DailyLog>;
  userGoals: UserGoals;
  todayStr: string;
}): { series: WaterSeries; detail: HydrationDetail } {
  const { timeframe, range, prevRange, dailyLogs, userGoals, todayStr } = input;
  const ctx = { dailyLogs, userGoals, todayStr };
  const series = buildMetricSeries('water', range.days, ctx) as WaterSeries;
  const isCurrent = isCurrentPeriod(range.allDates, todayStr);
  const w = periodWords(timeframe, isCurrent);
  const goalMl = series.goal;
  const summary = series.summary;

  const logged = loggedFlags(series.values, series.elapsed);
  const loggedCount = logged.filter(Boolean).length;
  const counted = countedFlags(series.values, range.days, series.elapsed, todayStr, summary);
  const avgMl = summary?.avg ?? 0;
  const fraction = goalMl > 0 ? avgMl / goalMl : 0;
  const hero = hydrationHeadline({
    isCurrent,
    logged: loggedCount,
    elapsed: series.elapsed,
    avgMl,
    goalMl,
    timeframe,
  });

  const bars: HydrationBar[] = range.days.map((day, index) => {
    const ml = series.values[index] || null;
    const split = ml ? bucketSplit(day, dailyLogs) : null;
    const total = ml ?? 0;
    // Stacked parts scale to the bar's value so the segments always add up to the bar
    const mixTotal = split ? split.waterMl + split.otherMl : 0;
    const otherMl = split && mixTotal > 0 ? Math.round((split.otherMl / mixTotal) * total) : 0;
    return {
      index,
      ml,
      waterMl: total - otherMl,
      otherMl,
      logged: index < series.elapsed && total > 0,
      started: index < series.elapsed,
      axis: day.tooltipLabel,
      readout: readoutOf(day, timeframe, ml, split),
    };
  });

  // The drink mix reads every logged date of the period, including the days a month bucket groups
  const mixSummary = summarizeDrinkMix(
    range.allDates.map(d => splitOfDate(d, dailyLogs)).filter(s => s !== null)
  );
  const mix: DrinkMixView | null = mixSummary
    ? (() => {
        const total = mixSummary.waterMl + mixSummary.otherMl;
        const topOther =
          computeHydrationAnalytics(range.days, dailyLogs, goalMl).drinkTypesBreakdown.find(
            d => d.id !== 'water'
          )?.name ?? null;
        return {
          totalText: fmtLitres(total, 1),
          waterPct: mixSummary.waterPct,
          otherPct: 100 - mixSummary.waterPct,
          waterText: litresText(mixSummary.waterMl),
          otherText: litresText(mixSummary.otherMl),
          topOther: mixSummary.otherMl > 0 ? topOther : null,
          waterMl: mixSummary.waterMl,
          otherMl: mixSummary.otherMl,
        };
      })()
    : null;

  const ext = extremes(series.values, counted);
  const fact = (e: { index: number; value: number }): Fact => ({
    value: fmtLitres(e.value, 1),
    caption: fullDateLabel(range.days[e.index], timeframe),
  });

  const change = buildMetricComparison('water', range, prevRange, ctx);
  const comparison = change
    ? { value: changeValue(change.text, change.direction), caption: change.text }
    : { value: '—', caption: 'More complete logs needed' };

  const maxMl = Math.max(0, ...series.values.map(v => v ?? 0));
  const detail: HydrationDetail = {
    hasData: summary !== null,
    avgText: summary ? fmtLitres(avgMl, 1) : '–',
    goalText: litresText(goalMl),
    goalFraction: Math.max(0, Math.min(1, fraction)),
    percentText: `${Math.round(fraction * 100)}%`,
    limited: series.elapsed > 0 && loggedCount / series.elapsed < LIMITED_SHARE,
    headline: hero.headline,
    body: hero.body,
    coverage: {
      flags: logged,
      text: `${loggedCount} of ${series.elapsed} ${w.buckets}`,
    },
    chart: {
      axis: waterAxis(maxMl, goalMl),
      goalMl,
      bars,
      note: `Unlogged ${w.buckets} are not counted as zero. Recorded amounts may not reflect all the fluids you consumed.`,
      title: timeframe === 'yearly' ? 'Average recorded intake' : 'Daily recorded intake',
      unit: timeframe === 'yearly' ? 'Litres a day' : 'Litres',
      tapHint: `Tap a ${w.bucket} to explore its recorded value`,
    },
    mix,
    mixPeriod: w.thisPeriod,
    highestLabel: timeframe === 'yearly' ? 'Highest monthly average' : 'Highest recorded day',
    lowestLabel: timeframe === 'yearly' ? 'Lowest monthly average' : 'Lowest recorded day',
    highest: ext ? fact(ext.high) : null,
    lowest: ext && counted.filter(Boolean).length > 1 ? fact(ext.low) : null,
    atGoalTitle: timeframe === 'yearly' ? 'Recorded months at goal' : 'Recorded days at goal',
    atGoal: summary ? `${summary.hits}/${summary.logged}` : '0/0',
    comparison,
    comparisonTitle: `Compared with ${w.lastPeriod}`,
  };
  return { series, detail };
}
