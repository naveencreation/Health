import React, { useLayoutEffect, useRef } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { useReducedMotionPref } from './useReducedMotionPref';

export interface CrossFadeProps {
  /** When this changes after mount the content fades back in from a dip. */
  transitionKey: string | number;
  style?: StyleProp<ViewStyle>;
  duration?: number;
  children?: React.ReactNode;
}

/** Lowest opacity a retrigger dips to, so rapid key changes never flash to fully transparent. */
const DIP = 0.35;

/**
 * A2: dips and fades its (already updated) children back in whenever `transitionKey` changes;
 * children are never remounted. The dip starts in a layout effect (before paint) and a retrigger
 * mid-fade continues from the current opacity, never hard-resetting.
 */
export const CrossFade: React.FC<CrossFadeProps> = ({
  transitionKey,
  style,
  duration = MotionDurations.micro,
  children,
}) => {
  const reduced = useReducedMotionPref();
  const opacity = useSharedValue(1);
  const prevKey = useRef(transitionKey);

  useLayoutEffect(() => {
    if (prevKey.current === transitionKey) return;
    prevKey.current = transitionKey;
    if (reduced) {
      opacity.value = 1;
      return;
    }
    opacity.value = Math.min(opacity.value, DIP);
    opacity.value = withTiming(1, { duration, easing: MotionCurves.easeOut });
  }, [transitionKey, reduced, duration, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
};
