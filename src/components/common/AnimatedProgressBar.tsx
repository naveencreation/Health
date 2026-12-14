import React, { useCallback, useEffect } from 'react';
import { LayoutChangeEvent, View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';

interface AnimatedProgressBarProps {
  progress: number; // 0 to 1
  height?: number;
  trackColor?: string;
  fillColor?: string;
  /** Defaults to MotionDurations.fill. */
  duration?: number;
  /** Easing curve; defaults to MotionCurves.decelerate. */
  easing?: (t: number) => number;
  /** Fill from empty on first mount instead of starting at the current value. */
  animateOnMount?: boolean;
  style?: StyleProp<ViewStyle>;
  fillStyle?: StyleProp<ViewStyle>;
}

/**
 * Progress bar. The fill is always full width and slides along the track with `translateX`
 * (clipped by the track), so no layout runs during the fill and the rounded cap keeps its shape.
 */
export const AnimatedProgressBar: React.FC<AnimatedProgressBarProps> = ({
  progress,
  height = 6,
  trackColor = '#E2E8F0',
  fillColor = '#10B981',
  duration = MotionDurations.fill,
  easing = MotionCurves.decelerate,
  animateOnMount = false,
  style,
  fillStyle,
}) => {
  const clamped = Math.max(0, Math.min(1, progress));
  const animatedProgress = useSharedValue(animateOnMount ? 0 : clamped);
  const trackWidth = useSharedValue(0);
  const isReducedMotion = useReducedMotionPref();

  useEffect(() => {
    if (isReducedMotion) {
      animatedProgress.value = clamped;
      return;
    }
    // Retargets from wherever the fill currently is
    animatedProgress.value = withTiming(clamped, { duration, easing });
  }, [clamped, duration, easing, animatedProgress, isReducedMotion]);

  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      trackWidth.set(e.nativeEvent.layout.width);
    },
    [trackWidth]
  );

  const fillAnimatedStyle = useAnimatedStyle(() => ({
    // Hidden until the track is measured so a full bar never shows for a frame
    opacity: trackWidth.value > 0 ? 1 : 0,
    transform: [{ translateX: (animatedProgress.value - 1) * trackWidth.value }],
  }));

  return (
    <View
      onLayout={onLayout}
      style={[
        styles.track,
        { height, backgroundColor: trackColor, borderRadius: height / 2 },
        style,
      ]}
    >
      <Animated.View
        style={[
          styles.fill,
          {
            height,
            backgroundColor: fillColor,
            borderRadius: height / 2,
          },
          fillAnimatedStyle,
          fillStyle,
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
  fill: {
    width: '100%',
    height: '100%',
  },
});
