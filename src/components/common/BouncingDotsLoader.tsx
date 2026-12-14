import React, { useEffect } from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';

interface BouncingDotsLoaderProps {
  color?: string;
  size?: number;
  gap?: number;
  style?: StyleProp<ViewStyle>;
}

export const BouncingDotsLoader: React.FC<BouncingDotsLoaderProps> = ({
  color = '#FFFFFF',
  size = 7,
  gap = 5,
  style,
}) => {
  const reduced = useReducedMotionPref();
  const dot1 = useSharedValue(0);
  const dot2 = useSharedValue(0);
  const dot3 = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      dot1.value = 0;
      dot2.value = 0;
      dot3.value = 0;
      return;
    }
    const period = MotionDurations.loader * 3;
    // Each dot rises and falls once per period; the trailing rest keeps the three in step
    const bounce = (delay: number) =>
      withRepeat(
        withSequence(
          withDelay(
            delay,
            withTiming(-6, { duration: MotionDurations.loader, easing: MotionCurves.easeOut })
          ),
          withTiming(0, { duration: MotionDurations.loader, easing: MotionCurves.easeIn }),
          withDelay(period - delay - MotionDurations.loader * 2, withTiming(0, { duration: 0 }))
        ),
        -1,
        false
      );

    dot1.value = bounce(0);
    dot2.value = bounce(MotionDurations.loader * 0.44);
    dot3.value = bounce(MotionDurations.loader * 0.88);
  }, [dot1, dot2, dot3, reduced]);

  const dot1Style = useAnimatedStyle(() => ({ transform: [{ translateY: dot1.value }] }));
  const dot2Style = useAnimatedStyle(() => ({ transform: [{ translateY: dot2.value }] }));
  const dot3Style = useAnimatedStyle(() => ({ transform: [{ translateY: dot3.value }] }));

  const dotBaseStyle = {
    width: size,
    height: size,
    borderRadius: size / 2,
    backgroundColor: color,
    marginHorizontal: gap / 2,
  };

  return (
    <View style={[styles.container, style]}>
      <Animated.View style={[dotBaseStyle, dot1Style]} />
      <Animated.View style={[dotBaseStyle, dot2Style]} />
      <Animated.View style={[dotBaseStyle, dot3Style]} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 24,
  },
});
