import React, { useState, useMemo, useRef, useCallback } from 'react';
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
import { METRICS } from '@/services/insights/metricRegistry';
import { macroShares } from '@/services/insights/macroShares';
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
import { BmiSummaryRow, WeightTrendSparkline, useWeight } from '@/features/weight';
import { kgToDisplay } from '@/utils/units';
import { useScrollRestore } from '@/hooks/useScrollRestore';
import { CalorieWeekSection } from '@/components/report/CalorieWeekSection';
import { GoalWeekSection } from '@/components/report/GoalWeekSection';
import { InsightSectionHeader } from '@/components/report/InsightSectionHeader';
import { fmtInt, fmtLitres } from '@/utils/format';
import { InsightCategoryDetail, type InsightCategory } from './InsightCategoryDetail';

export interface AnalyticsScreenProps {
  scrollRef?: React.RefObject<ScrollView | null>;
  initialScrollOffset?: number;
  onScrollPositionChange?: (offset: number) => void;
}

/** Muscle-balance notes need a few sessions of history before they mean anything. */
const MIN_SESSIONS_FOR_BALANCE = 3;

const DETAIL_CATEGORY: Record<InsightMetric, InsightCategory> = {
  calories: 'eating',
  water: 'hydration',
  steps: 'activity',
  weight: 'body',
};

type SectionKey = 'eating' | 'hydration' | 'activity' | 'body';

interface EmptyBlockProps {
  message: string;
  hint: string;
  action?: { label: string; onPress: () => void; color?: string };
}

/** Quiet empty state for a section: message, hint and an optional action. */
const EmptyBlock: React.FC<EmptyBlockProps> = ({ message, hint, action }) => (
  <View style={styles.empty}>
    <Text style={styles.emptyMessage}>{message}</Text>
    <Text style={styles.emptyHint}>{hint}</Text>
    {action ? (
      <Pressable
        onPress={action.onPress}
        accessibilityRole="button"
        accessibilityLabel={action.label}
        style={[styles.emptyAction, action.color ? { backgroundColor: action.color } : null]}
      >
        <Text style={styles.emptyActionText}>{action.label}</Text>
      </Pressable>
    ) : null}
  </View>
);

