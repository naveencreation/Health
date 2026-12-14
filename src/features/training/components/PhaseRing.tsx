import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export interface PhaseRingProps {
  /** Phase index; a new value starts the new phase's ring from where the clock says it is. */
  phaseKey: number;
  /** Bumps on skip or restart, so the run re-syncs even when the phase index did not change. */
  epoch?: number;
  /** The clock is ticking. False holds the ring where it is. */
  running: boolean;
  /** Length of the current phase. */
  durMs: number;
  /** Time left in the phase, read from the live clock at the moment a run (re)starts. */
  getLeftMs: () => number;
  /** Time left as of the last render; only used to keep the ring right under reduced motion. */
  leftMs: number;
  /** An open-ended phase holds full once its time is up. */
  open?: boolean;
  size: number;
  strokeWidth: number;
  color: string;
  trackColor?: string;
  children?: React.ReactNode;
  testID?: string;
}

/**
 * The player's phase ring. Instead of being retargeted by every clock tick it is one linear
 * UI-thread `withTiming` from where the phase is now to full over the time that is left; it
 * restarts only when the phase, a skip or a pause/resume changes. The progress text is the
 * caller's own 1 Hz state.
 */
export const PhaseRing = React.memo(function PhaseRing({
  phaseKey,
  epoch = 0,
  running,
  durMs,
  getLeftMs,
  leftMs,
  open,
  size,
  strokeWidth,
  color,
  trackColor = Colors.trainingTrack,
  children,
  testID,
}: PhaseRingProps) {
  const reduced = useReducedMotionPref();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = useSharedValue(0);

  const fractionOf = (left: number) =>
    durMs <= 0 || (open && left <= 0) ? 1 : Math.min(1, Math.max(0, 1 - left / durMs));

  // Start, restart (phase, skip) and pause/resume. Layout effect: the first painted frame of a
  // new phase is already at its start, never the old phase's end.
  React.useLayoutEffect(() => {
    const left = getLeftMs();
    const start = fractionOf(left);
    cancelAnimation(progress);
    progress.value = start;
    if (!running || reduced || left <= 0) return;
    progress.value = withTiming(1, { duration: left, easing: Easing.linear });
    // fractionOf and getLeftMs read the latest clock; only these triggers restart the run
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phaseKey, epoch, running, durMs, reduced, progress]);

  // Reduced motion: no continuous motion, step the ring once a second with the text
  useEffect(() => {
    if (reduced) progress.value = fractionOf(leftMs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, leftMs, progress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value),
  }));

  const shown = Math.round(fractionOf(leftMs) * 100);

  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: shown }}
      style={[{ width: size, height: size }, styles.center]}
    >
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeLinecap="round"
          fill="none"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          animatedProps={animatedProps}
        />
      </Svg>
      {children ? <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
