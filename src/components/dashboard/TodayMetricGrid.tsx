import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors, InsightsCategoryColors } from '@/theme/colors';
import { Fonts, ArchitecturalSurfaces } from '@/theme/typography';
import { useDailyLog } from '@/context';
import { useHydration } from '@/features/hydration/hooks/useHydration';
import { useWeight } from '@/features/weight/hooks/useWeight';
import { useMovement } from '@/features/movement/hooks/useMovement';
import { useUndoToast } from '@/hooks/useUndoToast';
import { isFutureDate, toDateString } from '@/utils/dateUtils';
import { fmtSignedDelta } from '@/utils/format';
import { kgToDisplay } from '@/utils/units';
import { Enter, Exit, MotionCurves, MotionDurations } from '@/theme/motion';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { PressableScale } from '@/components/motion/PressableScale';
import { ProgressFill } from '@/components/motion/ProgressRing';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';
import { SneakerIcon, DropIcon, ScaleIcon } from './MetricIcons';
import { buildHourlySteps } from './hourlySteps';
import {
  BmiScale,
  StepsHourlyBars,
  StepsRing,
  TileHeader,
  WaterGlass,
  WeightTrend,
} from './TodayBodyTiles';
import { bmiTagColors } from '@/services/domain/bmi';

interface TodayMetricGridProps {
  trainingCard?: React.ReactNode;
  onOpenWater?: () => void;
  onOpenWeight?: () => void;
  onOpenBmi?: () => void;
  onOpenSteps?: () => void;
  onEditGoal?: () => void;
}

const ICON = 18;
const QUICK_ADD_ML = 250;
/** Undo ignores taps this soon after it appears (a double tap on +). */
const UNDO_GUARD_MS = 300;
const MOVEMENT = InsightsCategoryColors.movement;
const WATER = InsightsCategoryColors.hydration;
const BODY = InsightsCategoryColors.body;

const formatMl = (n: number) => n.toLocaleString();
const formatPercent = (n: number) => `${n}%`;

/** "+250" that rises 12 px and fades over one standard step; it plays once per mount. */
const AddedChip: React.FC<{ amount: number }> = ({ amount }) => {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(1, {
      duration: MotionDurations.standard,
      easing: MotionCurves.decelerate,
    });
  }, [progress]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [{ translateY: -12 * progress.value }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.addedChip, style]} testID="today-water-chip">
      <Text style={styles.addedChipText}>{`+${amount}`}</Text>
    </Animated.View>
  );
};

