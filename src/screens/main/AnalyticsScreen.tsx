import React, { useState, useMemo, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Rect } from 'react-native-svg';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { useDailyLog, useGoals } from '@/context';
import { haptics } from '@/utils/haptics';
import { buildPeriodRange } from '@/services/insights/periodRange';
import { buildMetricComparison, buildMetricSeries } from '@/features/insights';
import type { InsightMetric } from '@/services/insights/metricSeries.types';
import { buildWeekVerdict } from '@/services/insights/weekVerdict';
import { buildWeekBalance, BalanceAxisId, MIN_RADAR_AXES } from '@/services/insights/weekBalance';
import { METRICS } from '@/services/insights/metricRegistry';
import { buildOverviewTrend } from '@/services/insights/metricTrend';
import { ATWATER } from '@/services/domain/nutritionMath';
import { SlideInSubScreen } from '@/components/common/SlideInSubScreen';
import { useSubScreenStack } from '@/navigation/useSubScreenStack';
import { useOptionalOverlay } from '@/navigation/OverlayContext';
import { useOptionalTraining } from '@/features/training/hooks/useTraining';
import { getExerciseCatalog } from '@/features/training/data/exerciseCatalog';
import { BodyMap } from '@/features/training/components/BodyMap';
import {
  computeMuscleStats,
  HeatmapIntensityTier,
} from '@/features/training/services/muscleAnalytics';
import { buildWeeklyWorkoutBuckets } from '@/features/training/services/trainingAnalytics';
import { MuscleId, PersistedPrRecord } from '@/features/training/types/training.types';
import { kgToDisplay } from '@/utils/units';
import { useScrollRestore } from '@/hooks/useScrollRestore';
import { InsightHeroCard } from '@/components/report/InsightHeroCard';
import { MetricCard } from '@/components/report/MetricCard';
import { RadarChart } from '@/components/report/RadarChart';
import { BalanceBars } from '@/components/report/BalanceBars';
import { MONTH_NAMES, parseDateString } from '@/utils/dateUtils';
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

