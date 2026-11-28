import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { useDailyLog, useGoals } from '@/context';
import { haptics } from '@/utils/haptics';
import { useProGate, ProPaywallModal } from '@/features/subscription';
import {
  buildPeriodRange,
  defaultSelectedIndex,
  ReportTimeframe,
} from '@/services/insights/periodRange';
import { buildMetricSeries } from '@/features/insights';
import type { InsightMetric } from '@/services/insights/metricSeries.types';
import { averageOfLogged } from '@/services/insights/metricInsights';
import { buildMetricTip } from '@/services/insights/metricTip';
import { METRICS, buildDetailTiles, buildTotalLine } from '@/services/insights/metricRegistry';
import { buildPeriodChange } from '@/services/insights/metricTrend';
import { InsightMetricChart } from '@/components/report/InsightMetricChart';
import { StatTiles } from '@/components/report/InsightCharts';

const MASCOT = require('../../../assets/ria_avatar.webp');

export interface InsightMetricDetailProps {
  metric: InsightMetric;
  onClose: () => void;
}

const TIMEFRAMES: { id: ReportTimeframe; label: string }[] = [
  { id: 'weekly', label: 'Week' },
  { id: 'monthly', label: 'Month' },
  { id: 'yearly', label: 'Year' },
];

const HIT_SLOP_10 = { top: 10, bottom: 10, left: 10, right: 10 };

