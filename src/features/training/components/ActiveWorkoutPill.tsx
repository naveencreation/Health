import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/theme/colors';
import { PressableScale } from '@/components/motion/PressableScale';
import { Fonts } from '@/theme/typography';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { BASE_BAR_HEIGHT } from '@/components/navigation/BottomNavBar';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { useTrainingSession } from '../hooks/useTrainingSession';
import { useRestTimer } from '../hooks/useRestTimer';
import { formatRestClock } from '../services/trainingFormat';

export const PILL_HEIGHT = 44;
/** Gap between the pill and the top of the bottom navigation bar. */
const NAV_GAP = 8;

export interface ActiveWorkoutPillProps {
  /** Hide when a camera overlay (FoodVision / BarcodeScanner) is visible */
  hidden?: boolean;
}

/** Elapsed clock and rest countdown; the only part that re-renders every tick. */
const PillClock: React.FC = () => {
  const { draft, getElapsedSec, onRestExpired } = useTrainingSession();
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const rest = useRestTimer({
    restEndsAtMs: draft?.restEndsAtMs ?? null,
    restDurationSec: draft?.restDurationSec ?? 90,
    restDoneAtMs: draft?.restDoneAtMs ?? null,
    onExpiredWhileActive: onRestExpired,
  });
  return (
    <View style={styles.right}>
      <Text style={styles.elapsed} testID="pill-elapsed">
        {formatRestClock(getElapsedSec(tick))}
      </Text>
      {rest.isRunning ? (
        <Text style={styles.rest} testID="pill-rest">
          · Rest {formatRestClock(rest.remainingSec)}
        </Text>
      ) : null}
    </View>
  );
};

export const ActiveWorkoutPill: React.FC<ActiveWorkoutPillProps> = ({ hidden = false }) => {
  const { draft, isExpanded, expand } = useTrainingSession();
  const insets = useSafeAreaInsets();
  const reducedMotion = useMotionPreference();
  const enter = useSharedValue(0);
  const pulse = useSharedValue(1);
  const visible = Boolean(draft) && !isExpanded && !hidden;

  useEffect(() => {
    if (!visible) {
      enter.value = 0;
      return;
    }
    enter.value = withTiming(1, {
      duration: MotionDurations.standard,
      easing: MotionCurves.easeOut,
    });
  }, [visible, enter]);

  useEffect(() => {
    if (!visible || reducedMotion) {
      cancelAnimation(pulse);
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(
      withTiming(0.35, { duration: MotionDurations.pulse, easing: MotionCurves.easeInOut }),
      -1,
      true
    );
    return () => cancelAnimation(pulse);
  }, [visible, reducedMotion, pulse]);

  const enterStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: reducedMotion ? [] : [{ translateY: (1 - enter.value) * 8 }],
  }));
  const dotStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  if (!draft || !visible) return null;

  const bottom = BASE_BAR_HEIGHT + insets.bottom + NAV_GAP;

  return (
    <Animated.View
      style={[styles.container, { bottom }, enterStyle]}
      pointerEvents="box-none"
      testID="active-workout-pill-container"
    >
      <PressableScale
        onPress={expand}
        style={styles.pill}
        accessibilityRole="button"
        accessibilityLabel={`Resume workout ${draft.name}`}
        testID="active-workout-pill"
      >
        <Animated.View style={[styles.dot, dotStyle]} />
        <Text style={styles.title} numberOfLines={1}>
          {draft.name}
        </Text>
        <PillClock />
      </PressableScale>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 60,
  },
  pill: {
    height: PILL_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.textPrimary,
    borderRadius: PILL_HEIGHT / 2,
    paddingHorizontal: 16,
    shadowColor: Colors.textPrimary,
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 16,
    elevation: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.training,
    elevation: 0,
  },
  title: {
    flex: 1,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.onPrimary,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  elapsed: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.onPrimary,
    fontVariant: ['tabular-nums'],
  },
  rest: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.trainingLight,
    fontVariant: ['tabular-nums'],
  },
});
