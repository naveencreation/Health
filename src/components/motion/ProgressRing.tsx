import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { AnimatedSvgRing } from '@/components/common/AnimatedSvgRing';
import { AnimatedProgressBar } from '@/components/common/AnimatedProgressBar';
import { Colors } from '@/theme/colors';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { useCompletionPulse } from './useCompletionPulse';

export interface ProgressRingProps {
  /** 0..1 */
  progress: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  /** Centre content. */
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** M9 ring: fills old to new over 600 ms decelerate; one glow pulse + `success` at 100%. */
export const ProgressRing = React.memo(function ProgressRing({
  progress,
  size = 64,
  strokeWidth = 6,
  color = Colors.training,
  trackColor = Colors.trainingTrack,
  children,
  style,
  testID,
}: ProgressRingProps) {
  const glow = useCompletionPulse(progress);
  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityValue={{
        min: 0,
        max: 100,
        now: Math.round(Math.min(1, Math.max(0, progress)) * 100),
      }}
      style={[{ width: size, height: size }, styles.center, style]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: size / 2, backgroundColor: color, elevation: 0 },
          glow,
        ]}
      />
      <AnimatedSvgRing
        size={size}
        strokeWidth={strokeWidth}
        progress={progress}
        strokeColor={color}
        backgroundColor={trackColor}
        duration={MotionDurations.fill}
        easing={MotionCurves.decelerate}
      />
      {children ? <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View> : null}
    </View>
  );
});

export interface ProgressFillProps {
  /** 0..1 */
  progress: number;
  height?: number;
  color?: string;
  trackColor?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** M9 bar: same behaviour as ProgressRing, linear bar. */
export const ProgressFill = React.memo(function ProgressFill({
  progress,
  height = 8,
  color = Colors.training,
  trackColor = Colors.trainingTrack,
  style,
  testID,
}: ProgressFillProps) {
  const glow = useCompletionPulse(progress);
  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityValue={{
        min: 0,
        max: 100,
        now: Math.round(Math.min(1, Math.max(0, progress)) * 100),
      }}
      style={style}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: height / 2, backgroundColor: color, elevation: 0 },
          glow,
        ]}
      />
      <AnimatedProgressBar
        progress={progress}
        height={height}
        fillColor={color}
        trackColor={trackColor}
        duration={MotionDurations.fill}
        easing={MotionCurves.decelerate}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
