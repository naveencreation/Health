import React, { useCallback } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, InsightsCategoryColors } from '@/theme/colors';
import { Fonts, ArchitecturalSurfaces } from '@/theme/typography';
import { useDailyLog } from '@/context';
import { useHydration } from '@/features/hydration/hooks/useHydration';
import { useWeight } from '@/features/weight/hooks/useWeight';
import { useMovement } from '@/features/movement/hooks/useMovement';
import { useUndoToast } from '@/hooks/useUndoToast';
import { haptics } from '@/utils/haptics';
import { isFutureDate, toDateString } from '@/utils/dateUtils';
import { fmtSignedDelta } from '@/utils/format';
import { kgToDisplay } from '@/utils/units';
import { AnimatedProgressBar } from '../common/AnimatedProgressBar';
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
const MOVEMENT = InsightsCategoryColors.movement;
const WATER = InsightsCategoryColors.hydration;
const BODY = InsightsCategoryColors.body;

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

  // bmi is null until a height is on file
  const hasHeight = bmi !== null && bmiCategory !== null;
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
    undo.show({ amount: QUICK_ADD_ML });
    void haptics.impactLight();
  }, [addWater, isFuture, undo]);
  // addWater with a negative amount takes the newest entries back off
  const undoQuickAdd = useCallback(() => {
    if (!undo.toast) return;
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
              <Text style={styles.value} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {steps.toLocaleString()}
              </Text>
              <Text style={styles.context} numberOfLines={1}>
                {`of ${stepGoal.toLocaleString()} steps`}
              </Text>
            </View>
            <StepsRing percent={actualStepPercent} />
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
              <Text style={styles.value} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {currentWaterMl.toLocaleString()}
                <Text style={styles.unit}> mL</Text>
              </Text>
              <Text style={[styles.context, styles.waterContext]} numberOfLines={1}>
                {`of ${targetWaterMl.toLocaleString()} mL`}
              </Text>
            </View>
            <WaterGlass percent={percentage} />
          </View>
          <View style={styles.waterLine}>
            <View style={styles.track}>
              <AnimatedProgressBar
                progress={Math.min(100, Math.max(0, percentage)) / 100}
                height={6}
                trackColor={WATER.line}
                fillColor={WATER.accent}
              />
            </View>
            <Text style={styles.percent} testID="today-water-percent">{`${percentage}%`}</Text>
          </View>
          {undo.toast ? (
            <View style={styles.quick} accessibilityLiveRegion="polite" testID="today-water-added">
              <Text style={styles.quickText} numberOfLines={1}>
                {`Added ${undo.toast.amount} mL`}
              </Text>
              <Pressable
                onPress={undoQuickAdd}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel={`Undo adding ${undo.toast.amount} millilitres`}
                testID="today-water-undo"
                style={styles.undoBtn}
              >
                <Text style={styles.undoText}>Undo</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={quickAdd}
              disabled={isFuture}
              hitSlop={{ top: 2, bottom: 2 }}
              accessibilityRole="button"
              accessibilityLabel={`Add ${QUICK_ADD_ML} millilitres of water`}
              accessibilityState={{ disabled: isFuture }}
              testID="today-water-quick-add"
              style={({ pressed }) => [
                styles.quick,
                isFuture && styles.quickDisabled,
                pressed && styles.quickPressed,
              ]}
            >
              <Ionicons name="add" size={14} color={WATER.strong} />
              <Text style={styles.quickText}>{`${QUICK_ADD_ML} mL`}</Text>
            </Pressable>
          )}
        </View>
      </View>

      <View style={styles.bodyCard} testID="today-body-card">
        <TileHeader
          testID="today-body-header"
          label="Body measurements"
          subtitle="Your latest personal check-in."
          icon={<ScaleIcon size={ICON} color={BODY.accent} />}
          badge={BODY.tint}
          a11yLabel="Body measurements. Opens weight tracker"
          onPress={onOpenWeight}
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
            <View style={styles.bmiTag}>
              <Text style={styles.bmiTagText} numberOfLines={1}>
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
          <Pressable
            onPress={onOpenWeight}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel="Log weight. Opens weight tracker"
            testID="today-log-weight"
            style={({ pressed }) => [styles.logBtn, pressed && styles.quickPressed]}
          >
            <Text style={styles.logText}>Log weight</Text>
            <Ionicons name="arrow-forward" size={14} color={BODY.strong} />
          </Pressable>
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
  quickPressed: { opacity: 0.7 },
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
