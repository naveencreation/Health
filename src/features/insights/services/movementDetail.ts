/**
 * View model of the Movement detail page: hero numbers and wording, the daily step bars, the goal
 * days, the step totals and the small facts. Pure: every string the page prints is built here.
 * Steps only; workouts live in the training module.
 */
import type { DailyLog, UserGoals } from '@/types';
import type { PeriodRange, ReportTimeframe } from '@/services/insights/periodRange';
import type { StepSeries } from '@/services/insights/metricSeries.types';
import { goalDelta, type GoalDelta } from '@/services/insights/goalDelta';
import { parseDateString } from '@/utils/dateUtils';
import { fmtInt } from '@/utils/format';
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
  stepAxis,
  type Axis,
} from './detailShared';

export type StepStatus = 'hit' | 'below' | 'none';

export interface StepBar {
  index: number;
  steps: number | null;
  status: StepStatus;
  /** The bucket has begun, so a missing record is a gap rather than the future */
  started: boolean;
  axis: string;
  readout: string;
}

export interface GoalDayCell {
  status: 'hit' | 'miss';
  /** Weekday letters for a week ('Mon'), day numbers for a month */
  label: string;
}

export interface Fact {
  value: string;
  caption: string;
}

export interface MovementDetail {
  hasData: boolean;
  avgText: string;
  pill: string;
  delta: GoalDelta | null;
  goalText: string;
  headline: string;
  body: string;
  chart: { axis: Axis; goal: number; bars: StepBar[] };
  consistency: {
    hits: number;
    logged: number;
    countText: string;
    ofText: string;
    shareText: string;
    percent: number;
    ringCaption: string;
    /** 'row' = one square per weekday, 'calendar' = month grid, 'none' = year */
    strip: 'row' | 'calendar' | 'none';
    cells: GoalDayCell[];
    /** Empty cells before the 1st of a month, Monday first */
    leadingBlanks: number;
  };
  totals: { stepsText: string; periodTag: string; distanceText: string; kcalText: string };
  mostLabel: string;
  fewestLabel: string;
  most: Fact | null;
  fewest: Fact | null;
  coverageTitle: string;
  coverageValue: string;
  comparisonTitle: string;
  comparison: { value: string; caption: string };
}

/** The hero headline and body, chosen by how many recorded buckets reached the step goal. */
export function movementHeadline(input: {
  hits: number;
  logged: number;
  timeframe: ReportTimeframe;
  /** Past periods say 'that week' (default: current) */
  isCurrent?: boolean;
}): { headline: string; body: string } {
  const { hits, logged, timeframe } = input;
  const w = periodWords(timeframe, input.isCurrent ?? true);
  const where = timeframe === 'yearly' ? 'in' : 'on';
  const times = (n: number) => `${numberWord(n)} ${n === 1 ? w.bucket : w.buckets}`;
  if (logged === 0) {
    return {
      headline: 'Ready when you are.',
      body: `Add your steps to see how your movement takes shape ${w.thisWord} ${w.period}.`,
    };
  }
  if (hits === 0) {
    return {
      headline: 'Every step counts.',
      body: `Your steps are recorded, though none reached your goal yet ${w.thisWord} ${w.period}. A short walk can still move you closer.`,
    };
  }
  const share = hits / logged;
  if (share < 0.4) {
    return {
      headline: 'A gentle start.',
      body: `You reached your step goal ${where} ${times(hits)} ${w.thisWord} ${w.period}. Small, regular walks help build a routine.`,
    };
  }
  if (share < 0.8) {
    return {
      headline: 'Finding your rhythm.',
      body: `You reached your step goal ${where} ${times(hits)} ${w.thisWord} ${w.period}. Movement is becoming a consistent part of your recorded routine.`,
    };
  }
  if (hits === logged) {
    return {
      headline: 'A strong stride.',
      body: `You reached your step goal on every recorded ${w.bucket} ${w.thisWord} ${w.period}. Keep moving at the pace that suits you.`,
    };
  }
  return {
    headline: 'Moving with purpose.',
    body: `You reached your step goal ${where} ${times(hits)} ${w.thisWord} ${w.period}. Your recorded routine is looking steady.`,
  };
}

const km = (n: number) => n.toFixed(1).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

const statusOf = (steps: number | null, goal: number): StepStatus =>
  !steps || steps <= 0 ? 'none' : steps >= goal ? 'hit' : 'below';

