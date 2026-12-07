import React, { useCallback, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { haptics } from '@/utils/haptics';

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
  const repeatTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const currentRef = useRef(value);
  currentRef.current = value;

  const stopRepeat = useCallback(() => {
    if (repeatTimerRef.current) {
      clearInterval(repeatTimerRef.current);
      repeatTimerRef.current = null;
    }
  }, []);

  // Never leave the auto-repeat interval running after unmount
  useEffect(() => stopRepeat, [stopRepeat]);

  const applyDelta = useCallback(
    (delta: number) => {
      const next = Math.min(
        max,
        Math.max(min, Math.round((currentRef.current + delta) * 100) / 100)
      );
      if (next === currentRef.current) return;
      haptics.selection().catch(() => {});
      onChange(next);
    },
    [max, min, onChange]
  );

  const startRepeat = useCallback(
    (delta: number) => {
      stopRepeat();
      repeatTimerRef.current = setInterval(() => {
        applyDelta(delta);
      }, 140);
    },
    [applyDelta, stopRepeat]
  );

  const btnDim = size === 'lg' ? 52 : 48;
  const display = format ? format(value) : String(value);

  return (
    <View style={styles.row} testID={testID}>
      <Pressable
        onPress={() => applyDelta(-step)}
        onLongPress={() => startRepeat(-step)}
        onPressOut={stopRepeat}
        disabled={value <= min}
        accessibilityRole="button"
        accessibilityLabel={`Decrease ${accessibilityLabel}`}
        style={({ pressed }) => [
          styles.btn,
          { width: btnDim, height: btnDim },
          value <= min && styles.disabled,
          pressed && styles.pressed,
        ]}
      >
        <Ionicons name="remove" size={20} color={Colors.textPrimary} />
      </Pressable>

      <Text style={[styles.value, styles.tabular]}>{display}</Text>

      <Pressable
        onPress={() => applyDelta(step)}
        onLongPress={() => startRepeat(step)}
        onPressOut={stopRepeat}
        disabled={value >= max}
        accessibilityRole="button"
        accessibilityLabel={`Increase ${accessibilityLabel}`}
        style={({ pressed }) => [
          styles.btn,
          { width: btnDim, height: btnDim },
          value >= max && styles.disabled,
          pressed && styles.pressed,
        ]}
      >
        <Ionicons name="add" size={20} color={Colors.textPrimary} />
      </Pressable>
    </View>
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
  pressed: {
    transform: [{ scale: 0.95 }],
  },
  value: {
    minWidth: 56,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
