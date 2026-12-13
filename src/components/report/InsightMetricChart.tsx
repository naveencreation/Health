import React from 'react';
import { Colors } from '@/theme/colors';
import { MetricSeries } from '@/services/insights/metricSeries.types';
import { METRICS, formatBucketValue } from '@/services/insights/metricRegistry';
import { PeriodDay, ReportTimeframe } from '@/services/insights/periodRange';
import {
  CalorieBarChart,
  GoalBarChart,
  TrendLineChart,
  TooltipSpec,
} from './InsightCharts';
import { fmtInt, fmtK, fmtLitres } from '@/utils/format';

const MONTH_AXIS_DAYS = [1, 8, 15, 22, 29];

/** Macro energy is estimated from recorded grams; it must not be rescaled to the logged total. */
export function buildCalorieMacroTooltip(
  title: string,
  total: number,
  macros: { protein: number; carbs: number; fat: number } | null
): TooltipSpec | null {
  if (!macros || macros.protein + macros.carbs + macros.fat <= 0) return null;
  return {
    title,
    rows: [
      { label: 'Protein', value: `${fmtInt(macros.protein)} kcal`, color: Colors.protein },
      { label: 'Carbs', value: `${fmtInt(macros.carbs)} kcal`, color: Colors.carbs },
      { label: 'Fat', value: `${fmtInt(macros.fat)} kcal`, color: Colors.fat },
    ],
    total: `${fmtInt(total)} kcal`,
    totalLabel: 'Logged',
  };
}

export interface InsightMetricChartProps {
  series: MetricSeries;
  days: PeriodDay[];
  timeframe: ReportTimeframe;
  selectedIndex: number | null;
  onSelect?: (index: number) => void;
  entranceKey: string;
}

/** Picks and feeds the right chart for a metric and timeframe (shared by overview and detail). */
export const InsightMetricChart: React.FC<InsightMetricChartProps> = ({
  series,
  days,
  timeframe,
  selectedIndex,
  onSelect,
  entranceKey,
}) => {
  const { metric, values, goal } = series;
  const unit = series.metric === 'weight' ? series.weight.unit : '';
  const isWeek = timeframe === 'weekly';
  const isMonth = timeframe === 'monthly';
  const labels = days.map(d =>
    isMonth && !MONTH_AXIS_DAYS.includes(d.dayNum) ? '' : d.tooltipLabel
  );
  const a11yLabels = days.map(
    (d, i) => `${d.dayName}, ${i >= series.elapsed ? 'Upcoming' : formatBucketValue(metric, values[i], unit)}`
  );
  const nums = values.map(v => v ?? 0);
  const goalValue = goal ?? 0;

  const single = (i: number): TooltipSpec | null => {
    const v = values[i];
    if (v === null || v <= 0) {
      // A finished day with nothing logged says so, instead of staying blank; future days stay quiet
      if (i >= series.elapsed) return null;
      return {
        title: days[i].tooltipTitle,
        rows: [
          {
            label: METRICS[metric].title,
            value: formatBucketValue(metric, null),
            color: Colors.borderMedium,
          },
        ],
      };
    }
    return {
      title: days[i].tooltipTitle,
      rows: [
        {
          label: METRICS[metric].title,
          value: formatBucketValue(metric, v, unit),
          color: METRICS[metric].color,
        },
      ],
    };
  };

  const common = { labels, a11yLabels, selectedIndex, onSelect, entranceKey };

  if (series.metric === 'weight') {
    const target = series.weight.targetKg;
    const factor = series.weight.unitFactor;
    return (
      <TrendLineChart
        {...common}
        tooltip={isWeek ? undefined : single}
        values={values}
        showProjection={false}
        variant={isWeek ? 'week' : 'month'}
        goal={
          target !== undefined
            ? { value: target * factor, label: `GOAL ${(target * factor).toFixed(1)}` }
            : null
        }
      />
    );
  }

  if (isWeek && series.metric === 'calories') {
    const macros = series.macroKcal;
    return (
      <CalorieBarChart
        {...common}
        totals={nums}
        goal={goalValue}
        tooltip={i => {
          const total = nums[i];
          if (!(total > 0)) return single(i);
          return buildCalorieMacroTooltip(days[i].tooltipTitle, total, macros[i] ?? null) ?? single(i);
        }}
      />
    );
  }

  if (isWeek && series.metric === 'water') {
    const split = series.waterSplit;
    return (
      <GoalBarChart
        {...common}
        color={Colors.water}
        variant="week"
        values={nums}
        goal={goalValue}
        goalLabel={`GOAL ${fmtLitres(goalValue, 2)} L`}
        tooltip={i => {
          if (!(nums[i] > 0)) return single(i);
          const s = split[i];
          if (!s || s.otherMl <= 0) return single(i);
          return {
            title: days[i].tooltipTitle,
            rows: [
              { label: 'Water', value: `${fmtLitres(s.waterMl, 2)} L`, color: Colors.water },
              {
                label: 'Other drinks',
                value: `${fmtLitres(s.otherMl, 2)} L`,
                color: Colors.waterOther,
              },
            ],
            total: `${fmtLitres(nums[i], 2)} L`,
          };
        }}
      />
    );
  }

  const goalLabel =
    metric === 'water'
      ? `GOAL ${fmtLitres(goalValue, 2)} L`
      : metric === 'calories'
        ? ''
        : `GOAL ${goalValue >= 1000 ? fmtK(goalValue).toUpperCase() : goalValue}`;
  return (
    <GoalBarChart
      {...common}
      values={nums}
      goal={goalValue}
      goalLabel={goalLabel}
      color={METRICS[metric].color}
      tones={
        metric === 'steps'
          ? { selected: Colors.steps, met: Colors.stepsMet, missed: Colors.stepsTrack }
          : undefined
      }
      variant={isWeek ? 'week' : 'month'}
      band={metric === 'calories'}
      formatLabel={isWeek && metric === 'steps' ? fmtK : undefined}
      tooltip={isWeek && metric === 'steps' ? undefined : single}
    />
  );
};
