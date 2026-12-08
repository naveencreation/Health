import React, { useCallback } from 'react';
import {
  Pressable,
  PressableProps,
  StyleProp,
  ViewStyle,
  GestureResponderEvent,
} from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { MotionCurves, MotionDurations, PressedOpacity, PressScale } from '@/theme/motion';
import { fireHaptic, HapticKind } from './haptic';
import { useReducedMotionPref } from './useReducedMotionPref';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** 'small' = 0.97 (steppers, ticks, chips), 'large' = 0.985 (cards, big buttons). */
  size?: 'small' | 'large';
  /** Haptic fired on press (primary actions only). */
  haptic?: HapticKind;
}

/** M1: press feedback. Scale over 100 ms in, 140 ms out; opacity 0.7 under reduced motion. */
export const PressableScale = React.memo(function PressableScale({
  children,
  style,
  size = 'small',
  haptic,
  onPress,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const reduced = useReducedMotionPref();
  const pressed = useSharedValue(0);
  const target = size === 'large' ? PressScale.large : PressScale.small;

  const handleIn = useCallback(
    (e: GestureResponderEvent) => {
      pressed.value = withTiming(1, {
        duration: MotionDurations.instant,
        easing: MotionCurves.easeOut,
      });
      onPressIn?.(e);
    },
    [onPressIn, pressed]
  );
  const handleOut = useCallback(
    (e: GestureResponderEvent) => {
      pressed.value = withTiming(0, {
        duration: MotionDurations.micro,
        easing: MotionCurves.easeOut,
      });
      onPressOut?.(e);
    },
    [onPressOut, pressed]
  );
  const handlePress = useCallback(
    (e: GestureResponderEvent) => {
      if (haptic) fireHaptic(haptic);
      onPress?.(e);
    },
    [haptic, onPress]
  );

  const animatedStyle = useAnimatedStyle(() =>
    reduced
      ? { opacity: 1 - pressed.value * (1 - PressedOpacity) }
      : { transform: [{ scale: 1 - pressed.value * (1 - target) }] }
  );

  return (
    <AnimatedPressable
      {...rest}
      onPress={handlePress}
      onPressIn={handleIn}
      onPressOut={handleOut}
      style={[style, animatedStyle]}
    >
      {children}
    </AnimatedPressable>
  );
});
