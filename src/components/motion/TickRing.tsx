import React, { useCallback, useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  withTiming,
  withDelay,
} from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { fireHaptic } from './haptic';
import { PressableScale } from './PressableScale';
import { useReducedMotionPref } from './useReducedMotionPref';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

export interface TickRingProps {
  checked: boolean;
  onToggle: (next: boolean) => void;
  color?: string;
  /** Visual diameter; the hit area is at least 44 px. */
  size?: number;
  accessibilityLabel?: string;
  disabled?: boolean;
  /** Fire the `medium` haptic when ticking on. Default true; pass false when the caller already does. */
  haptic?: boolean;
  testID?: string;
}

const RING_MS = MotionDurations.ring;
const CHECK_MS = MotionDurations.standard;
const CHECK_LEN = 24;

/** M7: circle stroke fills over 220 ms, then the check draws over 180 ms. `medium` haptic. */
export const TickRing = React.memo(function TickRing({
  checked,
  onToggle,
  color = Colors.training,
  size = 28,
  accessibilityLabel,
  disabled,
  haptic = true,
  testID,
}: TickRingProps) {
  const reduced = useReducedMotionPref();
  const ring = useSharedValue(checked ? 1 : 0);
  const check = useSharedValue(checked ? 1 : 0);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduced) {
      ring.value = checked ? 1 : 0;
      check.value = checked ? 1 : 0;
      return;
    }
    if (checked) {
      ring.value = withTiming(1, { duration: RING_MS, easing: MotionCurves.easeOut });
      check.value = withDelay(
        RING_MS * 0.6,
        withTiming(1, { duration: CHECK_MS, easing: MotionCurves.easeOut })
      );
    } else {
      check.value = withTiming(0, { duration: CHECK_MS / 2, easing: MotionCurves.easeIn });
      ring.value = withTiming(0, { duration: RING_MS, easing: MotionCurves.easeIn });
    }
  }, [checked, reduced, ring, check]);

  const stroke = 2.5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ringProps = useAnimatedProps(() => ({
    strokeDashoffset: c * (1 - ring.value),
    fillOpacity: ring.value,
  }));
  const checkProps = useAnimatedProps(() => ({ strokeDashoffset: CHECK_LEN * (1 - check.value) }));

  const handlePress = useCallback(() => {
    const next = !checked;
    if (next && haptic) fireHaptic('medium');
    onToggle(next);
  }, [checked, haptic, onToggle]);

  const s = size;
  return (
    <PressableScale
      onPress={handlePress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled: !!disabled }}
      accessibilityLabel={accessibilityLabel}
      style={[styles.hit, { minWidth: Math.max(44, size), minHeight: Math.max(44, size) }]}
      testID={testID}
    >
      <Svg width={s} height={s}>
        <Circle
          cx={s / 2}
          cy={s / 2}
          r={r}
          stroke={Colors.textMuted}
          strokeOpacity={0.45}
          strokeWidth={stroke}
          fill="none"
        />
        <AnimatedCircle
          cx={s / 2}
          cy={s / 2}
          r={r}
          stroke={color}
          fill={color}
          strokeWidth={stroke}
          strokeDasharray={`${c} ${c}`}
          strokeLinecap="round"
          transform={`rotate(-90 ${s / 2} ${s / 2})`}
          animatedProps={ringProps}
        />
        <AnimatedPath
          d={`M ${s * 0.3} ${s * 0.52} L ${s * 0.45} ${s * 0.67} L ${s * 0.72} ${s * 0.36}`}
          stroke={Colors.onPrimary}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          strokeDasharray={`${CHECK_LEN} ${CHECK_LEN}`}
          animatedProps={checkProps}
        />
      </Svg>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  hit: { alignItems: 'center', justifyContent: 'center' },
});
