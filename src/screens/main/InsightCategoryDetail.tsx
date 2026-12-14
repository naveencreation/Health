import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { IconSizes, ActionIcons } from '@/theme/icons';
import { useDailyLog, useGoals } from '@/context';
import { haptics } from '@/utils/haptics';
import { useOptionalOverlay } from '@/navigation/OverlayContext';
import { useProGate, ProPaywallModal } from '@/features/subscription';
import { buildMetricComparison, buildMetricSeries } from '@/features/insights';
import { BmiSummaryRow, WeightTrendSparkline, useWeight } from '@/features/weight';
import { useOptionalTraining } from '@/features/training/hooks/useTraining';
import { splitWaterByDay } from '@/features/hydration/services';
import {
  buildPeriodRange,
  type PeriodDay,
  type ReportTimeframe,
} from '@/services/insights/periodRange';
import { CALORIE_ZONE_FRACTION } from '@/services/insights/seriesSummary';
import { calorieTakeaway } from '@/services/insights/calorieTakeaway';
import { goalTakeaway } from '@/services/insights/goalTakeaway';
import { macroShares } from '@/services/insights/macroShares';
import {
  bucketWording,
  buildHighlights,
  buildWeightHighlights,
  summarizeDrinkMix,
} from '@/services/insights/categoryHighlights';
import { countSessionsInDates } from '@/services/insights/workoutCount';
import { weighInsNewestFirst } from '@/services/domain/weight';
import { kgToDisplay } from '@/utils/units';
import { WeekBarChart } from '@/components/report/WeekBarChart';
import { buildCalorieChartLabel } from '@/components/report/CalorieWeekChart';
import { InsightMetricChart } from '@/components/report/InsightMetricChart';
import { fmtInt, fmtLitres } from '@/utils/format';
import { METRICS, formatBucketValue } from '@/services/insights/metricRegistry';

export type InsightCategory = 'eating' | 'hydration' | 'activity' | 'body';

export interface InsightCategoryDetailProps {
  category: InsightCategory;
  /** Weeks back from the current one, taken from the Insights screen */
  initialWeekOffset: number;
  onClose: () => void;
}

const TIMEFRAMES: { id: ReportTimeframe; label: string }[] = [
  { id: 'weekly', label: 'Week' },
  { id: 'monthly', label: 'Month' },
  { id: 'yearly', label: 'Year' },
];

const HIT_SLOP_10 = { top: 10, bottom: 10, left: 10, right: 10 };

const PERIOD_WORD: Record<ReportTimeframe, string> = {
  weekly: 'week',
  monthly: 'month',
  yearly: 'year',
};

const MACRO_NOTE =
  'Bars show logged calories. Macro calories are estimates from logged grams and may differ from the total.';
const WATER_NOTE =
  'Only drinks that count toward your goal are shown. Days without logs are not zero.';
const CALORIE_CAVEAT = 'Logged calories may not include every meal.';

/** "9" from "Up 9% vs last week"; null when the text carries no percentage. */
const changePercent = (text: string): number | null => {
  const m = /(\d+)%/.exec(text);
  return m ? Number(m[1]) : null;
};

/** A bucket stub that carries just a day's log, so splitWaterByDay can read it. */
const logStub = (dateStr: string, log: PeriodDay['log']): PeriodDay => ({
  dateStr,
  dayNum: 0,
  dayName: '',
  axisLabel: '',
  tooltipLabel: '',
  tooltipTitle: '',
  log,
});

/**
 * Details page of the Eating and Hydration categories: timeframe and period navigation, the
 * average, the chart, a takeaway, a secondary block (macros or drink mix) and plain highlights.
 */
