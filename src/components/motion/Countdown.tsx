import React, { useEffect, useRef, useState } from 'react';
import { StyleProp, StyleSheet, Text, TextStyle } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { MotionCurves } from '@/theme/motion';
import { fireHaptic } from './haptic';
import { useReducedMotionPref } from './useReducedMotionPref';

export interface CountdownProps {
  /** Start number. Default 5 (5-4-3-2-1-Go). */
  from?: number;
  /** Set true to run; resets when it goes false. */
  active: boolean;
  goLabel?: string;
  /** Called once "Go" has been shown. */
  onDone?: () => void;
  style?: StyleProp<TextStyle>;
  testID?: string;
}

const TICK_MS = 1000;
const POP_MS = 300;

/** M20: each number scales 1.2 to 1 and fades in over 300 ms; `light` per number, `medium` on Go. */
export const Countdown = React.memo(function Countdown({
  from = 5,
  active,
  goLabel = 'Go',
  onDone,
  style,
  testID,
}: CountdownProps) {
  const reduced = useReducedMotionPref();
  const [n, setN] = useState(from);
  const p = useSharedValue(1);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (!active) {
      setN(from);
      return;
    }
    setN(from);
    let current = from;
    const id = setInterval(() => {
      current -= 1;
      setN(current);
      if (current < 0) clearInterval(id);
    }, TICK_MS);
    return () => clearInterval(id);
  }, [active, from]);

  useEffect(() => {
    if (!active) return;
    if (n >= 1) fireHaptic('light');
    else if (n === 0) fireHaptic('medium');
    else {
      onDoneRef.current?.();
      return;
    }
    if (!reduced) {
      p.value = 0;
      p.value = withTiming(1, { duration: POP_MS, easing: MotionCurves.decelerate });
    }
  }, [n, active, reduced, p]);

  const animated = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ scale: 1.2 - 0.2 * p.value }],
  }));

  if (!active || n < 0) return null;
  return (
    <Animated.View style={animated} testID={testID} accessibilityLiveRegion="polite">
      <Text style={[styles.text, style]}>{n === 0 ? goLabel : String(n)}</Text>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  text: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 96,
    color: Colors.training,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
});
