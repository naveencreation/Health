import React, { useState, useMemo, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { InsightsPalette as P } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { useDailyLog, useGoals } from '@/context';
import { haptics } from '@/utils/haptics';
import { CrossFade } from '@/components/motion';
import { Layout } from '@/theme/motion';
import { buildPeriodRange, type ReportTimeframe } from '@/services/insights/periodRange';
import { buildMetricSeries } from '@/features/insights';
import type { InsightMetric } from '@/services/insights/metricSeries.types';
import { SlideInSubScreen, DeferUntilOpened } from '@/components/common/SlideInSubScreen';
import { useSubScreenStack } from '@/navigation/useSubScreenStack';
import { useOptionalOverlayActions } from '@/navigation/OverlayContext';
import { useOptionalTraining } from '@/features/training/hooks/useTraining';
import { useWeight } from '@/features/weight';
import { buildJourneyTrack } from '@/features/weight/services/journeyTrack';
import { useProGate, ProPaywallModal } from '@/features/subscription';
import { useScrollRestoreProps } from '@/hooks/useScrollRestore';
import { useIsOffline } from '@/hooks/useIsOffline';
import { findLastSavedAt, formatLastSaved } from '@/services/insights/lastSaved';
import { countSessionsInDates } from '@/services/insights/workoutCount';
import {
  buildPartialReflection,
  buildPeriodReflection,
  type HabitStat,
} from '@/services/insights/periodReflection';
import {
  findLatestRecordedOffset,
  goalStatus,
  periodCoverage,
  selectOverviewState,
} from '@/services/insights/overviewState';
import { emptyPeriodLabel, weekRangeLabel, withinPhrase } from '@/services/insights/periodLabels';
import { findLastWeighIn } from '@/services/insights/lastWeighIn';
import { weightPointsPerDay } from '@/features/weight/services/weightLine';
import { buildTrainingOverview } from '@/services/insights/trainingOverview';
import { kgToDisplay } from '@/utils/units';
import { SHORT_MONTHS, parseDateString, toDateString } from '@/utils/dateUtils';
import { monthOffsetFor } from '@/services/insights/habitConsistency';
import { yearCoverageLabel } from '@/services/insights/periodBreakdown';
import { buildMonthOverview } from '@/features/insights/services/monthOverview';
import { buildYearOverview } from '@/features/insights/services/yearOverview';
import { buildWeightCardView } from '@/features/insights/services/weightCardView';
import { InsightCategoryDetail, type InsightCategory } from './InsightCategoryDetail';
import { OverviewHeader } from '@/features/insights/components/OverviewHeader';
import { ReflectionHero } from '@/features/insights/components/ReflectionHero';
import { SectionTitle } from '@/features/insights/components/OverviewParts';
import { NutritionCard } from '@/features/insights/components/NutritionCard';
import { HydrationCard } from '@/features/insights/components/HydrationCard';
import { MovementCard } from '@/features/insights/components/MovementCard';
import { TrainingCard } from '@/features/insights/components/TrainingCard';
import { BodyWeightCard } from '@/features/insights/components/BodyWeightCard';
import { FirstTimeSections } from '@/features/insights/components/FirstTimeSections';
import { EmptyPeriodSections } from '@/features/insights/components/EmptyPeriodSections';
import { GoalBanner, PartialNotice } from '@/features/insights/components/StateParts';
import {
  LastKnownWeightCard,
  NoGoalWeightCard,
} from '@/features/insights/components/BodyWeightStateCards';
import { InsightCardBoundary } from '@/features/insights/components/InsightCardBoundary';
import { InsightsSkeleton } from '@/features/insights/components/InsightsSkeleton';
import { LastSavedRow, OfflineBanner } from '@/features/insights/components/OfflineParts';
import { MonthSections } from '@/features/insights/components/MonthSections';
import { YearSections } from '@/features/insights/components/YearSections';

export interface AnalyticsScreenProps {
  scrollRef?: React.RefObject<ScrollView | null>;
  initialScrollOffset?: number;
  onScrollPositionChange?: (offset: number) => void;
  /** First-time state: takes the user to where entries are logged (the Today tab) */
  onLogFirstEntry?: () => void;
  /** Opens My goals; used by the goals-missing banner and every Set goal link */
  onOpenGoals?: () => void;
  /** Empty-period state: opens the Today tab, where the day-by-day entries live */
  onOpenToday?: () => void;
}

const DETAIL_CATEGORY: Record<InsightMetric, InsightCategory> = {
  calories: 'eating',
  water: 'hydration',
  steps: 'activity',
  weight: 'body',
};

const PERIOD_WORD: Record<ReportTimeframe, 'week' | 'month' | 'year'> = {
  weekly: 'week',
  monthly: 'month',
  yearly: 'year',
};
const HERO_EYEBROW: Record<ReportTimeframe, string> = {
  weekly: 'Your weekly reflection',
  monthly: 'Your monthly reflection',
  yearly: 'Your year in review',
};

const SAVED_EYEBROW: Record<ReportTimeframe, string> = {
  weekly: 'Your saved weekly reflection',
  monthly: 'Your saved monthly reflection',
  yearly: 'Your saved year in review',
};

const habitStat = (summary: { hits: number; logged: number } | null | undefined): HabitStat =>
  summary && summary.logged > 0
    ? { ratio: summary.hits / summary.logged, logged: summary.logged }
    : { ratio: null, logged: 0 };

const AnalyticsScreenComponent: React.FC<AnalyticsScreenProps> = ({
  scrollRef,
  initialScrollOffset = 0,
  onScrollPositionChange,
  onLogFirstEntry,
  onOpenGoals,
  onOpenToday,
}) => {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { dailyLogs, todayStr, isDailyLogHydrated } = useDailyLog();
  // Logs and goals are still being read from this device and the cloud. Only an explicit false
  // counts: a store that does not report the flag is treated as ready.
  const isLoading = isDailyLogHydrated === false;
  const offline = useIsOffline();
  const { userGoals } = useGoals();
  const training = useOptionalTraining();
  const { isTimeframeLocked, guardTimeframe, paywallVisible, closePaywall } = useProGate();

  const [timeframe, setTimeframe] = useState<ReportTimeframe>('weekly');
  // Periods back from the current one (0 = this week / month / year)
  const [periodOffset, setPeriodOffset] = useState(0);
  const range = useMemo(
    () => buildPeriodRange(timeframe, periodOffset, todayStr, dailyLogs),
    [timeframe, periodOffset, todayStr, dailyLogs]
  );
  const periodWord = PERIOD_WORD[timeframe];
  const isCurrent = periodOffset === 0;

  const [detailMetric, setDetailMetric] = useState<InsightMetric | null>(null);
  // The detail screen slides over the overview; Android back slides it out
  const detailStack = useSubScreenStack<'detail'>();

  const internalScrollRef = useRef<ScrollView>(null);
  const activeScrollRef = scrollRef ?? internalScrollRef;
  const scrollRestoreProps = useScrollRestoreProps(
    activeScrollRef,
    initialScrollOffset,
    onScrollPositionChange
  );

  const ctx = useMemo(() => ({ dailyLogs, userGoals, todayStr }), [dailyLogs, userGoals, todayStr]);
  const calories = useMemo(() => buildMetricSeries('calories', range.days, ctx), [range.days, ctx]);
  const steps = useMemo(() => buildMetricSeries('steps', range.days, ctx), [range.days, ctx]);
  const water = useMemo(() => buildMetricSeries('water', range.days, ctx), [range.days, ctx]);

  const changeTimeframe = async (tf: ReportTimeframe) => {
    if (!(await guardTimeframe(tf))) return;
    if (tf === timeframe) return;
    haptics.selection();
    setTimeframe(tf);
    setPeriodOffset(0);
    // A taller or shorter period would otherwise clamp the offset abruptly
    activeScrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const changePeriod = (delta: number) => {
    const next = Math.min(0, periodOffset + delta);
    if (next === periodOffset) return;
    haptics.selection();
    setPeriodOffset(next);
  };

  const goToCurrent = () => {
    if (isCurrent) return;
    haptics.selection();
    setPeriodOffset(0);
  };

  const openDetails = useCallback(
    (metric: InsightMetric) => {
      haptics.selection();
      setDetailMetric(metric);
      detailStack.open('detail');
    },
    [detailStack]
  );

  // Workouts live in the training module: open its progress screen (the Movement page is steps only)
  const overlay = useOptionalOverlayActions();
  const openTraining = useCallback(() => {
    if (!overlay) {
      openDetails('steps');
      return;
    }
    haptics.selection();
    overlay.openModal({ type: 'trainingHub', initialScreen: 'progress' });
  }, [overlay, openDetails]);

  // Week reads 'This week' / 'Last week'; Month and Year always print their name ('November 2026')
  const periodLabel =
    timeframe !== 'weekly'
      ? range.label
      : isCurrent
        ? `This ${periodWord}`
        : periodOffset === -1
          ? `Last ${periodWord}`
          : range.label;
  const viewedYear = parseDateString(range.allDates[0]).getFullYear();
  const periodSubLabel = timeframe === 'yearly' ? yearCoverageLabel(viewedYear, todayStr) : null;

  // Weight is not a period number: the card always shows the latest weigh-in and the journey
  const wt = useWeight();
  const u = wt.unit;
  const fmtWeight = (v: number) => `${+v.toFixed(1)} ${u}`;

  const trainingCount = useMemo(
    () => (training ? countSessionsInDates(training.sessions, range.allDates) : 0),
    [training, range.allDates]
  );
  const trainingOverview = training
    ? buildTrainingOverview({
        count: trainingCount,
        weeklyGoal: training.settings.weeklyWorkoutGoal,
        timeframe,
        periodDays: range.allDates.length,
        isCurrent,
      })
    : null;

  const sessionList = training?.sessions ?? null;
  const overviewState = useMemo(
    () => selectOverviewState({ dailyLogs, sessions: sessionList, periodDates: range.allDates }),
    [dailyLogs, sessionList, range.allDates]
  );
  const coverage = useMemo(
    () => periodCoverage(dailyLogs, range.allDates, todayStr),
    [dailyLogs, range.allDates, todayStr]
  );
  const isNormal = overviewState === 'normal';
  const isPartial = isNormal && coverage.partial;
  const lastSaved = useMemo(
    () => (offline ? findLastSavedAt(dailyLogs) : null),
    [offline, dailyLogs]
  );
  const goals = goalStatus(userGoals, training ? training.settings.weeklyWorkoutGoal : null);
  const goalsMissing = isNormal && goals.missing.length > 0;
  const latestOffset = useMemo(
    () =>
      overviewState === 'empty-period'
        ? findLatestRecordedOffset({
            timeframe,
            offset: periodOffset,
            todayStr,
            dailyLogs,
            sessions: sessionList,
          })
        : null,
    [overviewState, timeframe, periodOffset, todayStr, dailyLogs, sessionList]
  );
  const openGoals = () => {
    onOpenGoals?.();
  };
  const viewLatest = () => {
    if (latestOffset === null) return;
    setPeriodOffset(latestOffset);
  };
  const openToday = onOpenToday
    ? () => {
        haptics.selection();
        onOpenToday();
      }
    : undefined;

  const partialReflection = isPartial
    ? buildPartialReflection({
        elapsed: coverage.elapsed,
        loggedDays: {
          steps: coverage.stepDays,
          water: coverage.waterDays,
          calories: coverage.foodDays,
        },
      })
    : null;

  // The current period keeps 'This week' etc.; the states print the range for other periods
  const shownLabel =
    periodOffset === 0
      ? periodLabel
      : overviewState === 'empty-period'
        ? emptyPeriodLabel(timeframe, range.allDates, range.label)
        : isPartial && timeframe === 'weekly'
          ? weekRangeLabel(range.allDates, 'long')
          : periodLabel;

  const reflection = buildPeriodReflection({
    period: periodWord,
    isCurrent,
    saved: offline,
    habits: {
      steps: habitStat(steps.summary),
      water: habitStat(water.summary),
      calories: habitStat(calories.summary),
      training:
        trainingOverview && trainingCount > 0
          ? { ratio: Math.min(1, trainingCount / trainingOverview.target), logged: trainingCount }
          : { ratio: null, logged: 0 },
    },
  });

  const bucketNoun: 'days' | 'months' = timeframe === 'yearly' ? 'months' : 'days';
  const loggedCount = (values: (number | null)[]) => values.filter(v => (v ?? 0) > 0).length;
  const stepHits = steps.values.map(v => (v ?? 0) > 0 && (v ?? 0) >= steps.goal);

  const weightChangeText = (() => {
    if (!wt.hasRecordedWeight || !(wt.startWeightKg > 0)) return null;
    const abs = kgToDisplay(Math.abs(wt.totalChangeKg), u).toFixed(1);
    const sign = wt.totalChangeKg < 0 ? '−' : wt.totalChangeKg > 0 ? '+' : '';
    return `${sign}${abs} ${u}`;
  })();
  const journey = wt.hasRecordedWeight
    ? buildJourneyTrack(
        parseFloat(wt.displayStartWeight),
        wt.targetWeightKg > 0 ? parseFloat(wt.displayTargetWeight) : null,
        parseFloat(wt.displayCurrentWeight)
      )
    : null;

  // The weigh-ins inside the viewed period (oldest first), for the weight cards of the state modifiers
  const periodWeighIns = weightPointsPerDay(
    dailyLogs,
    range.allDates[0],
    range.allDates[range.allDates.length - 1],
    todayStr
  ).map(p => ({ date: p.date, value: +kgToDisplay(p.kg, u).toFixed(1) }));
  // Partial data and no weigh-in in the week: show the last earlier one, labelled as such
  const lastKnownWeight = (() => {
    if (!isPartial || timeframe !== 'weekly' || periodWeighIns.length > 0) return null;
    const before = parseDateString(range.allDates[0]);
    before.setDate(before.getDate() - 1);
    const hit = findLastWeighIn(dailyLogs, toDateString(before));
    if (!hit) return null;
    const d = parseDateString(hit.dateStr);
    return {
      value: kgToDisplay(hit.weightKg, u).toFixed(1),
      dateLabel: `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}`,
      goalLabel:
        wt.targetWeightKg > 0 ? `Goal · ${fmtWeight(parseFloat(wt.displayTargetWeight))}` : null,
    };
  })();

  const monthData = useMemo(
    () =>
      timeframe === 'monthly'
        ? buildMonthOverview({ range, dailyLogs, userGoals, todayStr, sessions: sessionList })
        : null,
    [timeframe, range, dailyLogs, userGoals, todayStr, sessionList]
  );
  const yearData = useMemo(
    () =>
      timeframe === 'yearly'
        ? buildYearOverview({ range, dailyLogs, userGoals, todayStr, sessions: sessionList })
        : null,
    [timeframe, range, dailyLogs, userGoals, todayStr, sessionList]
  );
  const goalFields = {
    unit: u,
    isCurrent,
    startWeightKg: wt.startWeightKg,
    targetWeightKg: wt.targetWeightKg,
    goalReached: wt.goalReached,
    toGoKg: wt.toGoKg,
    pastGoalKg: wt.pastGoalKg,
  };
  const monthWeight = monthData
    ? buildWeightCardView({
        ...goalFields,
        timeframe: 'monthly',
        last: monthData.weight.last,
        changeKg: monthData.weight.change,
        dayPoints: monthData.weight.points,
      })
    : null;
  const yearWeight = yearData
    ? buildWeightCardView({
        ...goalFields,
        timeframe: 'yearly',
        last: yearData.weight.last,
        changeKg: yearData.weight.change,
        monthPoints: yearData.weight.monthly,
        firstOfYearKg: yearData.weight.first?.kg ?? null,
      })
    : null;

  // A month tile in the Year view opens the Month tab at that month
  const openMonth = (monthIndex: number) => {
    haptics.selection();
    setTimeframe('monthly');
    setPeriodOffset(Math.min(0, monthOffsetFor(viewedYear, monthIndex, todayStr)));
  };

  return (
    <View style={styles.root}>
      <ScrollView
        ref={activeScrollRef}
        style={styles.scrollArea}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 16, 96) },
        ]}
        showsVerticalScrollIndicator={false}
        {...scrollRestoreProps}
      >
        <OverviewHeader
          timeframe={timeframe}
          isLocked={isTimeframeLocked}
          onTimeframe={changeTimeframe}
          periodWord={periodWord}
          periodLabel={shownLabel}
          periodSubLabel={periodSubLabel}
          isCurrent={isCurrent}
          canGoForward={range.canGoForward}
          onPrev={() => changePeriod(-1)}
          onNext={() => changePeriod(1)}
          onToday={goToCurrent}
        />

        {offline && !isLoading ? <OfflineBanner /> : null}

        <Animated.View layout={Layout.reflow()}>
          <CrossFade transitionKey={`${isLoading ? 'sk' : 'ok'}-${timeframe}-${periodOffset}`}>
            {isLoading ? (
              <InsightsSkeleton
                timeframe={timeframe}
                eyebrow={HERO_EYEBROW[timeframe]}
                showTraining={Boolean(training)}
              />
            ) : overviewState === 'first-time' ? (
              <FirstTimeSections onLogFirstEntry={onLogFirstEntry} />
            ) : overviewState === 'empty-period' ? (
              <EmptyPeriodSections
                periodWord={periodWord}
                within={withinPhrase(timeframe, range.allDates, range.label)}
                hasTraining={Boolean(training)}
                onViewLatest={latestOffset === null ? null : viewLatest}
                onChooseDate={isCurrent ? null : goToCurrent}
                onOpenPast={openToday}
              />
            ) : (
              <>
                <ReflectionHero
                  eyebrow={offline ? SAVED_EYEBROW[timeframe] : HERO_EYEBROW[timeframe]}
                  headline={
                    partialReflection
                      ? partialReflection.headline
                      : goalsMissing
                        ? 'Find your own rhythm.'
                        : reflection.headline
                  }
                  body={
                    partialReflection
                      ? partialReflection.body
                      : goalsMissing
                        ? 'Your recorded habits tell a story, even before you choose your targets.'
                        : reflection.body
                  }
                  illustration={
                    partialReflection
                      ? 'journal'
                      : goalsMissing
                        ? 'compass'
                        : timeframe === 'monthly'
                          ? 'plant'
                          : timeframe === 'yearly'
                            ? 'mountain'
                            : 'path'
                  }
                  note={
                    offline
                      ? 'Based on your last saved records'
                      : partialReflection
                        ? 'A reflection based on available records'
                        : undefined
                  }
                  compactHeadline={Boolean(partialReflection)}
                />
                {lastSaved ? <LastSavedRow label={formatLastSaved(lastSaved)} /> : null}
                {isPartial ? <PartialNotice periodWord={periodWord} /> : null}
                {goalsMissing ? (
                  <GoalBanner setCount={goals.setCount} total={goals.total} onExplore={openGoals} />
                ) : null}

                {monthData && monthWeight ? (
                  <MonthSections
                    data={monthData}
                    isCurrent={isCurrent}
                    resetKey={`${timeframe}-${periodOffset}`}
                    weight={{ ...monthWeight, formatValue: fmtWeight }}
                    onOpenDetails={openDetails}
                    onOpenTraining={openTraining}
                  />
                ) : yearData && yearWeight ? (
                  <YearSections
                    data={yearData}
                    isCurrent={isCurrent}
                    resetKey={`${timeframe}-${periodOffset}`}
                    weight={{ ...yearWeight, formatValue: fmtWeight }}
                    onSelectMonth={openMonth}
                    onOpenDetails={openDetails}
                    onOpenTraining={openTraining}
                  />
                ) : (
                  <>
                    <SectionTitle
                      title="Everyday balance"
                      subtitle={
                        goalsMissing
                          ? 'Understand your daily habits, at your pace.'
                          : 'The little things that shape your health.'
                      }
                    />
                    <View style={styles.grid}>
                      <InsightCardBoundary
                        card="nutrition"
                        compact
                        style={styles.flex}
                        resetKey={`${timeframe}-${periodOffset}`}
                      >
                        <NutritionCard
                          key={`nutrition-${timeframe}-${periodOffset}`}
                          avg={calories.summary?.avg ?? null}
                          goal={calories.goal}
                          values={calories.values}
                          days={range.days}
                          bucketNoun={bucketNoun}
                          partial={isPartial}
                          onSetGoal={
                            goalsMissing && !goals.configured.calories ? openGoals : undefined
                          }
                          onPress={() => openDetails('calories')}
                        />
                      </InsightCardBoundary>
                      <InsightCardBoundary
                        card="hydration"
                        compact
                        style={styles.flex}
                        resetKey={`${timeframe}-${periodOffset}`}
                      >
                        <HydrationCard
                          avgMl={water.summary?.avg ?? null}
                          goalMl={water.goal}
                          loggedBuckets={loggedCount(water.values)}
                          totalBuckets={range.days.length}
                          bucketNoun={bucketNoun}
                          partial={isPartial}
                          noGoal={
                            goalsMissing && !goals.configured.water
                              ? {
                                  values: water.values,
                                  labels: range.days.map(d => d.axisLabel),
                                  onSetGoal: openGoals,
                                }
                              : undefined
                          }
                          onPress={() => openDetails('water')}
                        />
                      </InsightCardBoundary>
                    </View>

                    <SectionTitle title="Keep moving" subtitle="Every movement adds up." />
                    <InsightCardBoundary card="movement" resetKey={`${timeframe}-${periodOffset}`}>
                      <MovementCard
                        avg={steps.summary?.avg ?? null}
                        goal={steps.goal}
                        hitFlags={
                          goalsMissing && !goals.configured.steps
                            ? steps.values.map(v => (v ?? 0) > 0)
                            : stepHits
                        }
                        loggedBuckets={loggedCount(steps.values)}
                        mode={timeframe === 'weekly' ? 'segments' : 'arc'}
                        ringCaption={timeframe === 'yearly' ? 'Goal months' : 'Goal days'}
                        caption={
                          isPartial
                            ? `Daily average · ${loggedCount(steps.values)}/${range.days.length} days`
                            : undefined
                        }
                        onSetGoal={goalsMissing && !goals.configured.steps ? openGoals : undefined}
                        onPress={() => openDetails('steps')}
                      />
                    </InsightCardBoundary>
                    {trainingOverview ? (
                      <InsightCardBoundary
                        card="training"
                        resetKey={`${timeframe}-${periodOffset}`}
                      >
                        <TrainingCard
                          count={trainingCount}
                          overview={
                            goalsMissing && !goals.configured.workouts
                              ? {
                                  ...trainingOverview,
                                  label: `Workouts ${isCurrent ? 'this' : 'that'} ${periodWord}`,
                                }
                              : trainingOverview
                          }
                          onSetGoal={
                            goalsMissing && !goals.configured.workouts ? openGoals : undefined
                          }
                          onPress={openTraining}
                        />
                      </InsightCardBoundary>
                    ) : null}

                    <SectionTitle
                      title="Your journey"
                      subtitle="Look beyond the everyday numbers."
                    />
                    <InsightCardBoundary card="body" resetKey={`${timeframe}-${periodOffset}`}>
                      {lastKnownWeight ? (
                        <LastKnownWeightCard
                          periodWord={periodWord}
                          value={lastKnownWeight.value}
                          unit={u}
                          dateLabel={lastKnownWeight.dateLabel}
                          goalLabel={lastKnownWeight.goalLabel}
                          onPress={() => openDetails('weight')}
                        />
                      ) : goalsMissing && !goals.configured.weight ? (
                        <NoGoalWeightCard
                          current={
                            wt.hasRecordedWeight
                              ? {
                                  text: wt.displayCurrentWeight,
                                  unit: u,
                                  lastLabel: wt.lastWeighInLabel,
                                }
                              : null
                          }
                          points={periodWeighIns}
                          onSetGoal={openGoals}
                          onPress={() => openDetails('weight')}
                        />
                      ) : (
                        <BodyWeightCard
                          current={
                            wt.hasRecordedWeight
                              ? {
                                  text: wt.displayCurrentWeight,
                                  unit: u,
                                  lastLabel: wt.lastWeighInLabel,
                                }
                              : null
                          }
                          change={weightChangeText}
                          track={journey}
                          formatValue={fmtWeight}
                          onPress={() => openDetails('weight')}
                        />
                      )}
                    </InsightCardBoundary>
                  </>
                )}
              </>
            )}
          </CrossFade>
        </Animated.View>

        <Text style={styles.endnote}>Progress, not perfection.</Text>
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
          <DeferUntilOpened fallback={<View style={styles.detailShell} />}>
            <InsightCategoryDetail
              category={DETAIL_CATEGORY[detailMetric]}
              initialPeriodOffset={periodOffset}
              initialTimeframe={timeframe}
              onClose={detailStack.close}
            />
          </DeferUntilOpened>
        </SlideInSubScreen>
      ) : null}

      <ProPaywallModal
        visible={paywallVisible}
        onClose={closePaywall}
        highlightFeature="Deep Monthly & Annual Trends"
      />
    </View>
  );
};

export const AnalyticsScreen = React.memo(AnalyticsScreenComponent);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: P.pageBg },
  scrollArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 14 },
  grid: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  detailShell: { flex: 1, backgroundColor: P.pageBg },
  endnote: {
    textAlign: 'center',
    fontFamily: Fonts.urbanist.regular,
    fontStyle: 'italic',
    fontSize: 11,
    color: P.endnote,
    marginVertical: 18,
  },
});