export const InsightCategoryDetail: React.FC<InsightCategoryDetailProps> = ({
  category,
  initialWeekOffset,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const overlay = useOptionalOverlay();
  const { dailyLogs, todayStr } = useDailyLog();
  const { userGoals } = useGoals();
  const { isTimeframeLocked, guardTimeframe, paywallVisible, closePaywall } = useProGate();

  const eating = category === 'eating';
  const hydration = category === 'hydration';
  const activity = category === 'activity';
  const body = category === 'body';
  const metric = eating ? 'calories' : hydration ? 'water' : activity ? 'steps' : 'weight';
  const accent = eating
    ? Colors.primary
    : hydration
      ? Colors.water
      : activity
        ? Colors.steps
        : Colors.weight;
  const wt = useWeight();
  const training = useOptionalTraining();

  const [timeframe, setTimeframe] = useState<ReportTimeframe>('weekly');
  const [periodOffset, setPeriodOffset] = useState(initialWeekOffset);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const range = useMemo(
    () => buildPeriodRange(timeframe, periodOffset, todayStr, dailyLogs),
    [timeframe, periodOffset, todayStr, dailyLogs]
  );
  const prevRange = useMemo(
    () => buildPeriodRange(timeframe, periodOffset - 1, todayStr, dailyLogs),
    [timeframe, periodOffset, todayStr, dailyLogs]
  );
  const ctx = useMemo(() => ({ dailyLogs, userGoals, todayStr }), [dailyLogs, userGoals, todayStr]);
  const calories = useMemo(
    () => (eating ? buildMetricSeries('calories', range.days, ctx) : null),
    [eating, range.days, ctx]
  );
  const water = useMemo(
    () => (hydration ? buildMetricSeries('water', range.days, ctx) : null),
    [hydration, range.days, ctx]
  );
  const steps = useMemo(
    () => (activity ? buildMetricSeries('steps', range.days, ctx) : null),
    [activity, range.days, ctx]
  );
  const weight = useMemo(
    () => (body ? buildMetricSeries('weight', range.days, ctx) : null),
    [body, range.days, ctx]
  );
  const series = calories ?? water ?? steps ?? weight;
  const change = useMemo(
    () => buildMetricComparison(metric, range, prevRange, ctx),
    [metric, range, prevRange, ctx]
  );

  // Drink mix is read from every logged day, including the days a yearly month bucket groups
  const drinkMix = useMemo(
    () =>
      hydration
        ? summarizeDrinkMix(splitWaterByDay(range.allDates.map(d => logStub(d, dailyLogs[d]))))
        : null,
    [hydration, range.allDates, dailyLogs]
  );

  // Every weigh-in inside the viewed period, oldest first (kg)
  const periodWeighIns = useMemo(() => {
    if (!body) return [];
    const inPeriod = new Set(range.allDates);
    return weighInsNewestFirst(dailyLogs, todayStr)
      .filter(w => inPeriod.has(w.date))
      .reverse();
  }, [body, range.allDates, dailyLogs, todayStr]);

  const sessionsInPeriod = useMemo(
    () => (activity && training ? countSessionsInDates(training.sessions, range.allDates) : 0),
    [activity, training, range.allDates]
  );

  if (!series) return null;

  const goalSeries = calories ?? water ?? steps;
  const summary = goalSeries?.summary ?? null;
  const isYear = timeframe === 'yearly';
  const bucketNoun = isYear ? 'month' : 'day';
  const goal = goalSeries?.goal ?? 0;
  const goalText = eating
    ? `${fmtInt(goal)} kcal`
    : hydration
      ? `${fmtLitres(goal, 1)} L`
      : `${fmtInt(goal)} steps`;

  const changeTimeframe = async (tf: ReportTimeframe) => {
    if (!(await guardTimeframe(tf))) return;
    if (tf === timeframe) return;
    await haptics.selection();
    setTimeframe(tf);
    setPeriodOffset(0);
    setSelectedIndex(null);
  };

  const changePeriod = (delta: number) => {
    const next = Math.min(0, periodOffset + delta);
    if (next === periodOffset) return;
    haptics.selection();
    setPeriodOffset(next);
    setSelectedIndex(null);
  };

  const handleSelect = (i: number) => {
    haptics.selection();
    setSelectedIndex(i);
  };

  // Calories only compare once there are enough logged days to mean something
  const showChange =
    !!change &&
    (!eating ||
      (!!summary && summary.logged >= 3 && summary.logged * 2 >= summary.completeBuckets));
  const pct =
    showChange && change && change.direction !== 'same' ? changePercent(change.text) : null;

  const empty = body ? !wt.hasRecordedWeight : !series.hasData || !summary;
  const isCurrent = periodOffset === 0;
  const noun = eating ? 'meals logged' : hydration ? 'drinks logged' : 'steps';
  const emptyContent = body
    ? {
        message: METRICS.weight.empty.message,
        hint: METRICS.weight.empty.hint,
        action: {
          label: 'Log weight',
          onPress: () => overlay?.openModal({ type: 'weightTracker' }),
          color: Colors.weight,
        } as { label: string; onPress: () => void; color?: string } | null,
      }
    : {
        message: isCurrent
          ? timeframe === 'weekly'
            ? METRICS[metric].empty.message
            : `No ${noun} this ${PERIOD_WORD[timeframe]}`
          : `No ${noun} in ${range.label}`,
        hint: isCurrent
          ? METRICS[metric].empty.hint
          : `Switch to the current ${PERIOD_WORD[timeframe]} to ${eating ? 'log food' : hydration ? 'log water' : 'add steps'}.`,
        action: (isCurrent
          ? eating
            ? { label: 'Log food', onPress: () => overlay?.openModal({ type: 'foodLog' }) }
            : hydration
              ? {
                  label: 'Log water',
                  onPress: () => overlay?.openModal({ type: 'waterTracker' }),
                  color: Colors.water,
                }
              : {
                  label: 'Add steps',
                  onPress: () => overlay?.openModal({ type: 'stepTracker' }),
                  color: Colors.steps,
                }
          : null) as { label: string; onPress: () => void; color?: string } | null,
      };

  let heroUnit = '';
  let heroValue = '';
  let subLine = '';
  let takeaway: { lead: string; detail: string } | null = null;
  if (summary) {
    heroValue = hydration ? fmtLitres(summary.avg, 1) : fmtInt(summary.avg);
    const unit = eating ? 'kcal' : hydration ? 'L' : 'steps';
    heroUnit = summary.partialToday ? `${unit} so far today` : `${unit} a day`;
    subLine = summary.partialToday
      ? `Logged so far today · goal ${goalText}`
      : `Average of ${summary.logged} logged ${bucketNoun}${summary.logged === 1 ? '' : 's'} · goal ${goalText}`;
    const raw = eating
      ? calorieTakeaway(summary, goal)
      : hydration
        ? goalTakeaway(summary, goal, 'L', v => fmtLitres(v, 1))
        : goalTakeaway(summary, goal, 'steps', fmtInt);
    takeaway = { lead: bucketWording(raw.lead, timeframe), detail: raw.detail };
  }

  const highlights: { key: string; label: string; value: string }[] = body
    ? wt.hasRecordedWeight
      ? buildWeightHighlights(periodWeighIns, timeframe, wt.unit)
      : []
    : goalSeries && series.hasData
      ? buildHighlights(goalSeries, range.days, timeframe, todayStr)
      : [];

  const goalChartLabel =
    water || steps
      ? `${water ? 'Water' : 'Steps'} per day: ${range.days
          .slice(0, series.elapsed)
          .map((d, i) => {
            const v = series.values[i] ?? 0;
            const shown = water ? `${fmtLitres(v, 1)} L` : `${fmtInt(v)} steps`;
            return v > 0 ? `${d.tooltipLabel} ${shown}` : `${d.tooltipLabel} not logged`;
          })
          .join(', ')}${goal > 0 ? `; goal ${goalText}` : ''}`
      : '';

  // Weight: points in the period decide between its own chart and the 90-day trend
  const plottedWeighIns = body ? series.values.filter(v => v !== null).length : 0;
  const showPeriodWeightChart = plottedWeighIns >= 2;
  const unitW = wt.unit;
  const weightUnitText = (kg: number) => `${kgToDisplay(kg, unitW).toFixed(1)} ${unitW}`;
  const changeStat = (() => {
    if (wt.totalChangeKg === 0) return { label: 'Change', value: weightUnitText(0) };
    return {
      label: wt.totalChangeKg < 0 ? 'Lost' : 'Gained',
      value: weightUnitText(Math.abs(wt.totalChangeKg)),
    };
  })();
  const goalStatusLine = wt.goalReached
    ? wt.pastGoalKg > 0
      ? `${weightUnitText(wt.pastGoalKg)} past your goal`
      : 'You are at your goal'
    : `${weightUnitText(wt.toGoKg)} to go`;

  const shares = calories ? macroShares(calories.macroAvg) : null;
  const macroItems =
    calories && shares
      ? [
          {
            name: 'Protein',
            color: Colors.protein,
            grams: calories.macroAvg.protein,
            target: calories.macroAvg.targets.protein,
            share: shares.protein.share,
          },
          {
            name: 'Carbs',
            color: Colors.carbs,
            grams: calories.macroAvg.carbs,
            target: calories.macroAvg.targets.carbs,
            share: shares.carbs.share,
          },
          {
            name: 'Fat',
            color: Colors.fat,
            grams: calories.macroAvg.fat,
            target: calories.macroAvg.targets.fat,
            share: shares.fat.share,
          },
        ]
      : [];

  const secondaryVisible =
    eating ||
    hydration ||
    (activity && ((!!steps && series.hasData) || !!training)) ||
    (body && !empty);

  const title = eating ? 'Eating' : hydration ? 'Hydration' : activity ? 'Activity' : 'Body';
  const heroLabel = eating ? 'Calories' : hydration ? 'Water' : activity ? 'Steps' : 'Weight';
  const selectedDay = selectedIndex !== null ? range.days[selectedIndex] : undefined;

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View style={styles.headerSide}>
          <Pressable
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
            onPress={onClose}
            hitSlop={HIT_SLOP_10}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Ionicons name={ActionIcons.back} size={IconSizes.standard} color={Colors.iconNavy} />
          </Pressable>
        </View>
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
        <View style={styles.headerSide} />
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

        <View style={styles.navRow}>
          <Pressable
            onPress={() => changePeriod(-1)}
            style={styles.navBtn}
            accessibilityRole="button"
            accessibilityLabel="Previous time period"
          >
            <Ionicons name="chevron-back" size={20} color={Colors.textPrimary} />
          </Pressable>
          <Text style={styles.navLabel} numberOfLines={1}>
            {range.label}
          </Text>
          <Pressable
            onPress={() => changePeriod(1)}
            disabled={!range.canGoForward}
            style={styles.navBtn}
            accessibilityRole="button"
            accessibilityLabel="Next time period"
            accessibilityState={{ disabled: !range.canGoForward }}
          >
            <Ionicons
              name="chevron-forward"
              size={20}
              color={range.canGoForward ? Colors.textPrimary : Colors.textLight}
            />
          </Pressable>
        </View>

        <View style={styles.card} testID="detail-card-hero">
          <Text style={styles.plainLabel}>{heroLabel}</Text>

          {empty ? (
            <View style={styles.empty}>
              <Text style={styles.emptyMessage}>{emptyContent.message}</Text>
              <Text style={styles.emptyHint}>{emptyContent.hint}</Text>
              {emptyContent.action ? (
                <Pressable
                  onPress={emptyContent.action.onPress}
                  accessibilityRole="button"
                  accessibilityLabel={emptyContent.action.label}
                  style={[
                    styles.emptyAction,
                    emptyContent.action.color
                      ? { backgroundColor: emptyContent.action.color }
                      : null,
                  ]}
                >
                  <Text style={styles.emptyActionText}>{emptyContent.action.label}</Text>
                </Pressable>
              ) : null}
            </View>
          ) : body ? (
            <>
              <View style={styles.bigRowCenter}>
                <View style={styles.bigLeft}>
                  <Text style={styles.big}>{wt.displayCurrentWeight}</Text>
                  <Text style={styles.unit}>{wt.unit}</Text>
                </View>
                <View
                  style={[
                    styles.chip,
                    { backgroundColor: wt.goalReached ? Colors.successLight : Colors.weightLight },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: wt.goalReached ? Colors.successDark : Colors.weight },
                    ]}
                  >
                    {wt.goalReached ? 'Goal reached' : `${weightUnitText(wt.toGoKg)} to go`}
                  </Text>
                </View>
              </View>
              <Text style={styles.subLine}>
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

              <View style={styles.chartBlock}>
                {showPeriodWeightChart ? (
                  <InsightMetricChart
                    series={series}
                    days={range.days}
                    timeframe={timeframe}
                    selectedIndex={selectedIndex}
                    onSelect={isYear ? handleSelect : undefined}
                    entranceKey={`${timeframe}-${periodOffset}-${metric}`}
                  />
                ) : wt.trendPoints.length >= 2 ? (
                  <>
                    <Text style={styles.zoneCaption}>Last 90 days</Text>
                    <WeightTrendSparkline
                      points={wt.trendPoints}
                      goalKg={wt.targetWeightKg}
                      goalLabel={`Goal ${wt.displayTargetWeight}`}
                      surfaceColor={Colors.card}
                      today={todayStr}
                      accessibilityLabel={`Weight trend over the last 90 days, ${wt.trendPoints.length} weigh-ins, goal ${wt.displayTargetWeight} ${wt.unit}`}
                    />
                  </>
                ) : (
                  <Text style={styles.note}>Log a couple more weigh-ins to see your trend.</Text>
                )}
              </View>
              {showPeriodWeightChart && isYear && selectedDay ? (
                <Text style={styles.selection} accessibilityLiveRegion="polite">
                  {`${selectedDay.tooltipTitle}: ${formatBucketValue('weight', series.values[selectedIndex ?? 0] ?? null, wt.unit)}`}
                </Text>
              ) : null}
              {showPeriodWeightChart && isYear ? (
                <Text style={styles.note}>Each point is the monthly average.</Text>
              ) : null}
            </>
          ) : (
            <>
              <View style={styles.bigRow}>
                <View style={styles.bigLeft}>
                  <Text style={styles.big}>{heroValue}</Text>
                  <Text style={styles.unit}>{heroUnit}</Text>
                </View>
                {pct !== null && change ? (
                  <View style={styles.changeWrap}>
                    <Ionicons
                      name={change.direction === 'up' ? 'arrow-up' : 'arrow-down'}
                      size={12}
                      color={Colors.textSecondary}
                    />
                    <Text style={styles.changeText} numberOfLines={2}>
                      {`${pct}% vs ${range.comparisonLabel}`}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.subLine}>{subLine}</Text>

              <View style={styles.chartBlock}>
                {eating && timeframe === 'weekly' && goal > 0 ? (
                  <Text style={styles.zoneCaption}>
                    {`Goal zone ${fmtInt(goal * (1 - CALORIE_ZONE_FRACTION))}–${fmtInt(goal * (1 + CALORIE_ZONE_FRACTION))}`}
                  </Text>
                ) : null}
                {timeframe === 'weekly' ? (
                  <WeekBarChart
                    values={series.values}
                    days={range.days}
                    goal={goal}
                    elapsed={series.elapsed}
                    todayStr={todayStr}
                    goalMode={eating ? 'zone' : 'line'}
                    color={accent}
                    goalColor={eating ? undefined : accent}
                    formatValue={hydration ? ml => fmtLitres(ml, 1) : fmtInt}
                    accessibilityLabel={
                      eating
                        ? buildCalorieChartLabel(series.values, range.days, goal, series.elapsed)
                        : goalChartLabel
                    }
                  />
                ) : (
                  <InsightMetricChart
                    series={series}
                    days={range.days}
                    timeframe={timeframe}
                    selectedIndex={selectedIndex}
                    onSelect={isYear ? handleSelect : undefined}
                    entranceKey={`${timeframe}-${periodOffset}-${metric}`}
                  />
                )}
              </View>
              {isYear && selectedDay ? (
                <Text style={styles.selection} accessibilityLiveRegion="polite">
                  {`${selectedDay.tooltipTitle}: ${METRICS[metric].formatValue(series.values[selectedIndex ?? 0] ?? 0)}`}
                </Text>
              ) : null}

              {takeaway ? (
                <View style={styles.takeawayRow}>
                  <Ionicons
                    name="locate-outline"
                    size={16}
                    color={Colors.textSecondary}
                    style={styles.takeawayIcon}
                  />
                  <Text style={styles.takeawayText}>
                    <Text style={styles.takeawayLead}>{takeaway.lead}</Text>
                    {takeaway.detail ? ` ${takeaway.detail}` : ''}
                  </Text>
                </View>
              ) : null}
              {eating ? <Text style={styles.note}>{CALORIE_CAVEAT}</Text> : null}
            </>
          )}
        </View>

        {secondaryVisible ? (
          <View style={styles.card} testID="detail-card-secondary">
            {eating || hydration ? (
              <View>
                <Text style={styles.blockTitle} accessibilityRole="header">
                  {eating ? 'Protein and macros' : 'Drink mix'}
                </Text>

                {eating ? (
                  calories && shares ? (
                    <View style={styles.macroBlock}>
                      <View
                        style={styles.macroBar}
                        accessible
                        accessibilityRole="image"
                        accessibilityLabel={`Macro split by energy: ${macroItems
                          .map(i => `${i.name.toLowerCase()} ${Math.round(i.share * 100)} percent`)
                          .join(', ')}`}
                      >
                        {macroItems
                          .filter(i => i.share > 0)
                          .map(i => (
                            <View
                              key={i.name}
                              style={[
                                styles.macroSegment,
                                { flex: i.share, backgroundColor: i.color },
                              ]}
                            />
                          ))}
                      </View>
                      {macroItems.map(i => {
                        const fill = i.target > 0 ? Math.min(1, i.grams / i.target) : 0;
                        return (
                          <View key={i.name} style={styles.macroRow}>
                            <View style={styles.macroHead}>
                              <View style={[styles.dot, { backgroundColor: i.color }]} />
                              <Text
                                style={[
                                  styles.macroName,
                                  i.name === 'Protein' && styles.macroNameStrong,
                                ]}
                              >
                                {i.name}
                              </Text>
                              <Text style={styles.macroValue}>{`${fmtInt(i.grams)} g`}</Text>
                              <Text style={styles.macroTarget}>{`of ${fmtInt(i.target)} g`}</Text>
                            </View>
                            <View style={styles.track}>
                              <View
                                style={[
                                  styles.trackFill,
                                  { width: `${fill * 100}%`, backgroundColor: i.color },
                                ]}
                              />
                            </View>
                          </View>
                        );
                      })}
                      <Text style={styles.note}>{MACRO_NOTE}</Text>
                    </View>
                  ) : (
                    <View style={styles.emptySmall}>
                      <Text style={styles.emptyMessage}>
                        {series.hasData ? 'No macros recorded' : 'No macros yet'}
                      </Text>
                      <Text style={styles.emptyHint}>
                        {series.hasData
                          ? 'Log foods with macro information to see your split.'
                          : 'Log food from Today to see your split.'}
                      </Text>
                    </View>
                  )
                ) : drinkMix && water ? (
                  <View style={styles.macroBlock}>
                    <View
                      style={styles.macroBar}
                      accessible
                      accessibilityRole="image"
                      accessibilityLabel={`Plain water ${drinkMix.waterPct} percent, other drinks ${100 - drinkMix.waterPct} percent`}
                    >
                      {drinkMix.waterMl > 0 ? (
                        <View
                          style={[
                            styles.macroSegment,
                            { flex: drinkMix.waterMl, backgroundColor: Colors.water },
                          ]}
                        />
                      ) : null}
                      {drinkMix.otherMl > 0 ? (
                        <View
                          style={[
                            styles.macroSegment,
                            { flex: drinkMix.otherMl, backgroundColor: Colors.waterOther },
                          ]}
                        />
                      ) : null}
                    </View>
                    <View style={styles.mixRow}>
                      <View style={[styles.dot, { backgroundColor: Colors.water }]} />
                      <Text style={styles.macroName}>Water</Text>
                      <Text style={styles.macroValue}>{`${fmtLitres(drinkMix.waterMl, 1)} L`}</Text>
                    </View>
                    <View style={styles.mixRow}>
                      <View style={[styles.dot, { backgroundColor: Colors.waterOther }]} />
                      <Text style={styles.macroName}>Other drinks</Text>
                      <Text style={styles.macroValue}>{`${fmtLitres(drinkMix.otherMl, 1)} L`}</Text>
                    </View>
                    {water.water.topDrink && drinkMix.otherMl > 0 ? (
                      <Text style={styles.topDrink}>
                        {`Top drink: ${water.water.topDrink.name} (${water.water.topDrink.pct}%)`}
                      </Text>
                    ) : null}
                    <Text style={styles.note}>{WATER_NOTE}</Text>
                  </View>
                ) : (
                  <View style={styles.emptySmall}>
                    <Text style={styles.emptyMessage}>No drinks to compare</Text>
                    <Text style={styles.emptyHint}>
                      Log water from Today to see your drink mix.
                    </Text>
                  </View>
                )}
              </View>
            ) : null}

            {activity && steps && series.hasData ? (
              <View>
                <Text style={styles.blockTitle} accessibilityRole="header">
                  Movement
                </Text>
                <View style={styles.statsRow}>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>{fmtInt(steps.movement.totalSteps)}</Text>
                    <Text style={styles.statLabel}>Total steps</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text
                      style={styles.statValue}
                    >{`${steps.movement.distanceKm.toFixed(1)} km`}</Text>
                    <Text style={styles.statLabel}>Distance</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text
                      style={styles.statValue}
                    >{`${fmtInt(steps.movement.burnedKcal)} kcal`}</Text>
                    <Text style={styles.statLabel}>Burned</Text>
                  </View>
                </View>
              </View>
            ) : null}

            {activity && training ? (
              <View style={steps && series.hasData ? styles.blockFollow : undefined}>
                <View style={styles.blockHeadRow}>
                  <Text style={styles.blockTitle} accessibilityRole="header">
                    Strength training
                  </Text>
                  <Pressable
                    onPress={() =>
                      overlay?.openModal({ type: 'trainingHub', initialScreen: 'progress' })
                    }
                    hitSlop={HIT_SLOP_10}
                    accessibilityRole="button"
                    accessibilityLabel="Training progress"
                    style={styles.link}
                  >
                    <Text style={styles.linkText}>Training progress</Text>
                    <Ionicons name="chevron-forward" size={14} color={Colors.training} />
                  </Pressable>
                </View>
                <View style={styles.statsRow}>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>
                      {`${sessionsInPeriod} ${sessionsInPeriod === 1 ? 'workout' : 'workouts'}`}
                    </Text>
                    <Text style={styles.statLabel}>
                      {isCurrent ? `This ${PERIOD_WORD[timeframe]}` : `In ${range.label}`}
                    </Text>
                  </View>
                  {training.settings.weeklyWorkoutGoal > 0 ? (
                    <View style={styles.statItem}>
                      <Text
                        style={styles.statValue}
                      >{`${training.settings.weeklyWorkoutGoal} a week`}</Text>
                      <Text style={styles.statLabel}>Target</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            ) : null}

            {body && !empty ? (
              <View>
                <Text style={styles.blockTitle} accessibilityRole="header">
                  Journey
                </Text>
                <View style={styles.statsRow}>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>{wt.displayStartWeight}</Text>
                    <Text style={styles.statLabel}>Start</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>{changeStat.value}</Text>
                    <Text style={styles.statLabel}>{changeStat.label}</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>{wt.displayTargetWeight}</Text>
                    <Text style={styles.statLabel}>Goal</Text>
                  </View>
                </View>
                <Text style={styles.note}>{goalStatusLine}</Text>
                <BmiSummaryRow
                  variant="plain"
                  onPress={() => overlay?.openModal({ type: 'bmi' })}
                  style={styles.bmiRow}
                />
              </View>
            ) : null}
          </View>
        ) : null}

        {highlights.length > 0 ? (
          <View style={styles.card} testID="detail-card-highlights">
            <Text style={styles.blockTitle} accessibilityRole="header">
              Highlights
            </Text>
            {highlights.map((h, i) => (
              <View key={h.key} style={[styles.highlightRow, i > 0 && styles.highlightDivider]}>
                <Text style={styles.highlightLabel}>{h.label}</Text>
                <Text style={styles.highlightValue}>{h.value}</Text>
              </View>
            ))}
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
  root: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
  },
  headerSide: { width: 44, alignItems: 'flex-start', justifyContent: 'center' },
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
  pressed: { opacity: 0.88, transform: [{ scale: 0.97 }] },
  title: {
    flex: 1,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  content: { paddingHorizontal: 16, gap: 14 },
  card: {
    padding: 16,
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    elevation: 0,
  },
  segment: {
    flexDirection: 'row',
    padding: 3,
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
    minHeight: 44,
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
  segmentText: { fontFamily: Fonts.urbanist.bold, fontSize: 13, color: Colors.textSecondary },
  segmentTextActive: { color: Colors.textPrimary },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  navLabel: {
    flex: 1,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  plainLabel: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.textSecondary },
  bigRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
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
  changeWrap: {
    flexShrink: 1,
    maxWidth: '40%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  changeText: {
    flexShrink: 1,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  subLine: {
    marginTop: 2,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  bigRowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  chip: {
    flexShrink: 1,
    minHeight: 28,
    paddingHorizontal: 10,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  chipText: { fontFamily: Fonts.urbanist.bold, fontSize: 12 },
  statsRow: { flexDirection: 'row', gap: 16, marginTop: 12 },
  statItem: { flex: 1, gap: 2 },
  statValue: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  statLabel: { fontFamily: Fonts.urbanist.medium, fontSize: 12, color: Colors.textSecondary },
  blockHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  link: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 2 },
  linkText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.training },
  bmiRow: { marginHorizontal: 0, marginTop: 12 },
  chartBlock: { marginTop: 16 },
  zoneCaption: {
    alignSelf: 'flex-end',
    marginBottom: 4,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  selection: {
    marginTop: 8,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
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
  note: {
    marginTop: 8,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    lineHeight: 18,
    color: Colors.textSecondary,
  },
  blockFollow: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderWhisper,
  },
  blockTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.textPrimary },
  macroBlock: { marginTop: 12, gap: 14 },
  macroBar: { flexDirection: 'row', height: 8, gap: 4 },
  macroSegment: { height: 8, borderRadius: 4 },
  macroRow: { gap: 6 },
  macroHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, elevation: 0 },
  macroName: {
    flex: 1,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  macroNameStrong: { fontFamily: Fonts.urbanist.bold, color: Colors.textPrimary },
  macroValue: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.textPrimary },
  macroTarget: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.textSecondary },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.surfaceContainer,
    overflow: 'hidden',
  },
  trackFill: { height: 4, borderRadius: 2 },
  mixRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  topDrink: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.textPrimary },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 44,
  },
  highlightDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderWhisper,
  },
  highlightLabel: {
    flexShrink: 1,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  highlightValue: {
    flexShrink: 1,
    textAlign: 'right',
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  empty: { marginTop: 8, alignItems: 'center', gap: 6, paddingVertical: 12 },
  emptySmall: { marginTop: 8, alignItems: 'center', gap: 6, paddingVertical: 8 },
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
});
