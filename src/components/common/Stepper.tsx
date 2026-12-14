import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { PressableScale } from '@/components/motion/PressableScale';
import { fireHaptic } from '@/components/motion/haptic';
import { REPEAT_DELAY_MS, repeatIntervalAt, stepValue } from '@/components/motion/logic';
import { useShake } from '@/components/motion/useShake';

export interface StepperProps {
  value: number;
  onChange: (next: number) => void;
  step?: number;
  /** Ladder: replaces `value + step` when given (limit when the result equals `value` or leaves min/max). */
  next?: (v: number) => number;
  /** Ladder: replaces `value - step` when given. */
  prev?: (v: number) => number;
  min?: number;
  max?: number;
  format?: (val: number) => string;
  size?: 'md' | 'lg';
  accessibilityLabel: string;
  testID?: string;
}

/**
 * Stepper (M6): press scale, NumberRoll value, hold-to-repeat (400 ms delay, then 120 ms speeding
 * up to 60 ms), a `light` haptic per step and a 4 px shake + `warning` at a limit.
 */
export const Stepper: React.FC<StepperProps> = ({
  value,
  onChange,
  step = 1,
  next,
  prev,
  min = 0,
  max = Number.POSITIVE_INFINITY,
  format,
  size = 'md',
  accessibilityLabel,
  testID,
}) => {
  const { style: shakeStyle, shake } = useShake();
  const repeatTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentRef = useRef(value);
  // True from the first repeat tick to release: a re-render mid-hold must not rewind the repeat
  const holdingRef = useRef(false);
  if (!holdingRef.current) currentRef.current = value;

  // While a hold repeats the readout swaps instantly; it rolls once on release
  const [repeating, setRepeating] = useState(false);

  const stopRepeat = useCallback(() => {
    if (repeatTimerRef.current) {
      clearTimeout(repeatTimerRef.current);
      repeatTimerRef.current = null;
    }
    holdingRef.current = false;
    setRepeating(false);
  }, []);

  // Never leave the auto-repeat timer running after unmount
  useEffect(() => stopRepeat, [stopRepeat]);

  /** Returns false when the step could not be applied (limit reached). */
  const applyDir = useCallback(
    (dir: 1 | -1) => {
      const current = currentRef.current;
      const ladder = dir === 1 ? next : prev;
      let nextValue: number;
      let ok: boolean;
      if (ladder) {
        nextValue = ladder(current);
        ok = nextValue !== current && nextValue >= min && nextValue <= max;
      } else {
        const result = stepValue(current, dir * step, min, max);
        nextValue = result.value;
        ok = result.changed;
      }
      if (!ok) {
        shake();
        return false;
      }
      fireHaptic('light');
      currentRef.current = nextValue;
      onChange(nextValue);
      return true;
    },
    [max, min, next, onChange, prev, shake, step]
  );

  const startRepeat = useCallback(
    (dir: 1 | -1) => {
      stopRepeat();
      holdingRef.current = true;
      setRepeating(true);
      let tick = 0;
      const run = () => {
        if (!applyDir(dir)) {
          stopRepeat();
          return;
        }
        repeatTimerRef.current = setTimeout(run, repeatIntervalAt(tick));
        tick += 1;
      };
      run();
    },
    [applyDir, stopRepeat]
  );

  const btnDim = size === 'lg' ? 52 : 48;
  const atMin = value <= min;
  const atMax = value >= max;
  const display = format ? format(value) : String(value);

  const button = (dir: 1 | -1, atLimit: boolean) => (
    <PressableScale
      onPress={() => applyDir(dir)}
      onLongPress={() => startRepeat(dir)}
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
    <Animated.View style={[styles.row, shakeStyle]} testID={testID}>
      {button(-1, atMin)}
      <View style={styles.valueBox}>
        <NumberRoll value={display} style={styles.value} animate={!repeating} />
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
