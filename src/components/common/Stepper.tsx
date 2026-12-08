import React, { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  SharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { MotionCurves } from '@/theme/motion';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { PressableScale } from '@/components/motion/PressableScale';
import { fireHaptic } from '@/components/motion/haptic';
import { REPEAT_DELAY_MS, repeatIntervalAt, stepValue } from '@/components/motion/logic';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';

export interface StepperProps {
  value: number;
  onChange: (next: number) => void;
  step?: number;
  min?: number;
  max?: number;
  format?: (val: number) => string;
  size?: 'md' | 'lg';
  accessibilityLabel: string;
  testID?: string;
}

const SHAKE_PX = 4;
const SHAKE_MS = 35; // four legs = 140 ms

function playShake(shake: SharedValue<number>) {
  const leg = (to: number) => withTiming(to, { duration: SHAKE_MS, easing: MotionCurves.easeOut });
  shake.value = withSequence(leg(SHAKE_PX), leg(-SHAKE_PX), leg(SHAKE_PX / 2), leg(0));
}

/**
 * Stepper (M6): press scale, NumberRoll value, hold-to-repeat (400 ms delay, then 120 ms speeding
 * up to 60 ms), a `light` haptic per step and a 4 px shake + `warning` at a limit.
 */
export const Stepper: React.FC<StepperProps> = ({
  value,
  onChange,
  step = 1,
  min = 0,
  max = Number.POSITIVE_INFINITY,
  format,
  size = 'md',
  accessibilityLabel,
  testID,
}) => {
  const reduced = useReducedMotionPref();
  const repeatTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentRef = useRef(value);
  currentRef.current = value;
  const shake = useSharedValue(0);

  const stopRepeat = useCallback(() => {
    if (repeatTimerRef.current) {
      clearTimeout(repeatTimerRef.current);
      repeatTimerRef.current = null;
    }
  }, []);

  // Never leave the auto-repeat timer running after unmount
  useEffect(() => stopRepeat, [stopRepeat]);

  const hitLimit = useCallback(() => {
    fireHaptic('warning');
    if (reduced) return;
    playShake(shake);
  }, [reduced, shake]);

  /** Returns false when the step could not be applied (limit reached). */
  const applyDelta = useCallback(
    (delta: number) => {
      const result = stepValue(currentRef.current, delta, min, max);
      if (!result.changed) {
        hitLimit();
        return false;
      }
      fireHaptic('light');
      currentRef.current = result.value;
      onChange(result.value);
      return true;
    },
    [hitLimit, max, min, onChange]
  );

  const startRepeat = useCallback(
    (delta: number) => {
      stopRepeat();
      let tick = 0;
      const run = () => {
        if (!applyDelta(delta)) {
          stopRepeat();
          return;
        }
        repeatTimerRef.current = setTimeout(run, repeatIntervalAt(tick));
        tick += 1;
      };
      run();
    },
    [applyDelta, stopRepeat]
  );

  const btnDim = size === 'lg' ? 52 : 48;
  const atMin = value <= min;
  const atMax = value >= max;
  const display = format ? format(value) : String(value);

  const rowShake = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const button = (dir: 1 | -1, atLimit: boolean) => (
    <PressableScale
      onPress={() => applyDelta(dir * step)}
      onLongPress={() => startRepeat(dir * step)}
      delayLongPress={REPEAT_DELAY_MS}
      onPressOut={stopRepeat}
      accessibilityRole="button"
      accessibilityLabel={`${dir === 1 ? 'Increase' : 'Decrease'} ${accessibilityLabel}`}
      accessibilityState={{ disabled: atLimit }}
      style={[styles.btn, { width: btnDim, height: btnDim }, atLimit && styles.disabled]}
    >
      <Ionicons name={dir === 1 ? 'add' : 'remove'} size={20} color={Colors.textPrimary} />
    </PressableScale>
  );

  return (
    <Animated.View style={[styles.row, rowShake]} testID={testID}>
      {button(-1, atMin)}
      <View style={styles.valueBox}>
        <NumberRoll value={display} style={styles.value} />
      </View>
      {button(1, atMax)}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  btn: {
    borderRadius: ControlRadii.control,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceInset,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.4,
  },
  valueBox: {
    minWidth: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    textAlign: 'center',
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
});
