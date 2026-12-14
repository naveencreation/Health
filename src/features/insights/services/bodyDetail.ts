/**
 * View model of the Body & weight detail page: the hero reading, the weight history chart, the
 * journey from start to latest, the closer-look facts, BMI and the weigh-in journal. Pure: every
 * string the page prints is built here.
 *
 * Period readings and last-known values stay apart. A past period never shows a later reading; a
 * period without a reading shows the latest earlier one, dated and marked as outside the period.
 */
import type { DailyLog, UserGoals } from '@/types';
import type { PeriodRange, ReportTimeframe } from '@/services/insights/periodRange';
import { weighInsNewestFirst, startWeightKg, type WeighIn } from '@/services/domain/weight';
import { BMI_BAR_MAX, BMI_SCALE_MIN, computeBmi, getBmiCategory } from '@/services/domain/bmi';
import { weightGoalStatus } from '@/features/weight/services/weightGoalStatus';
import { buildJourneyTrack } from '@/features/weight/services/journeyTrack';
import { FULL_DAY_NAMES, MONTH_NAMES, SHORT_MONTHS, parseDateString } from '@/utils/dateUtils';
import { fmtShortDate, fmtSignedDelta, formatTime12h } from '@/utils/format';
import { MAX_HEIGHT_CM, MIN_HEIGHT_CM, kgToDisplay, type WeightUnit } from '@/utils/units';
import { isCurrentPeriod, numberWord, periodWords } from './detailShared';

const round1 = (n: number): number => Math.round(n * 10) / 10 || 0;
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

// ---- Types ----

export interface BodyChartPoint {
  /** Stable key: the date of the reading */
  key: string;
  /** Horizontal position, 0 (left) to 1 (right) */
  pos: number;
  /** Weight in the display unit */
  value: number;
  /** What tapping the point prints, and what a screen reader says */
  label: string;
  /** The value above the point, e.g. '87.0' */
  valueText: string;
}

export interface BodyAxis {
  bottom: number;
  top: number;
  ticks: { value: number; label: string }[];
}

export interface BodyAxisLabel {
  pos: number;
  text: string;
}

export interface BodyChart {
  mode: 'empty' | 'one' | 'many';
  /** Two or three points: the connection is drawn dashed and explained */
  sparse: boolean;
  points: BodyChartPoint[];
  axis: BodyAxis;
  goal: { value: number; label: string } | null;
  axisLabels: BodyAxisLabel[];
  /** Print each point's value above it (few points only) */
  showValues: boolean;
  title: string;
  tag: string;
  tapHint: string;
  note: string;
  emptyText: string;
  summary: string;
}

export interface BodyHero {
  kind: 'period' | 'outside' | 'none';
  valueText: string | null;
  unit: WeightUnit;
  caption: string;
  /** '1 Oct · 11:39 PM' */
  dateText: string | null;
  countTag: string | null;
  /** Latest minus the weigh-in before it; null when there is nothing to compare */
  delta: { text: string; caption: string } | null;
  headline: string;
  body: string;
}

export interface BodyJourneyPoint {
  key: 'start' | 'goal' | 'latest';
  label: string;
  caption: string;
  fraction: number;
  anchor: 'start' | 'middle' | 'end';
}

export interface BodyJourney {
  /** '−8.0' with its unit and caption */
  changeValue: string;
  unit: WeightUnit;
  changeCaption: string;
  /** '100%', or null without a goal or when start and goal are equal */
  progressText: string | null;
  badge: string | null;
  track: { points: BodyJourneyPoint[]; solidEnd: number; hasGoal: boolean };
  statusText: string;
  /** Link to the goals screen: 'Review goal', or 'Set a goal' without one */
  goalLinkLabel: string;
  note: string;
  /** 'Latest · 1 Oct' for a past period's as-of date */
  asOf: string;
}

export interface BodyFact {
  value: string;
  caption: string;
}

export interface BodyCloserLook {
  lowest: BodyFact;
  highest: BodyFact;
  countText: string;
  changeText: string;
  changeCaption: string;
}

export type BodyBmi =
  | {
      state: 'ready';
      valueText: string;
      /** Band of the 4-band bar: 0 under 18.5, 1 normal, 2 overweight, 3 obese */
      bandIndex: number;
      /** 0-1 along the whole bar */
      markerFraction: number;
      rangeLabel: string;
      bandLabels: string[];
      heightText: string;
      basedOn: string;
      summary: string;
    }
  | { state: 'missingHeight'; text: string };

export interface BodyJournalEntry {
  key: string;
  title: string;
  time: string;
  valueText: string;
  unit: WeightUnit;
  deltaText: string | null;
}