export const TodayMetricGrid: React.FC<TodayMetricGridProps> = ({
  trainingCard,
  onOpenWater,
  onOpenWeight,
  onOpenBmi,
  onOpenSteps,
  onEditGoal,
}) => {
  const { currentWaterMl, targetWaterMl, percentage, addWater } = useHydration();
  const {
    unit,
    displayCurrentWeight,
    displayTargetWeight,
    deltaKg,
    hasDelta,
    deltaSinceLabel,
    isLoss,
    lastWeighInLabel,
    trendPoints,
    bmi,
    bmiCategory,
  } = useWeight();
  const { steps, stepGoal, actualStepPercent } = useMovement();
  const { dailyLogs, currentLog, selectedDate, todayStr } = useDailyLog();
  const undo = useUndoToast<{ amount: number }>();
  const reducedMotion = useReducedMotionPref();
  // Counts quick-adds so the "+250" chip remounts (and replays) on each one
  const [chipKey, setChipKey] = useState(0);
  const undoShownAt = useRef(0);

  // bmi is null until a height is on file
  const hasHeight = bmi !== null && bmiCategory !== null;
  const bmiTag = bmiTagColors(bmiCategory?.color ?? Colors.textSecondary);
  const unitWord = unit === 'kg' ? 'kilograms' : 'pounds';
  const goalText = `Goal ${displayTargetWeight} ${unit}`;
  const deltaText = hasDelta
    ? `${fmtSignedDelta(kgToDisplay(deltaKg, unit), unit)} ${deltaSinceLabel}`
    : '';
  // Spoken after "down" / "up", so no sign: "down 0.3 kilograms since 30 Sep"
  const spokenDelta = hasDelta
    ? `${Math.abs(kgToDisplay(deltaKg, unit)).toFixed(1)} ${unitWord} ${deltaSinceLabel}`
    : '';

  // Bars (shape only) whenever the day has timed step entries
  const stepLog = dailyLogs?.[selectedDate] ?? currentLog;
  const hourly = buildHourlySteps(stepLog?.stepEntries);

  // Future days take no water (the log would clamp it onto today)
  const isFuture = isFutureDate(selectedDate, todayStr ?? toDateString());
  const quickAdd = useCallback(() => {
    if (isFuture) return;
    addWater(QUICK_ADD_ML);
    undoShownAt.current = Date.now();
    undo.show({ amount: QUICK_ADD_ML });
    setChipKey(k => k + 1);
  }, [addWater, isFuture, undo]);
  // addWater with a negative amount takes the newest entries back off
  const undoQuickAdd = useCallback(() => {
    if (!undo.toast) return;
    // A fast second tap on the + button must not land on Undo and take the water back
    if (Date.now() - undoShownAt.current < UNDO_GUARD_MS) return;
    addWater(-undo.toast.amount);
    undo.dismiss();
  }, [addWater, undo]);

  return (
    <View style={styles.grid} testID="today-metric-grid">
      <View>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {'Body & activity'}
        </Text>
        <Text style={styles.sectionSub}>Make a little time for yourself today.</Text>
      </View>
      {trainingCard}
      <View style={styles.row}>
        <View style={styles.tile}>
          <TileHeader
            testID="today-tile-steps"
            label="Steps"
            icon={<SneakerIcon size={ICON} color={MOVEMENT.accent} />}
            badge={MOVEMENT.tint}
            a11yLabel={`Steps, ${steps} of ${stepGoal}. Opens step tracker`}
            onPress={onOpenSteps}
          />
          <View style={styles.reading}>
            <View style={styles.readingText}>
              <NumberRoll
                value={steps}
                format={formatMl}
                style={styles.value}
                numberOfLines={1}
                testID="today-steps-value"
              />
              <Text style={styles.context} numberOfLines={1}>
                {`of ${stepGoal.toLocaleString()} steps`}
              </Text>
            </View>
            <StepsRing percent={actualStepPercent} resetKey={selectedDate} />
          </View>
          {hourly ? <StepsHourlyBars data={hourly} /> : null}
        </View>

        <View style={[styles.tile, styles.waterTile]}>
          <TileHeader
            testID="today-tile-water"
            label="Water"
            icon={<DropIcon size={ICON} color={WATER.accent} />}
            badge={WATER.soft}
            a11yLabel={`Water, ${currentWaterMl} of ${targetWaterMl} millilitres. Opens water tracker`}
            onPress={onOpenWater}
          />
          <View style={styles.reading}>
            <View style={styles.readingText}>
              <View style={styles.valueRow}>
                <NumberRoll value={currentWaterMl} format={formatMl} style={styles.rollValue} />
                <Text style={styles.unit} numberOfLines={1}>
                  {' mL'}
                </Text>
              </View>
              <Text style={[styles.context, styles.waterContext]} numberOfLines={1}>
                {`of ${targetWaterMl.toLocaleString()} mL`}
              </Text>
            </View>
            <WaterGlass percent={percentage} />
          </View>
          <View style={styles.waterLine}>
            <View style={styles.track}>
              <ProgressFill
                progress={Math.min(100, Math.max(0, percentage)) / 100}
                height={6}
                trackColor={WATER.line}
                color={WATER.accent}
                resetKey={selectedDate}
              />
            </View>
            <NumberRoll
              value={percentage}
              format={formatPercent}
              style={styles.percent}
              testID="today-water-percent"
            />
          </View>
          {/* The + button stays mounted (its press-out finishes); the Undo row fades in over it */}
          <View>
            <PressableScale
              size="small"
              haptic="light"
              onPress={quickAdd}
              disabled={isFuture || undo.visible}
              hitSlop={{ top: 2, bottom: 2 }}
              accessibilityRole="button"
              accessibilityLabel={`Add ${QUICK_ADD_ML} millilitres of water`}
              accessibilityState={{ disabled: isFuture }}
              testID="today-water-quick-add"
              style={[styles.quick, isFuture && styles.quickDisabled]}
            >
              <Ionicons name="add" size={14} color={WATER.strong} />
              <Text style={styles.quickText}>{`${QUICK_ADD_ML} mL`}</Text>
            </PressableScale>
            {undo.visible && undo.toast ? (
              <Animated.View
                style={[styles.quick, styles.quickUndo]}
                entering={reducedMotion ? undefined : Enter.fade(MotionDurations.micro)}
                exiting={reducedMotion ? undefined : Exit.fade(MotionDurations.micro)}
                accessibilityLiveRegion="polite"
                testID="today-water-added"
              >
                <Text style={styles.quickText} numberOfLines={1}>
                  {`Added ${undo.toast.amount} mL`}
                </Text>
                <PressableScale
                  size="small"
                  onPress={undoQuickAdd}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  accessibilityRole="button"
                  accessibilityLabel={`Undo adding ${undo.toast.amount} millilitres`}
                  testID="today-water-undo"
                  style={styles.undoBtn}
                >
                  <Text style={styles.undoText}>Undo</Text>
                </PressableScale>
              </Animated.View>
            ) : null}
          </View>
          {chipKey > 0 && !reducedMotion ? <AddedChip key={chipKey} amount={QUICK_ADD_ML} /> : null}
        </View>
      </View>

      <View style={styles.bodyCard} testID="today-body-card">
        <TileHeader
          testID="today-body-header"
          label="Body measurements"
          subtitle="Your latest personal check-in."
          icon={<ScaleIcon size={ICON} color={BODY.accent} />}
          badge={BODY.tint}
          a11yLabel="Body measurements, your latest personal check-in"
        />
        <View style={styles.measure}>
          <View style={[styles.measureCol, styles.measureLeft]}>
            <TileHeader
              testID="today-tile-weight"
              label="Weight"
              titleStyle="column"
              a11yLabel={`Weight ${displayCurrentWeight} ${unitWord}${
                hasDelta ? `, ${isLoss ? 'down' : 'up'} ${spokenDelta}` : ''
              }. ${goalText}. Opens weight tracker`}
              onPress={onOpenWeight}
            />
            <Text style={styles.colValue} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {displayCurrentWeight}
              <Text style={styles.unit}> {unit}</Text>
            </Text>
            <Text style={styles.delta} numberOfLines={1}>
              {hasDelta ? deltaText : goalText}
            </Text>
            <WeightTrend points={trendPoints ?? []} />
          </View>
          <View style={[styles.measureCol, styles.measureRight]}>
            <TileHeader
              testID="today-tile-bmi"
              label="BMI"
              titleStyle="column"
              a11yLabel={
                hasHeight
                  ? `BMI ${bmi.toFixed(1)}, ${bmiCategory.name}. Opens BMI details`
                  : 'BMI, add your height to see it. Opens goals'
              }
              onPress={hasHeight ? (onOpenBmi ?? onOpenWeight) : (onEditGoal ?? onOpenWeight)}
            />
            <Text style={styles.colValue} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {hasHeight ? bmi.toFixed(1) : '—'}
            </Text>
            <View style={[styles.bmiTag, hasHeight && { backgroundColor: bmiTag.bg }]}>
              <Text
                style={[styles.bmiTagText, hasHeight && { color: bmiTag.text }]}
                numberOfLines={1}
              >
                {hasHeight ? bmiCategory.name : 'Add your height'}
              </Text>
            </View>
            <BmiScale bmi={hasHeight ? bmi : null} />
          </View>
        </View>
        <View style={styles.footer}>
          <View style={styles.footerDate}>
            <Ionicons name="calendar-outline" size={13} color={Colors.textSlate600} />
            <Text style={styles.footerText} numberOfLines={1}>
              {lastWeighInLabel ? `Latest recorded · ${lastWeighInLabel}` : 'No weigh-ins yet'}
            </Text>
          </View>
          <PressableScale
            size="small"
            onPress={onOpenWeight}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel="Log weight. Opens weight tracker"
            testID="today-log-weight"
            style={styles.logBtn}
          >
            <Text style={styles.logText}>Log weight</Text>
            <Ionicons name="arrow-forward" size={14} color={BODY.strong} />
          </PressableScale>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  // No top margin: the meal card above already leaves 16
  grid: {
    marginHorizontal: 16,
    gap: 12,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  tile: {
    ...ArchitecturalSurfaces.card,
    flex: 1,
    padding: 12,
  },
  waterTile: {
    backgroundColor: WATER.tint,
    borderColor: WATER.line,
  },
  // Same heading style as MealSection's "Meals" title
  sectionTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 22,
    color: Colors.textPrimary,
    letterSpacing: -0.4,
  },
  sectionSub: {
    marginTop: 2,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textSlate600,
  },
  reading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    marginTop: 10,
  },
  readingText: { flex: 1, minWidth: 0 },
  value: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.5,
    color: Colors.textPrimary,
  },
  valueRow: { flexDirection: 'row', alignItems: 'baseline' },
  rollValue: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.5,
    color: Colors.textPrimary,
  },
  unit: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    letterSpacing: 0,
    color: Colors.textSlate600,
  },
  context: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    lineHeight: 16,
    color: Colors.textSlate600,
  },
  waterContext: { color: Colors.textSlate600 },
  waterLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    marginBottom: 10,
  },
  track: { flex: 1 },
  percent: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: WATER.strong,
  },
  quick: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 8,
    borderCurve: 'continuous',
    backgroundColor: WATER.soft,
    borderWidth: 1,
    borderColor: WATER.line,
    elevation: 0,
  },
  quickDisabled: { opacity: 0.5 },
  quickUndo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  addedChip: {
    position: 'absolute',
    right: 12,
    bottom: 56,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderCurve: 'continuous',
    backgroundColor: WATER.accent,
    elevation: 0,
  },
  addedChipText: { fontFamily: Fonts.urbanist.bold, fontSize: 12, color: Colors.onPrimary },
  quickText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: WATER.strong,
  },
  undoBtn: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 6 },
  undoText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: WATER.strong,
    textDecorationLine: 'underline',
  },
  // Full-width card sized by its content (no flex, which collapses its height on web)
  bodyCard: { ...ArchitecturalSurfaces.card, padding: 14, paddingBottom: 12 },
  measure: { flexDirection: 'row', marginTop: 12, marginBottom: 12 },
  measureCol: { flex: 1, minWidth: 0 },
  measureLeft: {
    paddingRight: 11,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: Colors.borderInset,
  },
  measureRight: { paddingLeft: 12 },
  colValue: {
    marginTop: 4,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.6,
    color: Colors.textPrimary,
  },
  delta: {
    marginTop: 2,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: Colors.textSlate700,
  },
  bmiTag: {
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 5,
    borderCurve: 'continuous',
    backgroundColor: BODY.tint,
  },
  bmiTagText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: BODY.strong,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.borderInset,
  },
  footerDate: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: 0 },
  footerText: {
    flexShrink: 1,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textSlate600,
  },
  logBtn: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 9,
    borderCurve: 'continuous',
    backgroundColor: BODY.tint,
    borderWidth: 1,
    borderColor: BODY.line,
    elevation: 0,
  },
  logText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: BODY.strong,
  },
});