export function buildMovementDetail(input: {
  timeframe: ReportTimeframe;
  range: PeriodRange;
  prevRange: PeriodRange;
  dailyLogs: Record<string, DailyLog>;
  userGoals: UserGoals;
  todayStr: string;
}): { series: StepSeries; detail: MovementDetail } {
  const { timeframe, range, prevRange, dailyLogs, userGoals, todayStr } = input;
  const ctx = { dailyLogs, userGoals, todayStr };
  const series = buildMetricSeries('steps', range.days, ctx) as StepSeries;
  const isCurrent = isCurrentPeriod(range.allDates, todayStr);
  const w = periodWords(timeframe, isCurrent);
  const goal = series.goal;
  const summary = series.summary;

  const logged = loggedFlags(series.values, series.elapsed);
  const loggedCount = logged.filter(Boolean).length;
  const counted = countedFlags(series.values, range.days, series.elapsed, todayStr, summary);
  const countedTotal = counted.filter(Boolean).length;
  const hits = counted.filter((c, i) => c && (series.values[i] ?? 0) >= goal).length;
  const hero = movementHeadline({
    isCurrent,
    hits,
    logged: countedTotal,
    timeframe,
  });

  const bars: StepBar[] = range.days.map((day, index) => {
    const steps = series.values[index] || null;
    const status = index < series.elapsed ? statusOf(steps, goal) : 'none';
    const date = readoutDate(day, timeframe);
    const unit = timeframe === 'yearly' ? ' a day on average' : '';
    return {
      index,
      steps,
      status,
      started: index < series.elapsed,
      axis: day.tooltipLabel,
      readout:
        status === 'none'
          ? `${date} · No steps recorded`
          : `${date} · ${fmtInt(steps ?? 0)} steps${unit} · ${status === 'hit' ? 'Goal reached' : 'Below daily goal'}`,
    };
  });

  const percent = countedTotal > 0 ? Math.round((hits / countedTotal) * 100) : 0;
  const strip = timeframe === 'weekly' ? 'row' : timeframe === 'monthly' ? 'calendar' : 'none';
  const cells: GoalDayCell[] =
    strip === 'none'
      ? []
      : range.days.map((day, i) => ({
          status: counted[i] && (series.values[i] ?? 0) >= goal ? 'hit' : 'miss',
          label: timeframe === 'weekly' ? day.tooltipLabel : String(day.dayNum),
        }));
  const leadingBlanks =
    timeframe === 'monthly' && range.days[0]
      ? (parseDateString(range.days[0].dateStr).getDay() + 6) % 7
      : 0;

  const ext = extremes(series.values, counted);
  const yearly = timeframe === 'yearly';
  const fact = (e: { index: number; value: number }): Fact => ({
    value: fmtInt(e.value),
    caption: fullDateLabel(range.days[e.index], timeframe),
  });

  const change = buildMetricComparison('steps', range, prevRange, ctx);
  const comparison = change
    ? { value: changeValue(change.text, change.direction), caption: change.text }
    : { value: '—', caption: 'No comparison data available' };

  const maxSteps = Math.max(0, ...series.values.map(v => v ?? 0));
  const bucketNoun = yearly ? 'months' : 'days';
  const detail: MovementDetail = {
    hasData: summary !== null,
    avgText: summary ? fmtInt(summary.avg) : '–',
    pill: `${loggedCount} ${loggedCount === 1 ? w.bucket : w.buckets} logged`,
    delta: summary ? goalDelta(summary.avg, goal, 'daily goal') : null,
    goalText: `${fmtInt(goal)} steps`,
    headline: hero.headline,
    body: hero.body,
    chart: { axis: stepAxis(maxSteps, goal), goal, bars },
    consistency: {
      hits,
      logged: countedTotal,
      countText: String(hits),
      ofText: `/ ${countedTotal} ${countedTotal === 1 ? w.bucket : w.buckets}`,
      shareText: `${percent}% of recorded ${bucketNoun}`,
      percent,
      ringCaption: yearly ? 'Goal months' : 'Goal days',
      strip,
      cells,
      leadingBlanks,
    },
    totals: {
      stepsText: fmtInt(series.movement.totalSteps),
      periodTag: w.thisPeriod,
      distanceText: km(series.movement.distanceKm),
      kcalText: fmtInt(series.movement.burnedKcal),
    },
    mostLabel: yearly ? 'Highest monthly average' : 'Most steps in a day',
    fewestLabel: yearly ? 'Lowest monthly average' : 'Fewest steps in a day',
    most: ext ? fact(ext.high) : null,
    fewest: ext && countedTotal > 1 ? fact(ext.low) : null,
    coverageTitle: `${capitalizeFirst(bucketNoun)} with step records`,
    coverageValue: `${loggedCount}/${series.elapsed}`,
    comparisonTitle: `Compared with ${w.lastPeriod}`,
    comparison,
  };
  return { series, detail };
}
