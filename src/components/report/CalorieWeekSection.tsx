import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import type { CalorieSeries } from '@/services/insights/metricSeries.types';
import type { PeriodDay } from '@/services/insights/periodRange';
import { CALORIE_ZONE_FRACTION } from '@/services/insights/seriesSummary';
import { calorieTakeaway } from '@/services/insights/calorieTakeaway';
import { fmtInt } from '@/utils/format';
import { CalorieWeekChart } from './CalorieWeekChart';
import { WeekChange, type WeekChangeValue } from './WeekChange';

export interface CalorieWeekSectionProps {
  series: CalorieSeries;
  days: PeriodDay[];
  todayStr: string;
  rangeLabel: string;
  /** Week-on-week change; null when there are too few logged days to compare */
  change: WeekChangeValue;
  onDetails: () => void;
  /** The screen's section header carries the title and Details link; show a small label instead */
  hideHeader?: boolean;
  empty?: {
    message: string;
    hint: string;
    action?: { label: string; onPress: () => void };
  } | null;
}

const HIT_SLOP = { top: 12, bottom: 12, left: 12, right: 12 };

/** Calories on the Insights tab: average, week bars against the goal zone, and a takeaway. */
export const CalorieWeekSection: React.FC<CalorieWeekSectionProps> = ({
  series,
  days,
  todayStr,
  rangeLabel,
  change,
  onDetails,
  hideHeader = false,
  empty,
}) => {
  const summary = series.summary;
  const goal = series.goal;

  const header = hideHeader ? (
    <Text style={styles.plainLabel}>Calories</Text>
  ) : (
    <View style={styles.headerRow}>
      <View style={styles.titleWrap}>
        <Ionicons name="flame" size={16} color={Colors.primary} />
        <Text style={styles.title} numberOfLines={1}>
          {`Calories · ${rangeLabel}`}
        </Text>
      </View>
      <Pressable
        onPress={onDetails}
        hitSlop={HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel="Calories details"
        style={styles.detailsBtn}
      >
        <Text style={styles.detailsText}>Details</Text>
        <Ionicons name="chevron-forward" size={14} color={Colors.primary} />
      </Pressable>
    </View>
  );

  if (empty || !summary) {
    return (
      <View style={styles.root}>
        {header}
        {empty ? (
          <View style={styles.empty}>
            <Text style={styles.emptyMessage}>{empty.message}</Text>
            <Text style={styles.emptyHint}>{empty.hint}</Text>
            {empty.action ? (
              <Pressable
                onPress={empty.action.onPress}
                accessibilityRole="button"
                accessibilityLabel={empty.action.label}
                style={styles.emptyAction}
              >
                <Text style={styles.emptyActionText}>{empty.action.label}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  }

  const takeaway = calorieTakeaway(summary, goal);
  const low = goal * (1 - CALORIE_ZONE_FRACTION);
  const high = goal * (1 + CALORIE_ZONE_FRACTION);
  const subLine = summary.partialToday
    ? `Logged so far today · goal ${fmtInt(goal)}`
    : `Average of ${summary.logged} logged ${summary.logged === 1 ? 'day' : 'days'} · goal ${fmtInt(goal)}`;

  return (
    <View style={styles.root}>
      {header}

      <View style={styles.bigRow}>
        <View style={styles.bigLeft}>
          <Text style={styles.big}>{fmtInt(summary.avg)}</Text>
          <Text style={styles.unit}>{summary.partialToday ? 'kcal so far today' : 'kcal a day'}</Text>
        </View>
        <WeekChange change={change} />
      </View>
      <Text style={styles.subLine}>{subLine}</Text>

      <View style={styles.chartBlock}>
        {goal > 0 ? (
          <Text style={styles.zoneCaption}>
            {`Goal zone ${fmtInt(low)}–${fmtInt(high)}`}
          </Text>
        ) : null}
        <CalorieWeekChart
          values={series.values}
          days={days}
          goal={goal}
          elapsed={series.elapsed}
          todayStr={todayStr}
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
  root: { marginBottom: 20 },
  plainLabel: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  titleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 8 },
  title: {
    flexShrink: 1,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  detailsBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  detailsText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.primary },
  bigRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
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
  zoneCaption: {
    alignSelf: 'flex-end',
    marginBottom: 4,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textSecondary,
  },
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
