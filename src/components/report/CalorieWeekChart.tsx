import React from 'react';
import { Colors } from '@/theme/colors';
import { CALORIE_ZONE_FRACTION } from '@/services/insights/seriesSummary';
import type { PeriodDay } from '@/services/insights/periodRange';
import { fmtInt } from '@/utils/format';
import { WeekBarChart } from './WeekBarChart';

export interface CalorieWeekChartProps {
  values: (number | null)[];
  days: PeriodDay[];
  goal: number;
  /** Buckets that have started (up to and including today) */
  elapsed: number;
  todayStr: string;
}

/** Spoken description of the whole chart, one entry per elapsed day. */
export function buildCalorieChartLabel(
  values: (number | null)[],
  days: PeriodDay[],
  goal: number,
  elapsed: number
): string {
  const parts = days.slice(0, elapsed).map((d, i) => {
    const v = values[i] ?? 0;
    return v > 0 ? `${d.tooltipLabel} ${fmtInt(v)} kcal` : `${d.tooltipLabel} not logged`;
  });
  const low = Math.round(goal * (1 - CALORIE_ZONE_FRACTION));
  const high = Math.round(goal * (1 + CALORIE_ZONE_FRACTION));
  const zone = goal > 0 ? `; goal zone ${fmtInt(low)} to ${fmtInt(high)}` : '';
  return `Calories per day: ${parts.join(', ')}${zone}`;
}

/** One bar per day with the goal zone as a soft band and a dashed goal line. */
export const CalorieWeekChart: React.FC<CalorieWeekChartProps> = ({
  values,
  days,
  goal,
  elapsed,
  todayStr,
}) => (
  <WeekBarChart
    values={values}
    days={days}
    goal={goal}
    elapsed={elapsed}
    todayStr={todayStr}
    goalMode="zone"
    color={Colors.calories}
    accessibilityLabel={buildCalorieChartLabel(values, days, goal, elapsed)}
  />
);
