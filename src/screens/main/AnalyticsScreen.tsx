import React, { useState, useMemo, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { useDailyLog, useGoals } from '@/context';
import { haptics } from '@/utils/haptics';
import { buildPeriodRange, defaultSelectedIndex } from '@/services/insights/periodRange';
import { buildMetricSeries } from '@/features/insights';
import type { InsightMetric } from '@/services/insights/metricSeries.types';
import { buildWeekVerdict } from '@/services/insights/weekVerdict';
import { buildWeekBalance, BalanceAxisId } from '@/services/insights/weekBalance';
import { METRICS } from '@/services/insights/metricRegistry';
import { buildOverviewTrend } from '@/services/insights/metricTrend';
import { ATWATER } from '@/services/domain/nutritionMath';
import { SlideInSubScreen } from '@/components/common/SlideInSubScreen';
import { useSubScreenStack } from '@/navigation/useSubScreenStack';
import { useScrollRestore } from '@/hooks/useScrollRestore';
import { InsightHeroCard } from '@/components/report/InsightHeroCard';
import { MetricCard } from '@/components/report/MetricCard';
import { RadarChart } from '@/components/report/RadarChart';
import { MacroDonut } from '@/components/report/MacroDonut';
import { InsightMetricChart } from '@/components/report/InsightMetricChart';
import { fmtInt, fmtLitres } from '@/utils/format';
import { InsightMetricDetail } from './InsightMetricDetail';
import { computeBmi } from '@/services/domain/bmi';

export interface AnalyticsScreenProps {
  scrollRef?: React.RefObject<ScrollView | null>;
  initialScrollOffset?: number;
  onScrollPositionChange?: (offset: number) => void;
}

const HIT_SLOP_10 = { top: 10, bottom: 10, left: 10, right: 10 };

const BALANCE_ICON: Record<BalanceAxisId, React.ComponentProps<typeof Ionicons>['name']> = {
  calories: 'flame',
  protein: 'nutrition',
  water: 'water',
  steps: 'footsteps',
  weighIns: 'scale',
};

const AnalyticsScreenComponent: React.FC<AnalyticsScreenProps> = ({
  scrollRef,
  initialScrollOffset = 0,
  onScrollPositionChange,
}) => {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { dailyLogs, todayStr } = useDailyLog();
  const { userGoals } = useGoals();

  // Weeks back from the current one (0 = this week)
  const [periodOffset, setPeriodOffset] = useState(0);
  const range = useMemo(
    () => buildPeriodRange('weekly', periodOffset, todayStr, dailyLogs),
    [periodOffset, todayStr, dailyLogs]
  );
  const prevRange = useMemo(
    () => buildPeriodRange('weekly', periodOffset - 1, todayStr, dailyLogs),
    [periodOffset, todayStr, dailyLogs]
  );

  // One selected day drives all the charts
  const [selectedIndex, setSelectedIndex] = useState(() => defaultSelectedIndex(range, todayStr));

  const [detailMetric, setDetailMetric] = useState<InsightMetric | null>(null);
  // The detail screen slides over the charts; Android back slides it out
  const detailStack = useSubScreenStack<'detail'>();

  // Preserve scroll offset if mounted from tab switch
  const handleScroll = useScrollRestore(scrollRef, initialScrollOffset, onScrollPositionChange);

  const ctx = useMemo(() => ({ dailyLogs, userGoals, todayStr }), [dailyLogs, userGoals, todayStr]);
  const calories = useMemo(() => buildMetricSeries('calories', range.days, ctx), [range.days, ctx]);
  const steps = useMemo(() => buildMetricSeries('steps', range.days, ctx), [range.days, ctx]);
  const water = useMemo(() => buildMetricSeries('water', range.days, ctx), [range.days, ctx]);
  const weight = useMemo(() => buildMetricSeries('weight', range.days, ctx), [range.days, ctx]);
  const prevCalories = useMemo(
    () => buildMetricSeries('calories', prevRange.days, ctx),
    [prevRange.days, ctx]
  );
  const prevSteps = useMemo(
    () => buildMetricSeries('steps', prevRange.days, ctx),
    [prevRange.days, ctx]
  );

  const changeWeek = (delta: number) => {
    const next = Math.min(0, periodOffset + delta);
    if (next === periodOffset) return;
    haptics.selection();
    setPeriodOffset(next);
    setSelectedIndex(
      defaultSelectedIndex(buildPeriodRange('weekly', next, todayStr, {}), todayStr)
    );
  };

  const handleSelect = useCallback((i: number) => {
    haptics.selection();
    setSelectedIndex(i);
  }, []);

  const openDetails = (metric: InsightMetric) => {
    haptics.selection();
    setDetailMetric(metric);
    detailStack.open('detail');
  };

  const dayNames = range.days.map(d => d.dayName.split(' ')[0]);
  const verdict = buildWeekVerdict({
    calorie: calories.summary,
    stepValues: steps.values.map(v => v ?? 0),
    dayNames,
  });

  const chartProps = {
    days: range.days,
    timeframe: 'weekly' as const,
    selectedIndex,
    onSelect: handleSelect,
    entranceKey: `week-${periodOffset}`,
  };

  const calS = calories.summary;
  const stepS = steps.summary;
  const waterS = water.summary;
  const w = weight.weight;
  const balance = buildWeekBalance({
    calorieHits: calS?.hits ?? 0,
    elapsed: calS?.elapsed ?? 0,
    proteinAvg: calories.protein?.avg ?? 0,
    proteinTarget: calories.protein?.target ?? 0,
    waterAvg: waterS?.avg ?? 0,
    waterGoal: water.goal ?? 0,
    stepAvg: stepS?.avg ?? 0,
    stepGoal: steps.goal ?? 0,
    weighInDays: w.loggedCount,
    hasData: calories.hasData || steps.hasData || water.hasData || weight.hasData,
  });

  const calOverview = buildOverviewTrend(calories, prevCalories, periodOffset === 0);
  const stepOverview = buildOverviewTrend(steps, prevSteps, periodOffset === 0);
  const waterOverview = buildOverviewTrend(water, null, periodOffset === 0);
  const weightOverview = buildOverviewTrend(weight, null, periodOffset === 0);

  const u = w.unit;
  const toUnit = (kg: number) => (kg * w.unitFactor).toFixed(1);
  const currentKg = w.currentKg;
  const heightCm = userGoals.heightCm;
  const bmi = computeBmi(currentKg, heightCm);
  const weakest = balance.weakest;
  return (
    <View style={styles.rootContainer}>
      <View style={styles.headerContainer}>
        <Text style={styles.headerTitle} accessibilityRole="header">
          Insights
        </Text>
        <View style={styles.weekPill}>
          <Pressable
            onPress={() => changeWeek(-1)}
            hitSlop={HIT_SLOP_10}
            accessibilityRole="button"
            accessibilityLabel="Previous week"
          >
            <Ionicons name="chevron-back" size={16} color={Colors.textPrimary} />
          </Pressable>
          <Text style={styles.weekText} numberOfLines={1}>
            {range.label}
          </Text>
          <Pressable
            onPress={() => changeWeek(1)}
            disabled={!range.canGoForward}
            hitSlop={HIT_SLOP_10}
            accessibilityRole="button"
            accessibilityLabel="Next week"
            accessibilityState={{ disabled: !range.canGoForward }}
          >
            <Ionicons
              name="chevron-forward"
              size={16}
              color={range.canGoForward ? Colors.textPrimary : Colors.borderMedium}
            />
          </Pressable>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.scrollArea}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 16, 96) },
        ]}
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        <View style={styles.heroWrap}>
          <InsightHeroCard {...verdict} />
        </View>

        <MetricCard
          title="Week balance"
          description="How close you got to each goal"
          trend={
            balance.hasData
              ? {
                  text: `Strongest: ${balance.strongest.label}`,
                  tone: 'neutral',
                  icon: BALANCE_ICON[balance.strongest.id],
                }
              : null
          }
          note={
            balance.hasData
              ? `${weakest.label} ${weakest.id === 'weighIns' ? 'need' : 'needs'} the most love this week`
              : undefined
          }
          empty={
            balance.hasData
              ? null
              : {
                  message: 'Nothing to balance yet',
                  hint: 'Log a meal, water or steps to see how your week stacks up.',
                }
          }
        >
          <RadarChart
            axes={balance.axes.map(a => ({ label: a.label, value: a.value }))}
            entranceKey={`week-${periodOffset}`}
          />
        </MetricCard>

        <MetricCard
          title="Calories"
          description={`${range.label} · goal ${fmtInt(calories.goal ?? 0)} kcal`}
          value={calS ? fmtInt(calS.avg) : '–'}
          unit="kcal avg / day"
          trend={calOverview.trend}
          note={calOverview.note}
          empty={calories.hasData ? null : METRICS.calories.empty}
          onDetails={() => openDetails('calories')}
        >
          <InsightMetricChart series={calories} {...chartProps} />
        </MetricCard>

        <MetricCard
          title="Macro split"
          description="Average of your logged days"
          bleed
          empty={
            calories.hasData
              ? null
              : { message: 'No macros yet', hint: 'Log food from Today to see your split.' }
          }
        >
          {calories.macroAvg && calS ? (
            <MacroDonut
              avgKcal={calS.avg}
              macros={[
                {
                  name: 'Protein',
                  grams: calories.macroAvg.protein,
                  target: calories.macroAvg.targets.protein,
                  color: Colors.protein,
                  kcalPerG: ATWATER.protein,
                },
                {
                  name: 'Carbs',
                  grams: calories.macroAvg.carbs,
                  target: calories.macroAvg.targets.carbs,
                  color: Colors.carbs,
                  kcalPerG: ATWATER.carbs,
                },
                {
                  name: 'Fat',
                  grams: calories.macroAvg.fat,
                  target: calories.macroAvg.targets.fat,
                  color: Colors.fat,
                  kcalPerG: ATWATER.fat,
                },
              ]}
            />
          ) : null}
        </MetricCard>

        <MetricCard
          title="Steps"
          description={`${range.label} · goal ${fmtInt(steps.goal ?? 0)}`}
          value={stepS ? fmtInt(stepS.avg) : '–'}
          unit="avg / day"
          trend={stepOverview.trend}
          note={stepOverview.note}
          empty={steps.hasData ? null : METRICS.steps.empty}
          onDetails={() => openDetails('steps')}
        >
          <InsightMetricChart series={steps} {...chartProps} />
        </MetricCard>

        <MetricCard
          title="Water"
          description={`${range.label} · goal ${fmtLitres(water.goal ?? 0, 2)} L`}
          value={waterS ? fmtLitres(waterS.avg, 1) : '–'}
          unit="L avg / day"
          trend={waterOverview.trend}
          note={waterOverview.note}
          empty={water.hasData ? null : METRICS.water.empty}
          onDetails={() => openDetails('water')}
        >
          <InsightMetricChart series={water} {...chartProps} />
        </MetricCard>

        <MetricCard
          title="Weight"
          description={`${w.loggedCount} weigh-in${w.loggedCount === 1 ? '' : 's'}${
            w.targetKg !== undefined ? ` · goal ${toUnit(w.targetKg)} ${u}` : ''
          }`}
          value={weight.hasData && currentKg !== null ? toUnit(currentKg) : '–'}
          unit={`${u}${bmi !== null && weight.hasData ? ` · BMI ${bmi}` : ''}`}
          trend={weightOverview.trend}
          note={weightOverview.note}
          empty={weight.hasData ? null : METRICS.weight.empty}
          onDetails={() => openDetails('weight')}
        >
          <InsightMetricChart series={weight} {...chartProps} />
        </MetricCard>
      </ScrollView>

      {detailMetric ? (
        <SlideInSubScreen
          isClosing={detailStack.closing === 'detail'}
          onClosed={() => {
            setDetailMetric(null);
            detailStack.handleClosed('detail');
          }}
          screenWidth={Math.min(screenWidth, 480)}
          zIndex={300}
        >
          <InsightMetricDetail metric={detailMetric} onClose={detailStack.close} />
        </SlideInSubScreen>
      ) : null}
    </View>
  );
};

export const AnalyticsScreen = React.memo(AnalyticsScreenComponent);

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    minHeight: 60,
  },
  headerTitle: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 30,
    lineHeight: 36,
    color: Colors.textPrimary,
    letterSpacing: -0.5,
    includeFontPadding: false,
  },
  weekPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    elevation: 0,
  },
  weekText: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  heroWrap: {
    marginBottom: 12,
  },
});
