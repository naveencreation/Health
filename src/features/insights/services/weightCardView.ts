/** What the Month and Year body-weight cards print, from the period's weigh-ins. Pure: no React. */
import type { LineInput, WeightPoint } from '@/features/weight/services/weightLine';
import { positionsByDate } from '@/features/weight/services/weightLine';
import type { LastWeighIn } from '@/services/insights/lastWeighIn';
import { fmtShortDate } from '@/utils/format';
import { kgToDisplay, type WeightUnit } from '@/utils/units';

export interface WeightCardView {
  current: { text: string; unit: string; lastLabel: string | null } | null;
  change: string | null;
  changeCaption: string;
  points: LineInput[];
  goal: number | null;
  goalLabel: string;
  dateLabels: [string, string] | null;
  emptyText: string;
  stats: { value: string; label: string }[];
}

export interface WeightCardInput {
  timeframe: 'monthly' | 'yearly';
  isCurrent: boolean;
  unit: WeightUnit;
  /** The latest weigh-in on or before the period's end */
  last: LastWeighIn | null;
  /** Last minus first weigh-in of the period in kg; null with fewer than two */
  changeKg: number | null;
  /** Month: the latest weigh-in of each day, oldest first */
  dayPoints?: WeightPoint[];
  /** Year: the latest weigh-in of each month (null = none) */
  monthPoints?: (WeightPoint | null)[];
  /** Year: the first weigh-in of the year, in kg */
  firstOfYearKg?: number | null;
  startWeightKg: number;
  targetWeightKg: number;
  goalReached: boolean;
  toGoKg: number;
  pastGoalKg: number;
}

const show = (kg: number, unit: WeightUnit) => `${+kgToDisplay(kg, unit).toFixed(1)} ${unit}`;

export function buildWeightCardView(i: WeightCardInput): WeightCardView {
  const { unit, timeframe } = i;
  const year = timeframe === 'yearly';
  const word = year ? 'year' : 'month';

  let points: LineInput[] = [];
  let dateLabels: [string, string] | null = null;
  if (year) {
    points = (i.monthPoints ?? []).flatMap((p, m) =>
      p ? [{ pos: m / 11, value: kgToDisplay(p.kg, unit) }] : []
    );
  } else {
    const days = i.dayPoints ?? [];
    const pos = positionsByDate(days.map(d => d.date));
    points = days.map((d, k) => ({ pos: pos[k], value: kgToDisplay(d.kg, unit) }));
    if (days.length >= 2) {
      dateLabels = [fmtShortDate(days[0].date), fmtShortDate(days[days.length - 1].date)];
    }
  }

  const hasGoal = i.targetWeightKg > 0;
  const goal = hasGoal ? kgToDisplay(i.targetWeightKg, unit) : null;

  const toGo = !i.goalReached
    ? { value: show(i.toGoKg, unit), label: 'To goal' }
    : i.pastGoalKg < 0.1
      ? { value: 'Reached', label: 'To goal' }
      : { value: show(i.pastGoalKg, unit), label: 'Past goal' };

  const start = year
    ? i.firstOfYearKg
      ? show(i.firstOfYearKg, unit)
      : '–'
    : i.startWeightKg > 0
      ? show(i.startWeightKg, unit)
      : '–';

  const change =
    i.changeKg === null
      ? null
      : `${i.changeKg < 0 ? '−' : i.changeKg > 0 ? '+' : ''}${kgToDisplay(Math.abs(i.changeKg), unit).toFixed(1)} ${unit}`;

  return {
    current: i.last
      ? {
          text: kgToDisplay(i.last.weightKg, unit).toFixed(1),
          unit,
          lastLabel: fmtShortDate(i.last.dateStr),
        }
      : null,
    change,
    changeCaption: `${i.isCurrent ? 'This' : 'That'} ${word}`,
    points,
    goal,
    goalLabel: goal === null ? '' : `${+goal.toFixed(1)} ${unit} goal`,
    dateLabels,
    emptyText: i.isCurrent
      ? `Log two weigh-ins this ${word} to see your trend.`
      : `Fewer than two weigh-ins were logged that ${word}.`,
    stats: [
      { value: start, label: year ? 'Year start' : 'Starting weight' },
      {
        value: goal === null ? '–' : `${+goal.toFixed(1)} ${unit}`,
        label: year ? 'Goal weight' : 'Goal',
      },
      toGo,
    ],
  };
}
