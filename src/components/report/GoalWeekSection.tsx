import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import type { SeriesSummary } from '@/services/insights/seriesSummary';
import type { PeriodDay } from '@/services/insights/periodRange';
import { goalTakeaway } from '@/services/insights/goalTakeaway';
import { WeekBarChart } from './WeekBarChart';
import { WeekChange, type WeekChangeValue } from './WeekChange';

export interface GoalWeekSectionProps {
  /** Label line above the number, e.g. 'Water' */
  label: string;
  /** Per-day values in the metric's base unit (mL, steps) */
  values: (number | null)[];
  goal: number;
  elapsed: number;
  summary: SeriesSummary | null;
  days: PeriodDay[];
  todayStr: string;
  /** Category colour for the bars and the goal line */
  color: string;
  /** Formats a value for the big average, the bar labels and the goal ("2.5", "7,800") */
  formatValue: (v: number) => string;
  /** Unit text after the average, e.g. 'L a day' */
  unitPerDay: string;
  /** Same, while only today is logged, e.g. 'L so far today' */
  unitSoFar: string;
  /** Plain unit for sentences and the chart description, e.g. 'L' or 'steps' */
  unitLabel: string;
  /** Week-on-week change; null or omitted to hide it */
  change?: WeekChangeValue;
  empty?: {
    message: string;
    hint: string;
    action?: { label: string; onPress: () => void; color?: string };
  } | null;
}

/** A "reach your goal" metric (water, steps): average, week bars against a goal line, takeaway. */
export const GoalWeekSection: React.FC<GoalWeekSectionProps> = ({
  label,
  values,
  goal,
  elapsed,
  summary,
  days,
  todayStr,
  color,
  formatValue,
  unitPerDay,
  unitSoFar,
  unitLabel,
  change = null,
  empty,
}) => {
  if (empty || !summary) {
    return (
      <View>
        <Text style={styles.label}>{label}</Text>
        {empty ? (
          <View style={styles.empty}>
            <Text style={styles.emptyMessage}>{empty.message}</Text>
            <Text style={styles.emptyHint}>{empty.hint}</Text>
            {empty.action ? (
              <Pressable
                onPress={empty.action.onPress}
                accessibilityRole="button"
                accessibilityLabel={empty.action.label}
                style={[styles.emptyAction, empty.action.color ? { backgroundColor: empty.action.color } : null]}
              >
                <Text style={styles.emptyActionText}>{empty.action.label}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  }

  const takeaway = goalTakeaway(summary, goal, unitLabel, v => formatValue(v));
  const subLine = summary.partialToday
    ? `Logged so far today · goal ${formatValue(goal)} ${unitLabel}`
    : `Average of ${summary.logged} logged ${summary.logged === 1 ? 'day' : 'days'} · goal ${formatValue(goal)} ${unitLabel}`;

  const chartLabel = `${label} per day: ${days
    .slice(0, elapsed)
    .map((d, i) => {
      const v = values[i] ?? 0;
      return v > 0 ? `${d.tooltipLabel} ${formatValue(v)} ${unitLabel}` : `${d.tooltipLabel} not logged`;
    })
    .join(', ')}${goal > 0 ? `; goal ${formatValue(goal)} ${unitLabel}` : ''}`;

  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.bigRow}>
        <View style={styles.bigLeft}>
          <Text style={styles.big}>{formatValue(summary.avg)}</Text>
          <Text style={styles.unit}>{summary.partialToday ? unitSoFar : unitPerDay}</Text>
        </View>
        <WeekChange change={change} />
      </View>
      <Text style={styles.subLine}>{subLine}</Text>

      <View style={styles.chartBlock}>
        <WeekBarChart
          values={values}
          days={days}
          goal={goal}
          elapsed={elapsed}
          todayStr={todayStr}
          goalMode="line"
          color={color}
          goalColor={color}
          formatValue={formatValue}
          accessibilityLabel={chartLabel}
        />
      </View>

      <View style={styles.takeawayRow}>
        <Ionicons name="locate-outline" size={16} color={Colors.textSecondary} style={styles.takeawayIcon} />
        <Text style={styles.takeawayText}>
          <Text style={styles.takeawayLead}>{takeaway.lead}</Text>
          {takeaway.detail ? ` ${takeaway.detail}` : ''}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  label: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.textSecondary },
  bigRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  bigLeft: { flexDirection: 'row', alignItems: 'baseline', gap: 6, flexShrink: 1 },
  big: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 42,
    lineHeight: 48,
    letterSpacing: -1.2,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  unit: {
    flexShrink: 1,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.textSecondary,
  },
  subLine: {
    marginTop: 2,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  chartBlock: { marginTop: 16 },
  takeawayRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 16 },
  takeawayIcon: { marginTop: 2 },
  takeawayText: {
    flex: 1,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
  },
  takeawayLead: { fontFamily: Fonts.urbanist.bold, color: Colors.textPrimary },
  empty: { marginTop: 8, alignItems: 'center', gap: 6, paddingVertical: 12 },
  emptyMessage: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  emptyHint: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  emptyAction: {
    height: 44,
    marginTop: 6,
    paddingHorizontal: 20,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.primaryDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyActionText: { fontFamily: Fonts.urbanist.extraBold, fontSize: 14, color: Colors.textInverse },
});
