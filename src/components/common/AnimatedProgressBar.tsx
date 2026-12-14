import React, { useEffect } from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
  Easing,
} from 'react-native-reanimated';
import { Colors } from '@/theme/colors';

/** Module-level so the default is referentially stable across renders (effect dep). */
const DEFAULT_EASING = Easing.out(Easing.cubic);

interface AnimatedProgressBarProps {
  progress: number; // 0 to 1
  height?: number;
  trackColor?: string;
  fillColor?: string;
  duration?: number;
  /** Easing curve; defaults to cubic ease-out. */
  easing?: (t: number) => number;
  style?: StyleProp<ViewStyle>;
  fillStyle?: StyleProp<ViewStyle>;
}

export const AnimatedProgressBar: React.FC<AnimatedProgressBarProps> = ({
  progress,
  height = 6,
  trackColor = Colors.borderInset,
  fillColor = Colors.primary,
  duration = 400,
  easing = DEFAULT_EASING,
  style,
  fillStyle,
}) => {
  const clamped = Math.max(0, Math.min(1, progress));
  const animatedProgress = useSharedValue(clamped);
  const isReducedMotion = useMotionPreference();

  useEffect(() => {
    if (isReducedMotion) {
      animatedProgress.value = clamped;
      return;
    }

    animatedProgress.value = withTiming(clamped, {
      duration,
      easing,
    });
  }, [clamped, duration, easing, animatedProgress, isReducedMotion]);

  const fillAnimatedStyle = useAnimatedStyle(() => ({
    width: `${interpolate(animatedProgress.value, [0, 1], [0, 100])}%`,
  }));

  return (
    <View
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
    height: '100%',
  },
});
