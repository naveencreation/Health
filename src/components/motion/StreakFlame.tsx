import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { fireHaptic } from './haptic';
import { NumberRoll } from './NumberRoll';
import { useReducedMotionPref } from './useReducedMotionPref';

export interface StreakFlameProps {
  streak: number;
  color?: string;
  size?: number;
  testID?: string;
}

/** M22: when the streak goes up the flame scales 1, 1.15, 1 over 300 ms and the number rolls. */
export const StreakFlame = React.memo(function StreakFlame({
  streak,
  color = Colors.steps,
  size = 22,
  testID,
}: StreakFlameProps) {
  const reduced = useReducedMotionPref();
  const scale = useSharedValue(1);
  const prev = useRef(streak);

  useEffect(() => {
    const was = prev.current;
    prev.current = streak;
    if (streak <= was) return;
    fireHaptic('success');
    if (reduced) return;
    scale.value = withSequence(
      withTiming(1.15, { duration: MotionDurations.bump, easing: MotionCurves.easeOut }),
      withTiming(1, { duration: MotionDurations.bump, easing: MotionCurves.easeOut })
    );
  }, [streak, reduced, scale]);

  const flame = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <View style={styles.row} testID={testID} accessible accessibilityLabel={`${streak} day streak`}>
      <Animated.View style={flame}>
        <Ionicons name="flame" size={size} color={color} />
      </Animated.View>
      <NumberRoll
        value={streak}
        style={{ fontFamily: Fonts.urbanist.extraBold, fontSize: size * 0.9 }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
