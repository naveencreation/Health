import { useEffect, useRef } from 'react';
import {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
} from 'react-native-reanimated';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { fireHaptic } from './haptic';
import { useReducedMotionPref } from './useReducedMotionPref';

/**
 * When `progress` crosses from below 1 to 1 (never on first mount) play one soft glow pulse and a
 * `success` haptic. Returns an animated style for an absolutely positioned glow layer.
 */
export function useCompletionPulse(progress: number) {
  const reduced = useReducedMotionPref();
  const glow = useSharedValue(0);
  const prev = useRef(progress);

  useEffect(() => {
    const was = prev.current;
    prev.current = progress;
    if (progress < 1 || was >= 1) return;
    fireHaptic('success');
    if (reduced) return;
    glow.value = withSequence(
      withTiming(0.28, { duration: MotionDurations.fill / 3, easing: MotionCurves.easeOut }),
      withTiming(0, { duration: MotionDurations.fill, easing: MotionCurves.easeOut })
    );
  }, [progress, reduced, glow]);

  return useAnimatedStyle(() => ({
    opacity: glow.value,
    transform: [{ scale: 1 + glow.value * 0.3 }],
  }));
}