const sentenceCase = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();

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

  const [detailMetric, setDetailMetric] = useState<InsightMetric | null>(null);
  // The detail screen slides over the charts; Android back slides it out
  const detailStack = useSubScreenStack<'detail'>();
  const [fallbackNowMs] = useState(() => Date.now());

  // Quick stats scroll to their section; the parent's ref wins so tab switches still restore
  const internalScrollRef = useRef<ScrollView>(null);
  const activeScrollRef = scrollRef ?? internalScrollRef;
  const sectionY = useRef<Partial<Record<SectionKey, number>>>({});
  const scrollToSection = useCallback(
    (key: SectionKey) => {
      haptics.selection();
      const y = sectionY.current[key];
      if (y === undefined) return;
      activeScrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
    },
    [activeScrollRef]
  );

  const onSectionLayout = useCallback((key: SectionKey, y: number) => {
    sectionY.current[key] = y;
  }, []);

  // Preserve scroll offset if mounted from tab switch
  const handleScroll = useScrollRestore(
    activeScrollRef,
    initialScrollOffset,
    onScrollPositionChange
  );

  const ctx = useMemo(() => ({ dailyLogs, userGoals, todayStr }), [dailyLogs, userGoals, todayStr]);
  const calories = useMemo(() => buildMetricSeries('calories', range.days, ctx), [range.days, ctx]);
  const steps = useMemo(() => buildMetricSeries('steps', range.days, ctx), [range.days, ctx]);
  const water = useMemo(() => buildMetricSeries('water', range.days, ctx), [range.days, ctx]);
  // Like-for-like comparison against last week (the same finished days), shared with Details
  const calChange = useMemo(
    () => buildMetricComparison('calories', range, prevRange, ctx),
    [range, prevRange, ctx]
  );
  const stepChange = useMemo(
    () => buildMetricComparison('steps', range, prevRange, ctx),
    [range, prevRange, ctx]
  );
  const waterChange = useMemo(
    () => buildMetricComparison('water', range, prevRange, ctx),
    [range, prevRange, ctx]
  );

  const changeWeek = (delta: number) => {
    const next = Math.min(0, periodOffset + delta);
    if (next === periodOffset) return;
    haptics.selection();
    setPeriodOffset(next);
  };

  const openDetails = (metric: InsightMetric) => {
    haptics.selection();
    setDetailMetric(metric);
    detailStack.open('detail');
  };

  const verdict = buildWeekVerdict({ calorie: calories.summary, currentWeek: periodOffset === 0 });

  const calS = calories.summary;
  const shares = macroShares(calories.macroAvg);
  const stepS = steps.summary;
  const waterS = water.summary;

  const enoughCalorieDays = !!calS && calS.logged >= 3 && calS.logged * 2 >= calS.completeBuckets;
  // Weight is not a weekly number: Body always shows the latest weigh-in and the 90-day trend
  const wt = useWeight();
  const u = wt.unit;
  const weightEmpty = wt.hasRecordedWeight
    ? null
    : {
        message: METRICS.weight.empty.message,
        hint: METRICS.weight.empty.hint,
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
      sessionsThroughRange: activeSessions.filter(s => s.date <= weekEnd).length,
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

  const quickStats: {
    key: SectionKey;
    icon: React.ComponentProps<typeof Ionicons>['name'];
    color: string;
    value: string;
    unit: string;
    goTo: string;
  }[] = [
    {
      key: 'eating',
      icon: 'flame',
      color: Colors.primary,
      value: calS ? fmtInt(calS.avg) : '–',
      unit: 'kcal/day',
      goTo: 'Go to Eating',
    },
    {
      key: 'hydration',
      icon: 'water',
      color: Colors.water,
      value: waterS ? fmtLitres(waterS.avg, 1) : '–',
      unit: 'L/day',
      goTo: 'Go to Hydration',
    },
    {
      key: 'activity',
      icon: 'footsteps',
      color: Colors.steps,
      value: stepS ? fmtInt(stepS.avg) : '–',
      unit: 'steps/day',
      goTo: 'Go to Activity',
    },
    {
      key: 'body',
      icon: 'scale-outline',
      color: Colors.weight,
      value: wt.hasRecordedWeight ? wt.displayCurrentWeight : '–',
      unit: wt.unit,
      goTo: 'Go to Body',
    },
  ];

  const caloriesEmpty = calories.hasData
    ? null
    : {
        ...METRICS.calories.empty,
        message:
          periodOffset === 0
            ? METRICS.calories.empty.message
            : 'No meals logged in the selected week',
        hint:
          periodOffset === 0
            ? METRICS.calories.empty.hint
            : 'Switch to the current week to log food.',
        action:
          periodOffset === 0
            ? { label: 'Log food', onPress: () => overlay?.openModal({ type: 'foodLog' }) }
            : undefined,
      };

  const macroItems = shares
    ? [
        { name: 'Protein', color: Colors.protein, m: shares.protein },
        { name: 'Carbs', color: Colors.carbs, m: shares.carbs },
        { name: 'Fat', color: Colors.fat, m: shares.fat },
      ]
    : [];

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
        ref={activeScrollRef}
        style={styles.scrollArea}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 16, 96) },
        ]}
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        <View style={styles.card} testID="insight-card-summary">
          <Text style={styles.eyebrow}>{sentenceCase(verdict.eyebrow)}</Text>
          <Text style={styles.headline}>{verdict.headline.replace(/\s*\n\s*/g, ' ')}</Text>
          <Text style={styles.verdictBody}>{verdict.body}</Text>
          <View style={styles.statsRow}>
            {quickStats.map(stat => (
              <Pressable
                key={stat.key}
                onPress={() => scrollToSection(stat.key)}
                style={styles.statItem}
                accessibilityRole="button"
                accessibilityLabel={stat.goTo}
                testID={`insights-stat-${stat.key}`}
              >
                <View style={styles.statValueRow}>
                  <Ionicons name={stat.icon} size={14} color={stat.color} />
                  <Text style={styles.statValue}>{stat.value}</Text>
                </View>
                <Text style={styles.statLabel}>{stat.unit}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View
          style={styles.card}
          testID="insight-card-eating"
          onLayout={e => onSectionLayout('eating', e.nativeEvent.layout.y)}
        >
          <InsightSectionHeader
            title="Eating"
            icon="restaurant-outline"
            color={Colors.primary}
            tint={Colors.primaryLight}
            onDetails={() => openDetails('calories')}
          />
          <CalorieWeekSection
            hideHeader
            series={calories}
            days={range.days}
            todayStr={todayStr}
            rangeLabel={range.label}
            change={enoughCalorieDays ? calChange : null}
            onDetails={() => openDetails('calories')}
            empty={caloriesEmpty}
          />

          <View style={styles.subBlock}>
            <Text style={styles.plainLabel}>Protein and macros</Text>
            {shares && calories.macroAvg ? (
              <View style={styles.macroBlock}>
                <View
                  style={styles.macroBar}
                  accessible
                  accessibilityRole="image"
                  accessibilityLabel={`Macro split by energy: ${macroItems
                    .map(i => `${i.name.toLowerCase()} ${Math.round(i.m.share * 100)} percent`)
                    .join(', ')}`}
                >
                  {macroItems
                    .filter(i => i.m.share > 0)
                    .map(i => (
                      <View
                        key={i.name}
                        style={[styles.macroSegment, { flex: i.m.share, backgroundColor: i.color }]}
                      />
                    ))}
                </View>
                <View style={styles.macroItems}>
                  {macroItems.map(i => (
                    <View key={i.name} style={styles.macroItem}>
                      <View style={[styles.macroDot, { backgroundColor: i.color }]} />
                      <Text style={styles.macroItemText}>{`${i.name} ${fmtInt(i.m.grams)} g`}</Text>
                    </View>
                  ))}
                </View>
                <Text style={styles.proteinLine}>
                  {`Protein ${fmtInt(calories.macroAvg.protein)} of ${fmtInt(calories.macroAvg.targets.protein)} g ${
                    calS?.partialToday ? 'so far today' : 'a day'
                  }`}
                </Text>
              </View>
            ) : (
              <EmptyBlock
                message={calories.hasData ? 'No macros recorded' : 'No macros yet'}
                hint={
                  calories.hasData
                    ? 'Log foods with macro information to see your split.'
                    : 'Log food from Today to see your split.'
                }
              />
            )}
          </View>
        </View>

        <View
          style={styles.card}
          testID="insight-card-hydration"
          onLayout={e => onSectionLayout('hydration', e.nativeEvent.layout.y)}
        >
          <InsightSectionHeader
            title="Hydration"
            icon="water-outline"
            color={Colors.water}
            tint={Colors.waterLight}
            onDetails={() => openDetails('water')}
          />
          <GoalWeekSection
            label="Water"
            values={water.values}
            goal={water.goal}
            elapsed={water.elapsed}
            summary={waterS}
            days={range.days}
            todayStr={todayStr}
            color={Colors.water}
            formatValue={ml => fmtLitres(ml, 1)}
            unitPerDay="L a day"
            unitSoFar="L so far today"
            unitLabel="L"
            change={waterChange}
            empty={
              water.hasData
                ? null
                : {
                    ...METRICS.water.empty,
                    message:
                      periodOffset === 0
                        ? METRICS.water.empty.message
                        : 'No drinks logged in the selected week',
                    hint:
                      periodOffset === 0
                        ? METRICS.water.empty.hint
                        : 'Switch to the current week to log water.',
                    action:
                      periodOffset === 0
                        ? {
                            label: 'Log water',
                            onPress: () => overlay?.openModal({ type: 'waterTracker' }),
                            color: Colors.water,
                          }
                        : undefined,
                  }
            }
          />
        </View>

        <View
          style={styles.card}
          testID="insight-card-activity"
          onLayout={e => onSectionLayout('activity', e.nativeEvent.layout.y)}
        >
          <InsightSectionHeader
            title="Activity"
            icon="walk-outline"
            color={Colors.steps}
            tint={Colors.stepsLight}
            onDetails={() => openDetails('steps')}
          />
          <GoalWeekSection
            label="Steps"
            values={steps.values}
            goal={steps.goal}
            elapsed={steps.elapsed}
            summary={stepS}
            days={range.days}
            todayStr={todayStr}
            color={Colors.steps}
            formatValue={fmtInt}
            unitPerDay="steps a day"
            unitSoFar="steps so far today"
            unitLabel="steps"
            change={stepChange}
            empty={
              steps.hasData
                ? null
                : {
                    ...METRICS.steps.empty,
                    message:
                      periodOffset === 0
                        ? METRICS.steps.empty.message
                        : 'No steps in the selected week',
                    hint:
                      periodOffset === 0
                        ? METRICS.steps.empty.hint
                        : 'Switch to the current week to add steps.',
                    action:
                      periodOffset === 0
                        ? {
                            label: 'Add steps',
                            onPress: () => overlay?.openModal({ type: 'stepTracker' }),
                            color: Colors.steps,
                          }
                        : undefined,
                  }
            }
          />

          {training && trainingInsights ? (
            <View style={styles.trainingBlock}>
              <View style={styles.trainingHeaderRow}>
                <Text style={styles.plainLabel}>Strength training</Text>
                <Pressable
                  onPress={() =>
                    overlay?.openModal({ type: 'trainingHub', initialScreen: 'progress' })
                  }
                  hitSlop={{ top: 10, bottom: 10, left: 12, right: 12 }}
                  accessibilityRole="button"
                  accessibilityLabel="Training progress"
                  style={styles.trainingLink}
                >
                  <Text style={styles.trainingLinkText}>Workouts</Text>
                  <Ionicons name="chevron-forward" size={14} color={Colors.training} />
                </Pressable>
              </View>
              <Text style={styles.trainingDescription}>
                {`Target ${training.settings.weeklyWorkoutGoal} sessions / wk · ${trainingInsights.totalCount} all-time`}
              </Text>

              {trainingInsights.workoutsInRange > 0 ? (
                <>
                  <View style={styles.trainingValueRow}>
                    <Text style={styles.trainingValue}>
                      {String(trainingInsights.workoutsInRange)}
                    </Text>
                    <Text style={styles.trainingUnit}>
                      {`${trainingInsights.workoutsInRange === 1 ? 'workout' : 'workouts'} ${periodOffset === 0 ? 'this week' : 'in selected week'}${
                        trainingInsights.volumeInRange > 0
                          ? ` · ${kgToDisplay(trainingInsights.volumeInRange, u)} ${u}`
                          : ''
                      }`}
                    </Text>
                  </View>

                  {trainingInsights.totalCount > 0 ? (
                    <View style={styles.trainingVisualRow}>
                      <View style={styles.trainingBars}>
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

                      <View style={styles.trainingMap}>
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

                  {trainingInsights.prsInRange > 0 ? (
                    <View style={styles.trendRow}>
                      <Text style={styles.trendText}>
                        {trainingInsights.latestRangePr
                          ? `${trainingInsights.prsInRange} PR${trainingInsights.prsInRange === 1 ? '' : 's'} · ${trainingInsights.latestRangePr}`
                          : `${trainingInsights.prsInRange} PR${trainingInsights.prsInRange === 1 ? '' : 's'} earned ${periodOffset === 0 ? 'this week' : 'in selected week'}`}
                      </Text>
                      <Ionicons name="ribbon" size={15} color={Colors.success} />
                    </View>
                  ) : periodOffset === 0 && trainingInsights.latestAllTimePr ? (
                    <View style={styles.trendRow}>
                      <Text
                        style={styles.trendText}
                      >{`Latest PR: ${trainingInsights.latestAllTimePr}`}</Text>
                      <Ionicons name="ribbon-outline" size={15} color={Colors.textSecondary} />
                    </View>
                  ) : null}
                  <Text style={styles.trainingNote}>
                    {trainingInsights.sessionsThroughRange < MIN_SESSIONS_FOR_BALANCE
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
                        : `All muscle groups on track ${periodOffset === 0 ? 'this week' : 'in selected week'}`}
                  </Text>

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
                </>
              ) : (
                <EmptyBlock
                  message={
                    periodOffset === 0
                      ? 'No strength sessions this week'
                      : 'No strength sessions in the selected week'
                  }
                  hint={
                    periodOffset === 0
                      ? 'Log a workout to see your training progress.'
                      : 'Choose another week to see your training progress.'
                  }
                />
              )}
            </View>
          ) : null}
        </View>

        <View
          style={styles.card}
          testID="insight-card-body"
          onLayout={e => onSectionLayout('body', e.nativeEvent.layout.y)}
        >
          <InsightSectionHeader
            title="Body"
            icon="body-outline"
            color={Colors.weight}
            tint={Colors.weightLight}
            onDetails={() => openDetails('weight')}
          />
          <Text style={styles.plainLabel}>Weight</Text>
          {weightEmpty ? (
            <EmptyBlock {...weightEmpty} />
          ) : (
            <View>
              <View style={styles.weightValueRow}>
                <Text style={styles.weightValue}>{wt.displayCurrentWeight}</Text>
                <Text style={styles.weightUnit}>{wt.unit}</Text>
              </View>
              <Text style={styles.weightSub}>
                {wt.hasDelta ? (
                  <Text style={{ color: wt.deltaTowardGoal ? Colors.weightLoss : Colors.weight }}>
                    {`${wt.isGain ? '+' : '−'}${wt.displayDelta} ${wt.unit} `}
                  </Text>
                ) : null}
                {[
                  wt.hasDelta ? wt.deltaSinceLabel : null,
                  wt.lastWeighInLabel ? `weighed ${wt.lastWeighInLabel}` : null,
                  `goal ${wt.displayTargetWeight} ${wt.unit}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              {wt.trendPoints.length >= 2 ? (
                <View style={styles.sparkWrap}>
                  <WeightTrendSparkline
                    points={wt.trendPoints}
                    goalKg={wt.targetWeightKg}
                    goalLabel={`Goal ${wt.displayTargetWeight}`}
                    surfaceColor={Colors.card}
                    today={todayStr}
                    accessibilityLabel={`Weight trend over the last 90 days, ${wt.trendPoints.length} weigh-ins, goal ${wt.displayTargetWeight} ${wt.unit}`}
                  />
                </View>
              ) : null}
            </View>
          )}
          <BmiSummaryRow
            variant="plain"
            onPress={() => overlay?.openModal({ type: 'bmi' })}
            style={styles.bmiRow}
          />
        </View>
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
          <InsightCategoryDetail
            category={DETAIL_CATEGORY[detailMetric]}
            initialWeekOffset={periodOffset}
            onClose={detailStack.close}
          />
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
    width: 48,
    height: 48,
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
    gap: 14,
  },
  eyebrow: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.textSecondary },
  headline: {
    marginTop: 2,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 20,
    lineHeight: 26,
    color: Colors.textPrimary,
  },
  verdictBody: {
    marginTop: 4,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
  },
  statsRow: { flexDirection: 'row', marginTop: 14 },
  statItem: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 2 },
  statValueRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statValue: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  statLabel: { fontFamily: Fonts.urbanist.medium, fontSize: 11, color: Colors.textSecondary },
  card: {
    padding: 16,
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    elevation: 0,
  },
  subBlock: {
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderWhisper,
  },
  plainLabel: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.textSecondary },
  macroBlock: { marginTop: 10, gap: 12 },
  macroBar: { flexDirection: 'row', height: 8, gap: 4 },
  macroSegment: { height: 8, borderRadius: 4 },
  macroItems: { flexDirection: 'row', justifyContent: 'space-between' },
  macroItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  macroDot: { width: 8, height: 8, borderRadius: 4, elevation: 0 },
  macroItemText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.textPrimary },
  proteinLine: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.textSecondary },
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
  emptyActionText: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 14,
    color: Colors.textInverse,
  },
  trainingBlock: {
    marginTop: 4,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderWhisper,
  },
  trainingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  trainingLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 2 },
  trainingLinkText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.training },
  trainingDescription: {
    marginTop: -6,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  trainingValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 8 },
  trainingValue: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.6,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  trainingUnit: {
    flexShrink: 1,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  trainingVisualRow: { flexDirection: 'row', gap: 24, marginTop: 14 },
  trainingBars: { flex: 1, justifyContent: 'space-between', gap: 6 },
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
  trainingBarCol: { alignItems: 'center', gap: 3, flex: 1 },
  trainingBarNum: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 10,
    color: Colors.textSecondary,
  },
  trainingMap: { flex: 1, gap: 4 },
  trainingMiniMaps: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  trendRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  trendText: { fontFamily: Fonts.urbanist.bold, fontSize: 13, color: Colors.textPrimary },
  trainingNote: {
    marginTop: 4,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  heatmapLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    marginTop: 4,
  },
  heatmapLinkText: {
    flex: 1,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.trainingDark,
  },
  weightValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 2 },
  weightValue: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.6,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  weightUnit: { fontFamily: Fonts.urbanist.semiBold, fontSize: 15, color: Colors.textSecondary },
  weightSub: {
    marginTop: 2,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  weightNote: {
    marginTop: 2,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  sparkWrap: { marginTop: 14 },
  bmiRow: { marginHorizontal: 0, marginTop: 16 },
});