/** Muscle-balance notes need a few sessions of history before they mean anything. */
const MIN_SESSIONS_FOR_BALANCE = 3;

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
  const overlay = useOptionalOverlay();
  const training = useOptionalTraining();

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
  // Nothing is selected until the user taps a day, so no tooltip sits over the chart by default
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const [detailMetric, setDetailMetric] = useState<InsightMetric | null>(null);
  // The detail screen slides over the charts; Android back slides it out
  const detailStack = useSubScreenStack<'detail'>();
  const [fallbackNowMs] = useState(() => Date.now());

  // Preserve scroll offset if mounted from tab switch
  const handleScroll = useScrollRestore(scrollRef, initialScrollOffset, onScrollPositionChange);

  const ctx = useMemo(() => ({ dailyLogs, userGoals, todayStr }), [dailyLogs, userGoals, todayStr]);
  const calories = useMemo(() => buildMetricSeries('calories', range.days, ctx), [range.days, ctx]);
  const steps = useMemo(() => buildMetricSeries('steps', range.days, ctx), [range.days, ctx]);
  const water = useMemo(() => buildMetricSeries('water', range.days, ctx), [range.days, ctx]);
  const weight = useMemo(() => buildMetricSeries('weight', range.days, ctx), [range.days, ctx]);
  // Like-for-like comparison against last week (the same finished days), shared with Details
  const calChange = useMemo(
    () => buildMetricComparison('calories', range, prevRange, ctx),
    [range, prevRange, ctx]
  );
  const stepChange = useMemo(
    () => buildMetricComparison('steps', range, prevRange, ctx),
    [range, prevRange, ctx]
  );

  const changeWeek = (delta: number) => {
    const next = Math.min(0, periodOffset + delta);
    if (next === periodOffset) return;
    haptics.selection();
    setPeriodOffset(next);
    setSelectedIndex(null);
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

  const verdict = buildWeekVerdict({ calorie: calories.summary });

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
    calorieLogged: calS?.logged ?? 0,
    proteinAvg: calories.protein?.avg ?? 0,
    proteinTarget: calories.protein?.target ?? 0,
    waterAvg: waterS?.avg ?? 0,
    waterGoal: water.goal ?? 0,
    stepHits: stepS?.hits ?? 0,
    stepLogged: stepS?.logged ?? 0,
    weighInDays: w.loggedCount,
    hasData: calories.hasData || steps.hasData || water.hasData || weight.hasData,
  });

  const calOverview = buildOverviewTrend(calories, calChange, periodOffset === 0);
  const stepOverview = buildOverviewTrend(steps, stepChange, periodOffset === 0);
  const waterOverview = buildOverviewTrend(water, null, periodOffset === 0);
  const weightOverview = buildOverviewTrend(weight, null, periodOffset === 0);

  const u = w.unit;
  const toUnit = (kg: number) => (kg * w.unitFactor).toFixed(1);
  const currentKg = w.currentKg;
  const heightCm = userGoals.heightCm;
  const bmi = computeBmi(currentKg, heightCm);
  const weakest = balance.weakest;
  const lastWeighIn = w.lastWeighIn;
  const lastWeighInDate = lastWeighIn
    ? (() => {
        const d = parseDateString(lastWeighIn.dateStr);
        return `${d.getDate()} ${MONTH_NAMES[d.getMonth()].slice(0, 3)}`;
      })()
    : null;
  const weightEmpty = weight.hasData
    ? null
    : {
        message: lastWeighIn
          ? `Last weigh-in: ${toUnit(lastWeighIn.weightKg)} ${u}`
          : METRICS.weight.empty.message,
        hint: lastWeighIn
          ? `On ${lastWeighInDate}. No weigh-in this week${periodOffset === 0 ? ' yet' : ''}.`
          : METRICS.weight.empty.hint,
        action: {
          label: 'Log weight',
          onPress: () => overlay?.openModal({ type: 'weightTracker' }),
          color: Colors.weight,
        },
      };

  const trainingInsights = useMemo(() => {
    if (!training) return null;
    const activeSessions = training.sessions.filter(s => !s.deleted);
    const weekStart = range.days[0]?.dateStr ?? todayStr;
    const weekEnd = range.days[range.days.length - 1]?.dateStr ?? todayStr;
    const inRange = activeSessions.filter(s => s.date >= weekStart && s.date <= weekEnd);
    const workoutsInRange = inRange.length;
    const volumeInRange = Math.round(inRange.reduce((sum, s) => sum + (s.totalVolumeKg || 0), 0));
    const prsInRange = inRange.reduce((sum, s) => sum + (s.prCount || 0), 0);

    const formatPr = (pr: PersistedPrRecord) =>
      pr.kind === 'bw_reps'
        ? `${pr.exerciseName} (BW × ${pr.reps})`
        : `${pr.exerciseName} (${kgToDisplay(pr.weightKg, u)} ${u} × ${pr.reps})`;

    const rangePrs = inRange.flatMap(s => s.prRecords ?? []);
    const allPrs = [...activeSessions]
      .sort((a, b) => (Date.parse(b.startedAt) || 0) - (Date.parse(a.startedAt) || 0))
      .flatMap(s => s.prRecords ?? []);
    const latestRangePr = rangePrs[0] ? formatPr(rangePrs[0]) : null;
    const latestAllTimePr = allPrs[0] ? formatPr(allPrs[0]) : null;

    const lookup: Record<string, { primaryMuscle: MuscleId; secondaryMuscles: MuscleId[] }> = {};
    for (const ex of [
      ...getExerciseCatalog(),
      ...(training.customExercises ?? []).filter(c => !c.deleted),
    ]) {
      lookup[ex.id] = { primaryMuscle: ex.primaryMuscle, secondaryMuscles: ex.secondaryMuscles };
    }
    const endMs = Date.parse(`${weekEnd}T23:59:59`) || fallbackNowMs;
    const muscleStats = computeMuscleStats(
      activeSessions,
      lookup,
      7,
      endMs,
      training.settings.muscleSetTarget ?? 10
    );
    const underTrained = muscleStats.filter(m => m.underTrained);
    const heatTiers: Partial<Record<MuscleId, HeatmapIntensityTier>> = {};
    for (const ms of muscleStats) heatTiers[ms.id] = ms.tier;
    const weeklyBuckets = buildWeeklyWorkoutBuckets(activeSessions, 4, new Date(endMs));

    return {
      totalCount: activeSessions.length,
      workoutsInRange,
      volumeInRange,
      prsInRange,
      latestRangePr,
      latestAllTimePr,
      underTrained,
      heatTiers,
      weeklyBuckets,
    };
  }, [fallbackNowMs, range.days, todayStr, training, u]);
  return (
    <View style={styles.rootContainer}>
      <View style={styles.headerContainer}>
        <Text style={styles.headerTitle} accessibilityRole="header">
          Insights
        </Text>
        <View style={styles.weekPill}>
          <Pressable
            onPress={() => changeWeek(-1)}
            style={styles.weekChevron}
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
            style={styles.weekChevron}
            accessibilityRole="button"
            accessibilityLabel="Next week"
            accessibilityState={{ disabled: !range.canGoForward }}
          >
            <Ionicons
              name="chevron-forward"
              size={16}
              color={range.canGoForward ? Colors.textPrimary : Colors.textLight}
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
          {balance.filledAxes >= MIN_RADAR_AXES ? (
            <RadarChart
              axes={balance.axes.map(a => ({ label: a.label, value: a.value }))}
              entranceKey={`week-${periodOffset}`}
            />
          ) : (
            <BalanceBars axes={balance.axes.map(a => ({ label: a.label, value: a.value }))} />
          )}
        </MetricCard>

        <MetricCard
          title="Calories"
          description={`${range.label} · goal ${fmtInt(calories.goal ?? 0)} kcal`}
          value={calS ? fmtInt(calS.avg) : '–'}
          unit={calS?.partialToday ? 'kcal so far today' : 'kcal avg / day'}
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
          unit={stepS?.partialToday ? 'steps so far today' : 'steps avg / day'}
          trend={stepOverview.trend}
          note={stepOverview.note}
          empty={
            steps.hasData
              ? null
              : {
                  ...METRICS.steps.empty,
                  action: {
                    label: 'Add steps',
                    onPress: () => overlay?.openModal({ type: 'stepTracker' }),
                    color: Colors.steps,
                  },
                }
          }
          onDetails={() => openDetails('steps')}
        >
          <InsightMetricChart series={steps} {...chartProps} />
        </MetricCard>

        <MetricCard
          title="Water"
          description={`${range.label} · goal ${fmtLitres(water.goal ?? 0, 2)} L`}
          value={waterS ? fmtLitres(waterS.avg, 1) : '–'}
          unit={waterS?.partialToday ? 'L so far today' : 'L avg / day'}
          trend={waterOverview.trend}
          note={waterOverview.note}
          empty={
            water.hasData
              ? null
              : {
                  ...METRICS.water.empty,
                  action: {
                    label: 'Log water',
                    onPress: () => overlay?.openModal({ type: 'waterTracker' }),
                    color: Colors.water,
                  },
                }
          }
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
          empty={weightEmpty}
          onDetails={() => openDetails('weight')}
        >
          <InsightMetricChart series={weight} {...chartProps} />
        </MetricCard>

        {training && trainingInsights ? (
          <MetricCard
            title="Strength training"
            description={`Target ${training.settings.weeklyWorkoutGoal} sessions / wk · ${trainingInsights.totalCount} all-time`}
            value={String(trainingInsights.workoutsInRange)}
            unit={`${trainingInsights.workoutsInRange === 1 ? 'workout' : 'workouts'} this wk${
              trainingInsights.volumeInRange > 0
                ? ` · ${kgToDisplay(trainingInsights.volumeInRange, u)} ${u}`
                : ''
            }`}
            trend={
              trainingInsights.prsInRange > 0
                ? {
                    text: trainingInsights.latestRangePr
                      ? `${trainingInsights.prsInRange} PR${trainingInsights.prsInRange === 1 ? '' : 's'} · ${trainingInsights.latestRangePr}`
                      : `${trainingInsights.prsInRange} PR${trainingInsights.prsInRange === 1 ? '' : 's'} earned this week`,
                    tone: 'good',
                    icon: 'ribbon',
                  }
                : trainingInsights.latestAllTimePr
                  ? {
                      text: `Latest PR: ${trainingInsights.latestAllTimePr}`,
                      tone: 'neutral',
                      icon: 'ribbon-outline',
                    }
                  : null
            }
            note={
              trainingInsights.totalCount < MIN_SESSIONS_FOR_BALANCE
                ? 'Log a few more sessions to see your muscle balance'
                : trainingInsights.underTrained.length > 0
                  ? `Under-trained: ${trainingInsights.underTrained
                      .slice(0, 3)
                      .map(m => m.label)
                      .join(', ')}${
                      trainingInsights.underTrained.length > 3
                        ? ` +${trainingInsights.underTrained.length - 3}`
                        : ''
                    }`
                  : 'All muscle groups on track this week'
            }
            empty={
              trainingInsights.totalCount > 0
                ? null
                : {
                    message: 'No strength sessions yet',
                    hint: 'Start from Gym & Training on Today to log workouts and PRs.',
                  }
            }
            detailsLabel="Training progress"
            onDetails={() => overlay?.openModal({ type: 'trainingHub', initialScreen: 'progress' })}
          >
            {trainingInsights.totalCount > 0 ? (
              <View style={styles.trainingVisualRow}>
                <View style={styles.trainingBarsCard}>
                  <Text style={styles.trainingVisualLabel}>Workouts / wk</Text>
                  <View style={styles.trainingBarsRow}>
                    {trainingInsights.weeklyBuckets.map(b => {
                      const maxW = Math.max(
                        1,
                        training.settings.weeklyWorkoutGoal || 3,
                        ...trainingInsights.weeklyBuckets.map(x => x.workouts)
                      );
                      const h = Math.max(4, Math.round((b.workouts / maxW) * 44));
                      return (
                        <View key={b.weekStartDate} style={styles.trainingBarCol}>
                          <Svg width={16} height={46}>
                            <Rect
                              x={1}
                              y={46 - h}
                              width={14}
                              height={h}
                              rx={4}
                              fill={
                                b.workouts >= (training.settings.weeklyWorkoutGoal || 3)
                                  ? Colors.primary
                                  : Colors.training
                              }
                            />
                          </Svg>
                          <Text style={styles.trainingBarNum}>{b.workouts}</Text>
                        </View>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.trainingMapCard}>
                  <Text style={styles.trainingVisualLabel}>Muscle balance (7d)</Text>
                  <View style={styles.trainingMiniMaps}>
                    <BodyMap
                      sex={training.settings.bodyMapSex ?? 'male'}
                      side="front"
                      mode="heat"
                      heatTiers={trainingInsights.heatTiers}
                      height={70}
                    />
                    <BodyMap
                      sex={training.settings.bodyMapSex ?? 'male'}
                      side="back"
                      mode="heat"
                      heatTiers={trainingInsights.heatTiers}
                      height={70}
                    />
                  </View>
                </View>
              </View>
            ) : null}

            <Pressable
              onPress={() =>
                overlay?.openModal({ type: 'trainingHub', initialScreen: 'muscleHeatmap' })
              }
              style={styles.heatmapLinkRow}
              accessibilityRole="button"
              accessibilityLabel="Open muscle recovery heatmap"
              testID="insights-muscle-heatmap-btn"
            >
              <Ionicons name="body-outline" size={16} color={Colors.training} />
              <Text style={styles.heatmapLinkText}>View muscle recovery heatmap</Text>
              <Ionicons name="chevron-forward" size={14} color={Colors.training} />
            </Pressable>
          </MetricCard>
        ) : null}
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
    gap: 0,
    paddingHorizontal: 2,
    borderRadius: 999,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    elevation: 0,
  },
  weekChevron: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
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
  trainingVisualRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  trainingBarsCard: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
    backgroundColor: Colors.surfaceContainer,
    justifyContent: 'space-between',
    gap: 6,
  },
  trainingVisualLabel: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  trainingBarsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 4,
  },
  trainingBarCol: {
    alignItems: 'center',
    gap: 3,
    flex: 1,
  },
  trainingBarNum: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 10,
    color: Colors.textSecondary,
  },
  trainingMapCard: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
    backgroundColor: Colors.surfaceContainer,
    gap: 4,
  },
  trainingMiniMaps: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  heatmapLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: Colors.trainingLight,
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
  },
  heatmapLinkText: {
    flex: 1,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.trainingDark,
  },
});
