import React, { useLayoutEffect } from 'react';
import { StyleSheet, ViewStyle, StyleProp } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
} from 'react-native-reanimated';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';

interface ScreenTransitionContainerProps {
  children: React.ReactNode;
  direction?: 'forward' | 'backward' | 'fade';
  transitionKey: string | number;
  style?: StyleProp<ViewStyle>;
  /** Defaults to MotionDurations.reveal */
  duration?: number;
}

export const ScreenTransitionContainer: React.FC<ScreenTransitionContainerProps> = ({
  children,
  direction = 'forward',
  transitionKey,
  style,
  duration = MotionDurations.reveal,
}) => {
  const reduced = useReducedMotionPref();
  // Settled until the layout effect below starts the entrance (before the first paint)
  const animValue = useSharedValue(1);

  // Layout effect: the new content's first painted frame is already the start of its entrance,
  // not the finished state followed by a reset
  useLayoutEffect(() => {
    // A change mid-transition carries on from where it is; only a settled one starts over
    if (animValue.value >= 1) animValue.value = 0;
    animValue.value = withTiming(1, { duration, easing: MotionCurves.easeOut });
  }, [transitionKey, duration, animValue]);

  // Reduced motion keeps the fade and drops the travel
  const offset = reduced ? 0 : direction === 'forward' ? 32 : direction === 'backward' ? -32 : 0;

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(animValue.value, [0, 0.4, 1], [0, 0.7, 1]),
    transform:
      offset !== 0 ? [{ translateX: interpolate(animValue.value, [0, 1], [offset, 0]) }] : [],
  }));

  return <Animated.View style={[styles.container, style, animatedStyle]}>{children}</Animated.View>;
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
  },
});
