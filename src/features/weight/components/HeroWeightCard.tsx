import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, StyleProp, ViewStyle } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useWeight } from '../hooks/useWeight';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { MotionCurves, MotionDurations, PressScale, PressedOpacity } from '@/theme/motion';
import { kgToDisplay } from '@/utils/units';
import { toDateString } from '@/utils/dateUtils';
import { fmtShortDate } from '@/utils/format';
import { WeightTrendSparkline } from './WeightTrendSparkline';

export interface HeroWeightCardProps {
  onOpenUpdateModal?: () => void;
  /** Opens the goal settings; the status pill and the goal label call it */
  onPressGoal?: () => void;
  style?: StyleProp<ViewStyle>;
}

const PILL_HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };
const GOAL_HIT_SLOP = { top: 14, bottom: 14, left: 10, right: 10 };

/** The Weight tracker hero: current weight, trend, journey to the goal and the log button. */
export const HeroWeightCard: React.FC<HeroWeightCardProps> = ({
  onOpenUpdateModal,
  onPressGoal,
  style,
}) => {
  const {
    unit,
    lastWeighInLabel,
    lastWeighInTime,
    hasDelta,
    deltaKg,
    deltaSinceLabel,
    displayCurrentWeight,
    displayStartWeight,
    displayTargetWeight,
    targetWeightKg,
    isLoss,
    deltaTowardGoal,
    progressPercent,
    goalReached,
    toGoKg,
    pastGoalKg,
    totalChangeKg,
    trendPoints,
  } = useWeight();
  const reducedMotion = useMotionPreference();

  const fmt = (kg: number) => kgToDisplay(Math.abs(kg), unit).toFixed(1);
  const toGo = fmt(toGoKg);
  const pastGoal = fmt(pastGoalKg);
  const totalChange = fmt(totalChangeKg);
  const sinceText = (deltaSinceLabel ?? '').replace(/^since\s+/i, '');
  const weighedText = lastWeighInTime
    ? `${lastWeighInLabel}, ${lastWeighInTime}`
    : lastWeighInLabel;
  // Colour says whether the change helps the goal; the icon shows the actual direction
  const deltaColor = deltaTowardGoal ? Colors.weightLoss : Colors.weight;

  const journeyText =
    totalChangeKg === 0
      ? 'No change yet'
      : `${totalChange} ${unit} ${totalChangeKg < 0 ? 'lost' : 'gained'}`;
  const statusText = goalReached
    ? pastGoalKg < 0.1
      ? 'At your goal'
      : `${pastGoal} ${unit} past goal`
    : `${toGo} ${unit} to go`;

  const today = toDateString();
  const hasTrend = trendPoints.length >= 2;
  const trendLabel = hasTrend
    ? `Weight trend, ${trendPoints.length} weigh-ins since ${fmtShortDate(trendPoints[0].date)}, now ${displayCurrentWeight} ${unit}`
    : '';

  // Progress fill
  const progress = useSharedValue(progressPercent);
  useEffect(() => {
    progress.value = reducedMotion
      ? progressPercent
      : withTiming(progressPercent, {
          duration: MotionDurations.fill,
          easing: MotionCurves.easeOut,
        });
  }, [progressPercent, reducedMotion, progress]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${progress.value}%` }));

  // Button press feedback
  const pressed = useSharedValue(0);
  const buttonStyle = useAnimatedStyle(() => ({
    opacity: reducedMotion ? 1 - pressed.value * (1 - PressedOpacity) : 1,
    transform: [{ scale: reducedMotion ? 1 : 1 - pressed.value * (1 - PressScale.large) }],
  }));
  const setPressed = (v: number) => {
    pressed.value = withTiming(v, { duration: MotionDurations.instant });
  };

  return (
    <View style={[styles.root, style]}>
      <View style={styles.topRow}>
        <Text style={styles.eyebrow}>Current weight</Text>
        <Pressable
          onPress={onPressGoal}
          hitSlop={PILL_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={`Goal weight ${displayTargetWeight} ${unit}. Edit goal`}
          style={({ pressed: p }) => [
            styles.pill,
            goalReached ? styles.pillReached : styles.pillToGo,
            p && styles.pressed,
          ]}
        >
          {goalReached ? (
            <>
              <Ionicons name="checkmark-circle" size={14} color={Colors.successDark} />
              <Text style={[styles.pillText, { color: Colors.successDark }]}>Goal reached</Text>
            </>
          ) : (
            <Text
              style={[styles.pillText, { color: Colors.weight }]}
            >{`${toGo} ${unit} to go`}</Text>
          )}
        </Pressable>
      </View>

      <View style={styles.numberRow}>
        <Text style={styles.number}>{displayCurrentWeight}</Text>
        <Text style={styles.unit}>{unit}</Text>
      </View>

      <View style={styles.lineRow}>
        {hasDelta ? (
          <>
            <Ionicons
              name={isLoss ? 'trending-down' : 'trending-up'}
              size={14}
              color={deltaColor}
            />
            <Text style={[styles.line, { color: deltaColor }]}>{`${fmt(deltaKg)} ${unit}`}</Text>
            <Text style={styles.line}>
              {` since ${sinceText}${lastWeighInLabel ? ` · weighed ${weighedText}` : ''}`}
            </Text>
          </>
        ) : lastWeighInLabel ? (
          <Text style={styles.line}>{`Weighed ${weighedText}`}</Text>
        ) : (
          <Text style={styles.line}>From your profile. Log a weigh-in to track it.</Text>
        )}
      </View>

      <View style={styles.trendWrap}>
        {hasTrend ? (
          <WeightTrendSparkline
            points={trendPoints}
            goalKg={targetWeightKg}
            goalLabel={`Goal ${displayTargetWeight}`}
            today={today}
            accessibilityLabel={trendLabel}
          />
        ) : (
          <Text style={styles.trendEmpty}>Log another weigh-in to see your trend</Text>
        )}
      </View>

      <View style={styles.journey}>
        <View style={styles.journeyRow}>
          <Text style={styles.journeyText}>{journeyText}</Text>
          <Text
            style={[
              styles.statusText,
              goalReached && pastGoalKg >= 0.1 && { color: Colors.weightDark },
            ]}
          >
            {statusText}
          </Text>
        </View>
        <View
          style={styles.track}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Progress to goal weight"
          accessibilityValue={{ min: 0, max: 100, now: progressPercent }}
        >
          <Animated.View style={[styles.fill, fillStyle]}>
            <View style={styles.dot} />
          </Animated.View>
        </View>
        <View style={styles.journeyRow}>
          <Text style={styles.endLabel}>{`Start ${displayStartWeight}`}</Text>
          <Pressable
            onPress={onPressGoal}
            hitSlop={GOAL_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Edit goal weight"
            style={({ pressed: p }) => [styles.goalLabel, p && styles.pressed]}
          >
            <Ionicons name="flag-outline" size={13} color={Colors.textSecondary} />
            <Text style={styles.endLabel}>{`Goal ${displayTargetWeight}`}</Text>
          </Pressable>
        </View>
      </View>

      <Animated.View style={[styles.buttonWrap, buttonStyle]}>
        <Pressable
          onPress={onOpenUpdateModal}
          onPressIn={() => setPressed(1)}
          onPressOut={() => setPressed(0)}
          accessibilityRole="button"
          accessibilityLabel="Log weigh-in"
          style={styles.button}
        >
          <Ionicons name="add" size={20} color={Colors.onPrimary} />
          <Text style={styles.buttonText}>Log weigh-in</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: 20,
    marginTop: 8,
    marginBottom: 4,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eyebrow: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderCurve: 'continuous',
    elevation: 0,
  },
  pillToGo: { backgroundColor: Colors.weightLight },
  pillReached: { backgroundColor: Colors.successLight },
  pillText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
  },
  pressed: { opacity: PressedOpacity },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 6,
  },
  number: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 52,
    lineHeight: 60,
    letterSpacing: -1.5,
    color: Colors.textPrimary,
  },
  unit: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 17,
    color: Colors.textSecondary,
  },
  lineRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 3,
    marginTop: 2,
  },
  line: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  trendWrap: {
    marginTop: 18,
    minHeight: 48,
    justifyContent: 'center',
  },
  trendEmpty: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textMuted,
  },
  journey: {
    marginTop: 18,
    gap: 10,
  },
  journeyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  journeyText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  statusText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.weightLight,
    justifyContent: 'center',
  },
  fill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.weight,
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    right: -6,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.weight,
    borderWidth: 2,
    borderColor: Colors.background,
    elevation: 0,
  },
  endLabel: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  goalLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  buttonWrap: {
    marginTop: 18,
  },
  button: {
    height: 48,
    borderRadius: 12,
    borderCurve: 'continuous',
    backgroundColor: Colors.weight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    elevation: 0,
  },
  buttonText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.onPrimary,
  },
});