export interface BodyDetail {
  hasAny: boolean;
  hero: BodyHero;
  chart: BodyChart;
  journey: BodyJourney | null;
  closer: BodyCloserLook | null;
  bmi: BodyBmi | null;
  journal: { entries: BodyJournalEntry[]; countTag: string };
  ria: { subtitle: string; headline: string; body: string };
  /** Plain-language names of the period for the page's own wording */
  words: { period: string; thisWord: string };
}

export interface BodyDetailInput {
  timeframe: ReportTimeframe;
  range: PeriodRange;
  dailyLogs: Record<string, DailyLog>;
  userGoals: UserGoals;
  todayStr: string;
  unit: WeightUnit;
}

// ---- Axis ----

const AXIS_STEPS = [0.5, 1, 2, 5, 10, 20, 50];

/**
 * A y-axis that holds every value: a whole step that fits the span in three intervals, one extra
 * step of room where a value sits near an edge. A single value gets a small window around it.
 */
export function weightAxis(values: readonly number[], unit: WeightUnit = 'kg'): BodyAxis {
  const valid = values.filter(finite);
  if (valid.length === 0) return { bottom: 0, top: 1, ticks: [] };
  let lo = Math.min(...valid);
  let hi = Math.max(...valid);
  const minSpan = unit === 'lbs' ? 8 : 4;
  if (hi - lo < minSpan) {
    const grow = (minSpan - (hi - lo)) / 2;
    lo -= grow;
    hi += grow;
  }
  const span = hi - lo;
  const step = AXIS_STEPS.find(s => Math.ceil(span / s - 1e-9) <= 3) ?? 100;
  let bottom = Math.floor(lo / step + 1e-9) * step;
  let top = Math.ceil(hi / step - 1e-9) * step;
  if (lo - bottom < step * 0.25) bottom -= step;
  if (top - hi < step * 0.25) top += step;
  const ticks: BodyAxis['ticks'] = [];
  for (let v = bottom; v <= top + 1e-6; v += step) {
    const value = Math.round(v * 1000) / 1000;
    ticks.push({ value, label: String(+value.toFixed(1)) });
  }
  return { bottom: ticks[0].value, top: ticks[ticks.length - 1].value, ticks };
}

// ---- Wording helpers ----

/** '30 Sep', with the year when it is not the current one. */
function shortDate(dateStr: string, todayStr: string): string {
  const base = fmtShortDate(dateStr);
  const y = parseDateString(dateStr).getFullYear();
  return y === parseDateString(todayStr).getFullYear() ? base : `${base} ${y}`;
}

/** '30 September', with the year when it is not the current one. */
function longDate(dateStr: string, todayStr: string): string {
  const d = parseDateString(dateStr);
  const base = `${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`;
  return d.getFullYear() === parseDateString(todayStr).getFullYear()
    ? base
    : `${base} ${d.getFullYear()}`;
}

/** 'Thursday, 1 October' */
function journalTitle(dateStr: string, todayStr: string): string {
  const d = parseDateString(dateStr);
  return `${FULL_DAY_NAMES[d.getDay()]}, ${longDate(dateStr, todayStr)}`;
}

const kgText = (kg: number, unit: WeightUnit): string => kgToDisplay(kg, unit).toFixed(1);
const weighInsWord = (n: number): string => `${n} weigh-in${n === 1 ? '' : 's'}`;

function heroCopy(
  count: number,
  kind: BodyHero['kind'],
  w: ReturnType<typeof periodWords>,
  outsideDate: string | null
): { headline: string; body: string } {
  if (kind === 'none') {
    return {
      headline: 'No weigh-ins yet.',
      body: 'Log a weigh-in whenever you like. Your picture builds from real records, at your pace.',
    };
  }
  if (kind === 'outside') {
    return {
      headline: `Nothing recorded ${w.thisWord} ${w.period}.`,
      body: `Your last weigh-in${outsideDate ? `, on ${outsideDate},` : ''} was before ${w.thisWord} ${w.period}. It is shown here as the latest known value, not as part of ${w.thisWord} ${w.period}.`,
    };
  }
  if (count === 1) {
    return {
      headline: 'A starting point.',
      body: 'One weigh-in is a single point, not a trend. More records will help reveal a pattern.',
    };
  }
  if (count === 2) {
    return {
      headline: 'Look at the bigger picture.',
      body: 'Two measurements are a starting point. A single change may reflect normal fluctuations; more records will help reveal a pattern.',
    };
  }
  return {
    headline: 'Look at the bigger picture.',
    body: `${numberWord(count).replace(/^./, c => c.toUpperCase())} weigh-ins ${w.thisWord} ${w.period}. Weight varies naturally from day to day, so look at the direction over time rather than any single reading.`,
  };
}

