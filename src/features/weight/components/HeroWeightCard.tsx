import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle, LayoutChangeEvent } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useWeight } from '../hooks/useWeight';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { Confetti } from '@/components/motion/Confetti';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { PressableScale } from '@/components/motion/PressableScale';
import { fireHaptic } from '@/components/motion/haptic';
import { usePopIn } from '@/hooks/usePopIn';
import { kgToDisplay } from '@/utils/units';
import { toDateString } from '@/utils/dateUtils';
import { fmtShortDate } from '@/utils/format';
import { WeightTrendSparkline } from './WeightTrendSparkline';

export interface HeroWeightCardProps {
  onOpenUpdateModal?: () => void;
  /** Opens the goal settings; the status pill and the goal label call it */
  onPressGoal?: () => void;
  /**
   * True while a sheet covers the card (the weigh-in sheet). A goal reached meanwhile celebrates
   * once it has gone, so the burst is not played behind it.
   */
  holdCelebration?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** The goal pill pops in (0.6 to 1 over 180 ms) when the goal is reached after mount. */
const PopWrap: React.FC<{ animate: boolean; children: React.ReactNode }> = ({
  animate,
  children,
}) => {
  const popStyle = usePopIn(animate);
  return <Animated.View style={popStyle}>{children}</Animated.View>;
};

const PILL_HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };
const GOAL_HIT_SLOP = { top: 14, bottom: 14, left: 10, right: 10 };

/** The Weight tracker hero: current weight, trend, journey to the goal and the log button. */
export const HeroWeightCard: React.FC<HeroWeightCardProps> = ({
  onOpenUpdateModal,
  onPressGoal,
  holdCelebration = false,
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

  // Progress fill: a full-width bar slid along the clipping track with translateX (no layout per
  // frame), at the same fill duration and curve as the other bars. The dot rides its end.
  const progress = useSharedValue(progressPercent / 100);
  const trackWidth = useSharedValue(0);
  useEffect(() => {
    const target = progressPercent / 100;
    progress.value = reducedMotion
      ? target
      : withTiming(target, {
          duration: MotionDurations.fill,
          easing: MotionCurves.decelerate,
        });
  }, [progressPercent, reducedMotion, progress]);
  const onTrackLayout = useCallback(
    (e: LayoutChangeEvent) => trackWidth.set(e.nativeEvent.layout.width),
    [trackWidth]
  );
  // Hidden until the track is measured, so a full bar never shows for a frame
  const fillStyle = useAnimatedStyle(() => ({
    opacity: trackWidth.value > 0 ? 1 : 0,
    transform: [{ translateX: (progress.value - 1) * trackWidth.value }],
  }));
  const dotStyle = useAnimatedStyle(() => ({
    opacity: trackWidth.value > 0 ? 1 : 0,
    transform: [{ translateX: progress.value * trackWidth.value }],
  }));

  // Goal reached after mount: one success haptic and a modest confetti burst
  const [reachedAtMount] = useState(goalReached);
  const prevReached = useRef(goalReached);
  const [confetti, setConfetti] = useState(0);
  const [celebrationPending, setCelebrationPending] = useState(false);
  useEffect(() => {
    if (!prevReached.current && goalReached) setCelebrationPending(true);
    prevReached.current = goalReached;
  }, [goalReached]);
  // The weigh-in sheet is still covering (or sliding off) the card when the goal flips: wait for
  // it to be gone, then play the burst
  useEffect(() => {
    if (!celebrationPending || holdCelebration) return;
    const t = setTimeout(() => {
      setCelebrationPending(false);
      fireHaptic('success');
      setConfetti(c => c + 1);
    }, MotionDurations.emphasized + 60);
    return () => clearTimeout(t);
  }, [celebrationPending, holdCelebration]);

  const goalPill = (
    <PressableScale
      size="small"
      onPress={onPressGoal}
      hitSlop={PILL_HIT_SLOP}
      accessibilityRole="button"
      accessibilityLabel={`Goal weight ${displayTargetWeight} ${unit}. Edit goal`}
      style={[styles.pill, goalReached ? styles.pillReached : styles.pillToGo]}
    >
      {goalReached ? (
        <>
          <Ionicons name="checkmark-circle" size={14} color={Colors.successDark} />
          <Text style={[styles.pillText, { color: Colors.successDark }]}>Goal reached</Text>
        </>
      ) : (
        <Text style={[styles.pillText, { color: Colors.weight }]}>{`${toGo} ${unit} to go`}</Text>
      )}
    </PressableScale>
  );

  return (
    <View style={[styles.root, style]}>
      <View style={styles.topRow}>
        <Text style={styles.eyebrow}>Current weight</Text>
        {goalReached ? <PopWrap animate={!reachedAtMount}>{goalPill}</PopWrap> : goalPill}
      </View>

      <View style={styles.numberRow}>
        <NumberRoll value={displayCurrentWeight} style={styles.number} />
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
              goalReached && pastGoalKg >= 0.1 && { color: Colors.success },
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
          onLayout={onTrackLayout}
        >
          <View style={styles.clip} pointerEvents="none">
            <Animated.View style={[styles.fill, fillStyle]} />
          </View>
          <Animated.View style={[styles.dot, dotStyle]} pointerEvents="none" />
        </View>
        <View style={styles.journeyRow}>
          <Text style={styles.endLabel}>{`Start ${displayStartWeight}`}</Text>
          <PressableScale
            size="small"
            onPress={onPressGoal}
            hitSlop={GOAL_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Edit goal weight"
            style={styles.goalLabel}
          >
            <Ionicons name="flag-outline" size={13} color={Colors.textSecondary} />
            <Text style={styles.endLabel}>{`Goal ${displayTargetWeight}`}</Text>
          </PressableScale>
        </View>
      </View>

      <PressableScale
        size="large"
        haptic="selection"
        onPress={onOpenUpdateModal}
        accessibilityRole="button"
        accessibilityLabel="Log weigh-in"
        style={styles.button}
      >
        <Ionicons name="add" size={20} color={Colors.onPrimary} />
        <Text style={styles.buttonText}>Log weigh-in</Text>
      </PressableScale>

      <Confetti trigger={confetti} count={24} />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 4,
    padding: 16,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    elevation: 0,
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
  clip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 2,
    overflow: 'hidden',
  },
  fill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.weight,
  },
  dot: {
    position: 'absolute',
    left: -6,
    top: -4,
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
  button: {
    marginTop: 18,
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
