import React, { useCallback, useEffect, useRef } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { fireHaptic } from './haptic';
import { useReducedMotionPref } from './useReducedMotionPref';

export interface HoldToConfirmProps {
  label: string;
  onConfirm: () => void;
  color?: string;
  /** Default 650 ms (MotionDurations.hold). */
  holdMs?: number;
  disabled?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const DRAIN_MS = MotionDurations.standard;

/** M10: fills linearly while held; early release drains in 180 ms; `heavy` + onConfirm on completion. */
export const HoldToConfirm = React.memo(function HoldToConfirm({
  label,
  onConfirm,
  color = Colors.training,
  holdMs = MotionDurations.hold,
  disabled,
  accessibilityHint = 'Press and hold to confirm',
  style,
  testID,
}: HoldToConfirmProps) {
  const reduced = useReducedMotionPref();
  const fill = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const done = useRef(false);
  const onConfirmRef = useRef(onConfirm);
  onConfirmRef.current = onConfirm;

  const clear = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);
  useEffect(() => clear, [clear]);

  const confirm = useCallback(() => {
    clear();
    done.current = true;
    fireHaptic('heavy');
    onConfirmRef.current();
  }, [clear]);

  const drain = useCallback(() => {
    fill.value = reduced ? 0 : withTiming(0, { duration: DRAIN_MS, easing: MotionCurves.easeOut });
  }, [fill, reduced]);

  const handleIn = useCallback(() => {
    if (disabled) return;
    done.current = false;
    fill.value = withTiming(1, { duration: holdMs, easing: Easing.linear });
    clear();
    timer.current = setTimeout(confirm, holdMs);
  }, [clear, confirm, disabled, fill, holdMs]);

  const handleOut = useCallback(() => {
    clear();
    drain();
    done.current = false;
  }, [clear, drain]);

  const fillStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: Math.max(0.0001, fill.value) }],
  }));

  return (
    <Pressable
      testID={testID}
      onPressIn={handleIn}
      onPressOut={handleOut}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      accessibilityActions={[{ name: 'activate', label }]}
      onAccessibilityAction={e => {
        if (e.nativeEvent.actionName === 'activate' && !disabled) confirm();
      }}
      style={[styles.root, disabled && styles.disabled, style]}
    >
      <Animated.View
        pointerEvents="none"
        style={[styles.fill, { backgroundColor: color, transformOrigin: 'left center' }, fillStyle]}
      />
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  root: {
    minHeight: 52,
    borderRadius: ControlRadii.control,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceInset,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  disabled: { opacity: 0.4 },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.22 },
  label: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
});