export const InsightMetricDetail: React.FC<InsightMetricDetailProps> = ({ metric, onClose }) => {
  const insets = useSafeAreaInsets();
  const { dailyLogs, todayStr } = useDailyLog();
  const { userGoals } = useGoals();
  const { isTimeframeLocked, guardTimeframe, paywallVisible, closePaywall } = useProGate();

  const [timeframe, setTimeframe] = useState<ReportTimeframe>('weekly');
  const [periodOffset, setPeriodOffset] = useState(0);

  const range = useMemo(
    () => buildPeriodRange(timeframe, periodOffset, todayStr, dailyLogs),
    [timeframe, periodOffset, todayStr, dailyLogs]
  );
  const prevRange = useMemo(
    () => buildPeriodRange(timeframe, periodOffset - 1, todayStr, dailyLogs),
    [timeframe, periodOffset, todayStr, dailyLogs]
  );
  const [selectedIndex, setSelectedIndex] = useState<number | null>(() =>
    defaultSelectedIndex(range, todayStr)
  );

  const ctx = useMemo(() => ({ dailyLogs, userGoals, todayStr }), [dailyLogs, userGoals, todayStr]);
  const series = useMemo(
    () => buildMetricSeries(metric, range.days, ctx),
    [metric, range.days, ctx]
  );
  const prevSeries = useMemo(
    () => buildMetricSeries(metric, prevRange.days, ctx),
    [metric, prevRange.days, ctx]
  );

  const unit = series.metric === 'weight' ? series.weight.unit : 'kg';
  const avg = averageOfLogged(series.values);
  const prevAvg = averageOfLogged(prevSeries.values);
  const change = buildPeriodChange(metric, avg, prevAvg, range.comparisonLabel);
  const isYear = timeframe === 'yearly';
  const bucket = isYear ? 'month' : 'day';

  const changeTimeframe = async (tf: ReportTimeframe) => {
    if (!(await guardTimeframe(tf))) return;
    if (tf === timeframe) return;
    await haptics.selection();
    setTimeframe(tf);
    setPeriodOffset(0);
    setSelectedIndex(defaultSelectedIndex(buildPeriodRange(tf, 0, todayStr, {}), todayStr));
  };

  const changePeriod = (delta: number) => {
    const next = Math.min(0, periodOffset + delta);
    if (next === periodOffset) return;
    haptics.selection();
    setPeriodOffset(next);
    setSelectedIndex(
      defaultSelectedIndex(buildPeriodRange(timeframe, next, todayStr, {}), todayStr)
    );
  };

  const handleSelect = (i: number) => {
    haptics.selection();
    setSelectedIndex(i);
  };

  const logged = series.values.filter((v): v is number => v !== null && v > 0);
  const detail = { avg, bucket, logged } as const;
  const tiles = buildDetailTiles(series, detail);

  const scope =
    periodOffset === 0
      ? `so far this ${timeframe === 'weekly' ? 'week' : timeframe === 'monthly' ? 'month' : 'year'}`
      : `in ${range.label}`;
  const totalLine = buildTotalLine(series, scope, detail);

  const trendTone = change?.tone === 'good' ? Colors.success : Colors.textSecondary;

  const weightStats = series.metric === 'weight' ? series.weight : null;
  const targetKg = weightStats?.targetKg;
  const currentKg = weightStats?.currentKg;
  const tip = buildMetricTip({
    metric,
    avg,
    goal: series.goal,
    dayValues: isYear
      ? undefined
      : range.days.map((d, i) => ({ dateStr: d.dateStr, value: series.values[i] ?? 0 })),
    weightUnit: unit,
    weightToGoal:
      targetKg !== undefined && currentKg !== null && currentKg !== undefined
        ? Math.abs(currentKg - targetKg) * (weightStats?.unitFactor ?? 1)
        : null,
  });

  const description =
    metric === 'weight'
      ? `Showing weigh-ins for the ${timeframe === 'weekly' ? 'week' : timeframe === 'monthly' ? 'month' : 'year'}`
      : isYear
        ? `Showing monthly average ${METRICS[metric].noun} for the year`
        : `Showing daily ${METRICS[metric].noun} for the ${timeframe === 'weekly' ? 'week' : 'month'}`;

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable
          style={styles.backBtn}
          onPress={onClose}
          hitSlop={HIT_SLOP_10}
          accessibilityRole="button"
          accessibilityLabel="Back to Insights"
        >
          <Ionicons name="chevron-back" size={20} color={Colors.textPrimary} />
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">
          {METRICS[metric].title}
        </Text>
        <View style={styles.backSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom + 16, 32) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.segment} accessibilityRole="tablist">
          {TIMEFRAMES.map(tf => {
            const active = tf.id === timeframe;
            const locked = isTimeframeLocked(tf.id);
            return (
              <Pressable
                key={tf.id}
                style={[styles.segmentTab, active && styles.segmentTabActive]}
                onPress={() => changeTimeframe(tf.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={
                  locked ? `${tf.label} timeframe (Nomzo Pro required)` : `${tf.label} timeframe`
                }
              >
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                  {tf.label}
                </Text>
                {locked ? (
                  <Ionicons name="lock-closed" size={11} color={Colors.textSecondary} />
                ) : null}
              </Pressable>
            );
          })}
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleWrap}>
              <Text style={styles.cardTitle}>{range.label}</Text>
              <Text style={styles.cardDesc}>{description}</Text>
            </View>
            <View style={styles.chevrons}>
              <Pressable
                onPress={() => changePeriod(-1)}
                hitSlop={HIT_SLOP_10}
                accessibilityRole="button"
                accessibilityLabel="Previous time period"
              >
                <Ionicons name="chevron-back" size={20} color={Colors.textSecondary} />
              </Pressable>
              <Pressable
                onPress={() => changePeriod(1)}
                disabled={!range.canGoForward}
                hitSlop={HIT_SLOP_10}
                accessibilityRole="button"
                accessibilityLabel="Next time period"
                accessibilityState={{ disabled: !range.canGoForward }}
              >
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={range.canGoForward ? Colors.textSecondary : Colors.borderMedium}
                />
              </Pressable>
            </View>
          </View>

          <StatTiles stats={tiles} />

          <View style={styles.chartWrap}>
            {series.hasData ? (
              <InsightMetricChart
                series={series}
                days={range.days}
                timeframe={timeframe}
                selectedIndex={selectedIndex}
                onSelect={handleSelect}
                entranceKey={`${timeframe}-${periodOffset}-${metric}`}
              />
            ) : (
              <View style={styles.empty}>
                <Ionicons name="bar-chart-outline" size={28} color={Colors.borderMedium} />
                <Text style={styles.emptyText}>{`Nothing logged for ${range.label} yet`}</Text>
              </View>
            )}
          </View>

          <View style={styles.footer}>
            {change ? (
              <View style={styles.trendRow}>
                <Text style={styles.trendText}>{change.text}</Text>
                {change.direction !== 'same' ? (
                  <Ionicons
                    name={change.direction === 'up' ? 'trending-up' : 'trending-down'}
                    size={15}
                    color={trendTone}
                  />
                ) : null}
              </View>
            ) : null}
            <Text style={styles.note}>{totalLine}</Text>
          </View>
        </View>

        {tip ? (
          <View style={styles.tipCard} accessible accessibilityLabel={`Nomzo tip. ${tip}`}>
            <Image source={MASCOT} style={styles.tipMascot} contentFit="contain" />
            <Text style={styles.tipText}>{tip}</Text>
          </View>
        ) : null}
      </ScrollView>

      <ProPaywallModal
        visible={paywallVisible}
        onClose={closePaywall}
        highlightFeature="Deep Monthly & Annual Trends"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  backSpacer: {
    width: 38,
  },
  title: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 18,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  content: {
    paddingHorizontal: 16,
  },
  segment: {
    flexDirection: 'row',
    padding: 3,
    marginBottom: 14,
    backgroundColor: Colors.surfaceContainer,
    borderRadius: 12,
    borderCurve: 'continuous',
  },
  segmentTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 36,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  segmentTabActive: {
    backgroundColor: Colors.card,
    borderColor: Colors.borderSubtle,
    elevation: 0,
  },
  segmentText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  segmentTextActive: {
    color: Colors.textPrimary,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    elevation: 0,
    overflow: 'hidden',
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.borderSubtle,
  },
  cardTitleWrap: {
    flex: 1,
    paddingRight: 8,
  },
  cardTitle: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  cardDesc: {
    marginTop: 2,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  chevrons: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 2,
  },
  chartWrap: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  empty: {
    height: 160,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
    gap: 3,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  trendText: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 13.5,
    color: Colors.textPrimary,
  },
  note: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13.5,
    color: Colors.textSecondary,
  },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: Colors.primaryMuted,
    elevation: 0,
  },
  tipMascot: {
    width: 46,
    height: 46,
  },
  tipText: {
    flex: 1,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    lineHeight: 19,
    color: Colors.textPrimary,
  },
});
