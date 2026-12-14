import React, { useEffect, useMemo, useRef } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  Easing,
} from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { fireHaptic } from './haptic';
import { useReducedMotionPref } from './useReducedMotionPref';

export interface RestDrainBarProps {
  remainingMs: number;
  totalMs: number;
  color?: string;
  height?: number;
  /** How often the parent updates `remainingMs`; the drain eases linearly across this span. */
  updateIntervalMs?: number;
  /** Fire `light` in the last 3 s and `heavy` at 0. Off by default: the timer owner usually does. */
  haptics?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const MAX_TICKS = 60;

/** M8 (visual): linear drain with one tick per second, last-3 s pulse 1.04, accent flash at 0. */
export const RestDrainBar = React.memo(function RestDrainBar({
  remainingMs,
  totalMs,
  color = Colors.training,
  height = 10,
  updateIntervalMs = 1000,
  haptics = false,
  style,
  testID,
}: RestDrainBarProps) {
  const reduced = useReducedMotionPref();
  const fraction = totalMs > 0 ? Math.min(1, Math.max(0, remainingMs / totalMs)) : 0;
  const level = useSharedValue(fraction);
  const pulse = useSharedValue(1);
  const flash = useSharedValue(0);
  const prevSecond = useRef(Math.ceil(remainingMs / 1000));
  /** Where the running drain started: used to tell a normal tick from a resize or a resume. */
  const anchor = useRef<{ at: number; remainingMs: number } | null>(null);

  useEffect(() => {
    if (reduced) {
      level.value = fraction;
      anchor.current = null;
      return;
    }
    const now = Date.now();
    const running = anchor.current;
    if (running) {
      // A normal parent tick lands where the running drain says the clock should be; leave the
      // animation alone so a late JS tick can never stall or restart it
      const predicted = running.remainingMs - (now - running.at);
      if (Math.abs(remainingMs - predicted) <= updateIntervalMs * 1.5) return;
    }
    anchor.current = { at: now, remainingMs };
    if (remainingMs <= 0 || totalMs <= 0) {
      level.value = withTiming(0, {
        duration: MotionDurations.standard,
        easing: MotionCurves.easeOut,
      });
      return;
    }
    const jumped = running !== null && Math.abs(fraction - level.value) > 0.001;
    if (jumped) {
      // Resize (+/-15 s) or resume: ease to the new level, then drain the rest of the time
      const settle = Math.min(MotionDurations.standard, remainingMs);
      level.value = withSequence(
        withTiming(fraction, { duration: settle, easing: MotionCurves.easeInOut }),
        withTiming(0, { duration: Math.max(1, remainingMs - settle), easing: Easing.linear })
      );
    } else {
      // Start: one linear drain to empty over everything that is left
      level.value = withTiming(0, { duration: remainingMs, easing: Easing.linear });
    }
  }, [fraction, remainingMs, totalMs, updateIntervalMs, reduced, level]);

  useEffect(() => {
    const second = Math.ceil(remainingMs / 1000);
    if (second === prevSecond.current) return;
    prevSecond.current = second;
    if (remainingMs > 0 && second <= 3) {
      if (!reduced) {
        pulse.value = withSequence(
          withTiming(1.04, { duration: MotionDurations.instant, easing: MotionCurves.easeOut }),
          withTiming(1, { duration: MotionDurations.standard, easing: MotionCurves.easeOut })
        );
      }
      if (haptics) fireHaptic('light');
    } else if (remainingMs <= 0) {
      flash.value = withSequence(
        withTiming(1, { duration: MotionDurations.instant }),
        withTiming(0, { duration: MotionDurations.emphasized * 2, easing: MotionCurves.easeIn })
      );
      if (haptics) fireHaptic('heavy');
    }
  }, [remainingMs, reduced, haptics, pulse, flash]);

  const fillStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: Math.max(0.0001, level.value) }],
  }));
  const wrapStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));

  const tickCount = Math.min(MAX_TICKS, Math.max(0, Math.ceil(totalMs / 1000) - 1));
  const ticks = useMemo(
    () =>
      Array.from({ length: tickCount }, (_, i) => (
        <View
          key={i}
          style={[styles.tick, { left: `${((i + 1) / Math.ceil(totalMs / 1000)) * 100}%` }]}
        />
      )),
    [tickCount, totalMs]
  );

  return (
    <Animated.View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityValue={{
        min: 0,
        max: Math.round(totalMs / 1000),
        now: Math.ceil(remainingMs / 1000),
      }}
      style={[styles.track, { height, borderRadius: height / 2 }, style, wrapStyle]}
    >
      <Animated.View
        style={[styles.fill, { backgroundColor: color, transformOrigin: 'left center' }, fillStyle]}
      />
      {ticks}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: color }, flashStyle]}
      />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: Colors.trainingTrack,
    borderCurve: 'continuous',
  },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  tick: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: Colors.card,
    opacity: 0.55,
  },
});