// ---- The builder ----

export function buildBodyDetail(input: BodyDetailInput): BodyDetail {
  const { timeframe, range, dailyLogs, userGoals, todayStr, unit } = input;
  const isCurrent = isCurrentPeriod(range.allDates, todayStr);
  const w = periodWords(timeframe, isCurrent);
  const periodStart = range.allDates[0] ?? todayStr;
  const periodEnd = range.allDates[range.allDates.length - 1] ?? todayStr;

  // Newest first; never after today
  const all = weighInsNewestFirst(dailyLogs, todayStr);
  const inPeriodIdx: number[] = [];
  all.forEach((r, i) => {
    if (r.date >= periodStart && r.date <= periodEnd) inPeriodIdx.push(i);
  });
  const inPeriod = inPeriodIdx.map(i => all[i]); // newest first
  const chrono = [...inPeriod].reverse();
  const count = inPeriod.length;
  const outside: WeighIn | null = all.find(r => r.date < periodStart) ?? null;

  const heroReading: WeighIn | null = inPeriod[0] ?? outside;
  const kind: BodyHero['kind'] = count > 0 ? 'period' : outside ? 'outside' : 'none';

  // ---- Hero ----
  const timeOf = (r: WeighIn): string => formatTime12h(r.loggedAt);
  const heroDate = heroReading
    ? [shortDate(heroReading.date, todayStr), timeOf(heroReading)].filter(Boolean).join(' · ')
    : null;
  const previous = count > 0 ? (all[inPeriodIdx[0] + 1] ?? null) : null;
  const delta =
    count > 0 && previous
      ? {
          text: fmtSignedDelta(
            round1(kgToDisplay(inPeriod[0].kg, unit) - kgToDisplay(previous.kg, unit)),
            unit
          ),
          caption: 'Since previous weigh-in',
        }
      : null;
  const copy = heroCopy(count, kind, w, outside ? longDate(outside.date, todayStr) : null);
  const hero: BodyHero = {
    kind,
    valueText: heroReading ? kgText(heroReading.kg, unit) : null,
    unit,
    caption:
      kind === 'period'
        ? 'Latest recorded weight'
        : kind === 'outside'
          ? `Latest earlier weight · outside ${w.thisWord} ${w.period}`
          : 'No weight recorded yet',
    dateText: heroDate,
    countTag: kind === 'period' ? weighInsWord(count) : null,
    delta,
    headline: copy.headline,
    body: copy.body,
  };

  // ---- Chart: one point per day (week, month) or per month (year), the latest reading of each ----
  const yearly = timeframe === 'yearly';
  const seen = new Set<string>();
  const bucketed: { reading: WeighIn; pos: number; bucket: string }[] = [];
  const n = range.allDates.length;
  for (const r of inPeriod) {
    const d = parseDateString(r.date);
    const bucket = yearly ? String(d.getMonth()) : r.date;
    if (seen.has(bucket)) continue;
    seen.add(bucket);
    const idx = range.allDates.indexOf(r.date);
    const pos = yearly ? d.getMonth() / 11 : n > 1 ? Math.max(0, idx) / (n - 1) : 0;
    bucketed.push({ reading: r, pos, bucket });
  }
  bucketed.reverse(); // oldest first

  const points: BodyChartPoint[] = bucketed.map(({ reading, pos }) => {
    const value = kgToDisplay(reading.kg, unit);
    const text = value.toFixed(1);
    const time = timeOf(reading);
    const when = yearly
      ? `${SHORT_MONTHS[parseDateString(reading.date).getMonth()]} · latest ${fmtShortDate(reading.date)}`
      : fmtShortDate(reading.date);
    return {
      key: reading.date,
      pos,
      value,
      valueText: text,
      label: `${when} · ${text} ${unit}${time && !yearly ? ` · ${time}` : ''}`,
    };
  });

  const goalKg =
    finite(userGoals.targetWeightKg) && userGoals.targetWeightKg > 0
      ? userGoals.targetWeightKg
      : null;
  const goalValue = goalKg === null ? null : kgToDisplay(goalKg, unit);
  const axis = weightAxis(
    [...points.map(p => p.value), ...(goalValue === null ? [] : [goalValue])],
    unit
  );

  const axisLabels: BodyAxisLabel[] = [];
  if (yearly) {
    SHORT_MONTHS.forEach((m, i) => axisLabels.push({ pos: i / 11, text: m }));
  } else if (n > 0) {
    const label = (date: string) => fmtShortDate(date);
    axisLabels.push({ pos: 0, text: label(range.allDates[0]) });
    axisLabels.push({ pos: 1, text: label(range.allDates[n - 1]) });
    for (const p of bucketed) {
      if (axisLabels.every(a => Math.abs(a.pos - p.pos) >= 0.16)) {
        axisLabels.push({ pos: p.pos, text: label(p.reading.date) });
      }
    }
    axisLabels.sort((a, b) => a.pos - b.pos);
  }

  const mode: BodyChart['mode'] =
    points.length === 0 ? 'empty' : points.length === 1 ? 'one' : 'many';
  const sparse = mode === 'many' && points.length < 4;
  let note: string;
  if (mode === 'one') {
    note =
      'One weigh-in is a single point, so there is no line yet. A second record will begin a trend.';
  } else if (sparse) {
    note = `Only ${numberWord(points.length)} records ${w.thisWord === 'this' ? 'in this' : 'in that'} ${w.period}. The dashed connection is not an estimate of intervening weights.`;
  } else if (yearly) {
    note =
      'Each point is the latest weigh-in of its month. The line joins recorded points only; it does not estimate the weeks between.';
  } else {
    note = 'The line joins recorded weigh-ins only; it does not estimate the days between.';
  }
  const chart: BodyChart = {
    mode,
    sparse,
    points,
    axis,
    goal:
      goalValue === null
        ? null
        : { value: goalValue, label: `${+goalValue.toFixed(1)} ${unit} goal` },
    axisLabels,
    showValues: points.length <= 7,
    title: yearly ? 'Monthly latest weight' : 'Weight history',
    tag: yearly ? 'Monthly latest' : `Selected ${w.period}`,
    tapHint: 'Tap a point to see your recorded weight',
    note,
    emptyText: `No weigh-ins were recorded ${w.thisWord} ${w.period}.${isCurrent ? ' Log one to start your trend.' : ''}`,
    summary:
      points.length === 0
        ? `No recorded weights ${w.thisWord} ${w.period}`
        : `${points.length === 1 ? 'One recorded weight' : `${points.length} recorded weights`}: ${points.map(p => p.label).join('; ')}${goalValue === null ? '' : `; goal ${+goalValue.toFixed(1)} ${unit}`}`,
  };

  // ---- Journey: start to the latest reading as of the period's end ----
  const cutoff = periodEnd < todayStr ? periodEnd : todayStr;
  const latest = all.find(r => r.date <= cutoff) ?? null;
  let journey: BodyJourney | null = null;
  if (latest) {
    const start = startWeightKg(dailyLogs, userGoals);
    const sD = kgToDisplay(start, unit);
    const lD = kgToDisplay(latest.kg, unit);
    const gD = goalValue;
    const changeD = round1(lD - sD);
    const status = goalKg === null ? null : weightGoalStatus(start, latest.kg, goalKg);
    const maintain = goalKg !== null && Math.abs(start - goalKg) < 0.05;
    const dir = goalKg === null ? null : maintain ? 'maintain' : start > goalKg ? 'loss' : 'gain';

    let progressText: string | null = null;
    if (goalKg !== null && !maintain) {
      const span = Math.abs(start - goalKg);
      const done = start > goalKg ? start - latest.kg : latest.kg - start;
      const pct = status?.goalReached
        ? 100
        : Math.max(0, Math.min(100, Math.round((done / span) * 100)));
      progressText = `${Number.isFinite(pct) ? pct : 0}%`;
    }

    const diffD = gD === null ? 0 : round1(lD - gD);
    let statusText: string;
    let badge: string | null = null;
    let note = 'Your goal is a reference, not a score. Progress is rarely a straight line.';
    if (gD === null) {
      statusText = 'No goal weight set';
      note =
        'Set a goal weight to see how your journey measures against it, or keep tracking without one.';
    } else {
      statusText =
        diffD === 0
          ? 'Latest is at your goal weight'
          : `Latest is ${Math.abs(diffD).toFixed(1)} ${unit} ${diffD < 0 ? 'below' : 'above'} your goal`;
      if (status?.goalReached) {
        badge = dir !== 'maintain' && Math.abs(diffD) >= 0.1 ? 'Goal passed' : 'Goal reached';
        note = 'Your goal is a reference, not a score. Review whether it still suits you.';
      } else {
        badge =
          dir === 'loss'
            ? 'Weight loss goal'
            : dir === 'gain'
              ? 'Weight gain goal'
              : 'Maintaining weight';
      }
      if (dir === 'maintain') {
        note = 'A steady weight is a goal too. Small day-to-day changes are normal.';
      }
    }

    const trackRaw = buildJourneyTrack(sD, gD, lD);
    const captionOf = { start: 'Start', goal: 'Goal', latest: 'Latest' } as const;
    journey = {
      changeValue:
        changeD === 0 ? '0.0' : `${changeD < 0 ? '−' : '+'}${Math.abs(changeD).toFixed(1)}`,
      unit,
      changeCaption: 'Change since start',
      progressText,
      badge,
      track: {
        points: trackRaw.points.map(p => ({
          key: p.key,
          label: `${+p.value.toFixed(1)} ${unit}`,
          caption: captionOf[p.key],
          fraction: Number.isFinite(p.fraction) ? p.fraction : 0,
          anchor: p.anchor,
        })),
        solidEnd: Number.isFinite(trackRaw.solidEnd) ? trackRaw.solidEnd : 0,
        hasGoal: gD !== null,
      },
      statusText,
      goalLinkLabel: gD === null ? 'Set a goal' : 'Review goal',
      note,
      asOf: `Latest · ${shortDate(latest.date, todayStr)}`,
    };
  }

  // ---- Closer look: what this period actually contains ----
  let closer: BodyCloserLook | null = null;
  if (count > 0) {
    let low = chrono[0];
    let high = chrono[0];
    for (const r of chrono) {
      if (r.kg < low.kg) low = r;
      if (r.kg > high.kg) high = r;
    }
    const fact = (r: WeighIn): BodyFact => ({
      value: kgText(r.kg, unit),
      caption: longDate(r.date, todayStr),
    });
    const change =
      count >= 2
        ? fmtSignedDelta(
            round1(kgToDisplay(chrono[count - 1].kg, unit) - kgToDisplay(chrono[0].kg, unit)),
            unit
          )
        : '—';
    closer = {
      lowest: fact(low),
      highest: fact(high),
      countText: String(count),
      changeText: change,
      changeCaption: 'First to last recorded value',
    };
  }

  // ---- BMI: the hero reading with a valid height ----
  let bmi: BodyBmi | null = null;
  if (heroReading) {
    const h = userGoals.heightCm;
    const heightOk = finite(h) && h >= MIN_HEIGHT_CM && h <= MAX_HEIGHT_CM;
    const value = heightOk ? computeBmi(heroReading.kg, h) : null;
    if (!heightOk) {
      bmi = { state: 'missingHeight', text: 'Add your height to see your BMI.' };
    } else if (value !== null && Number.isFinite(value)) {
      const category = getBmiCategory(value);
      const bandIndex = value < 18.5 ? 0 : value < 25 ? 1 : value < 30 ? 2 : 3;
      const bounds = [BMI_SCALE_MIN, 18.5, 25, 30, BMI_BAR_MAX];
      const within = Math.max(
        0,
        Math.min(1, (value - bounds[bandIndex]) / (bounds[bandIndex + 1] - bounds[bandIndex]))
      );
      const when = shortDate(heroReading.date, todayStr);
      bmi = {
        state: 'ready',
        valueText: value.toFixed(1),
        bandIndex,
        markerFraction: (bandIndex + within) / 4,
        rangeLabel: `${category.name} range`,
        bandLabels: ['Under 18.5', '18.5–24.9', '25–29.9', '30+'],
        heightText: `${Math.round(h as number)} cm`,
        basedOn:
          kind === 'outside'
            ? `Based on ${when} · outside ${w.thisWord} ${w.period}`
            : `Based on ${when}`,
        summary: `BMI ${value.toFixed(1)} in the ${category.name.toLowerCase()} range`,
      };
    }
  }

  // ---- Journal: this period's entries, newest first, each against the weigh-in before it ----
  const entries: BodyJournalEntry[] = inPeriod.map((r, k) => {
    const before = all[inPeriodIdx[k] + 1] ?? null;
    const time = timeOf(r);
    return {
      key: `${r.date}-${k}`,
      title: journalTitle(r.date, todayStr),
      time: time || 'Time unavailable',
      valueText: kgText(r.kg, unit),
      unit,
      deltaText: before
        ? fmtSignedDelta(round1(kgToDisplay(r.kg, unit) - kgToDisplay(before.kg, unit)), unit)
        : null,
    };
  });

  return {
    hasAny: all.length > 0,
    hero,
    chart,
    journey,
    closer,
    bmi,
    journal: { entries, countTag: `${count} ${count === 1 ? 'entry' : 'entries'}` },
    ria: {
      subtitle: 'Your body reflection',
      headline: "You're more than a number.",
      body: 'Explore your recorded changes and build a routine that supports your well-being, beyond the scale.',
    },
    words: { period: w.period, thisWord: w.thisWord },
  };
}
