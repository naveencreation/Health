import { useCallback } from 'react';
import {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { fireHaptic } from './haptic';
import { useReducedMotionPref } from './useReducedMotionPref';

const SHAKE_PX = 4;
const SHAKE_MS = MotionDurations.shakeLeg; // four legs = 140 ms

/**
 * Error / limit shake: `warning` haptic plus a 4 px, 140 ms horizontal shake. Under reduced motion
 * only the haptic fires. Apply `style` to an Animated.View.
 */
export function useShake() {
  const reduced = useReducedMotionPref();
  const offset = useSharedValue(0);

  const shake = useCallback(() => {
    fireHaptic('warning');
    if (reduced) return;
    const leg = (to: number) =>
      withTiming(to, { duration: SHAKE_MS, easing: MotionCurves.easeOut });
    offset.value = withSequence(leg(SHAKE_PX), leg(-SHAKE_PX), leg(SHAKE_PX / 2), leg(0));
  }, [reduced, offset]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));

  return { style, shake };
}
