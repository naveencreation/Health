import { useEffect, useRef } from 'react';
import { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';

/**
 * A13: badge / pill pop. The view fades in with a 0.6 to 1 scale over 180 ms when it mounts.
 * Pass `animate=false` for a pill that is already there on first render (no pop), and use the
 * returned style on an Animated.View. Reduced motion fades only. No haptic here: the goal pulse owns it.
 *
 * When `resetKey` changes (for example the selected date) the pill settles into its new state
 * without a pop, the same contract as `useCompletionPulse`.
 */
export function usePopIn(animate: boolean, resetKey?: string | number) {
  const reduced = useReducedMotionPref();
  const progress = useSharedValue(animate ? 0 : 1);

  const keyRef = useRef(resetKey);

  useEffect(() => {
    if (keyRef.current !== resetKey) {
      keyRef.current = resetKey;
      // A different day or context: show the state as it is, never pop
      progress.value = 1;
      return;
    }
    if (!animate) return;
    progress.value = withTiming(1, {
      duration: MotionDurations.standard,
      easing: MotionCurves.easeOut,
    });
    // Runs on mount and when the reset key changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  return useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: reduced ? [] : [{ scale: 0.6 + 0.4 * progress.value }],
  }));
}
