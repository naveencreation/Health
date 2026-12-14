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
 *
 * `shape: 'bar'` grows the glow vertically (and barely sideways) so a full-width bar never spills
 * past its card; `'round'` scales uniformly.
 *
 * When `resetKey` changes (for example the selected date) the new progress becomes the baseline
 * without pulsing, so switching to a day that is already complete never celebrates.
 */
export function useCompletionPulse(
  progress: number,
  resetKey?: string | number,
  shape: 'round' | 'bar' = 'round'
) {
  const reduced = useReducedMotionPref();
  const glow = useSharedValue(0);
  const prev = useRef(progress);
  const keyRef = useRef(resetKey);

  useEffect(() => {
    if (keyRef.current !== resetKey) {
      keyRef.current = resetKey;
      prev.current = progress;
      return;
    }
    const was = prev.current;
    prev.current = progress;
    if (progress < 1 || was >= 1) return;
    fireHaptic('success');
    if (reduced) return;
    glow.value = withSequence(
      withTiming(0.28, { duration: MotionDurations.fill / 3, easing: MotionCurves.easeOut }),
      withTiming(0, { duration: MotionDurations.fill, easing: MotionCurves.easeOut })
    );
  }, [progress, resetKey, reduced, glow]);

  return useAnimatedStyle(() => ({
    opacity: glow.value,
    transform:
      shape === 'bar'
        ? [{ scaleX: 1 + glow.value * 0.02 }, { scaleY: 1 + glow.value * 0.3 }]
        : [{ scale: 1 + glow.value * 0.3 }],
  }));
}
