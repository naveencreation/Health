import React, { useEffect } from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { ControlRadii } from '@/theme/controls';
import { useMotionPreference } from '@/hooks/useMotionPreference';

/** One full pulse leg of the loading shimmer. */
const PULSE_DURATION_MS = 900;

export interface SkeletonProps {
  width?: number | `${number}%`;
  height: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  width = '100%',
  height,
  radius = ControlRadii.card,
  style,
}) => {
  const reducedMotion = useMotionPreference();
  const opacity = useSharedValue(0.65);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(opacity);
      opacity.value = 0.75;
      return;
    }
    opacity.value = withRepeat(withTiming(1, { duration: PULSE_DURATION_MS }), -1, true);
    return () => cancelAnimation(opacity);
  }, [opacity, reducedMotion]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[styles.block, { width, height, borderRadius: radius }, animStyle, style]}
    />
  );
};

const styles = StyleSheet.create({
  block: {
    backgroundColor: Colors.surfaceInset,
  },
});
