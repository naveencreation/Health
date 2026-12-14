import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleProp, StyleSheet, Text, TextInput, TextStyle } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { countUpValue } from './logic';
import { useReducedMotionPref } from './useReducedMotionPref';

export interface CountUpProps {
  to: number;
  /** Default 700 ms (MotionDurations.count). */
  duration?: number;
  format?: (n: number) => string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  adjustsFontSizeToFit?: boolean;
  allowFontScaling?: boolean;
  maxFontSizeMultiplier?: number;
  /**
   * Counts up once per key for the life of the app: a remount with the same key (tab switch,
   * sub-screen reopen) shows the final value straight away.
   */
  playKey?: string;
  testID?: string;
}

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

/** Keys that have already counted up. */
const played = new Set<string>();

/** Jest has no UI thread: render plain Text so queries see the value. */
const IS_TEST = typeof process !== 'undefined' && process.env?.JEST_WORKER_ID !== undefined;

const PROBE = 8888;

/**
 * Splits a formatter into a prefix and suffix around the number so the UI thread can rebuild the
 * text without calling JS. Returns null when the formatter does anything else (grouping, units
 * inside the number), which sends the component down the JS-driven path.
 */
export function splitFormat(
  format?: (n: number) => string
): { prefix: string; suffix: string } | null {
  if (!format) return { prefix: '', suffix: '' };
  const probe = format(PROBE);
  const at = probe.indexOf(String(PROBE));
  if (at < 0) return null;
  const prefix = probe.slice(0, at);
  const suffix = probe.slice(at + String(PROBE).length);
  // Reject formatters whose output depends on the value beyond a fixed prefix/suffix
  if (format(1) !== `${prefix}1${suffix}`) return null;
  return { prefix, suffix };
}

const baseStyle = {
  fontFamily: Fonts.urbanist.bold,
  color: Colors.textPrimary,
  fontVariant: ['tabular-nums'] as TextStyle['fontVariant'],
};

/** Native path: a shared value drives an animated TextInput, so no React render per frame. */
const CountUpNative = React.memo(function CountUpNative({
  to,
  duration = MotionDurations.count,
  prefix,
  suffix,
  style,
  allowFontScaling,
  maxFontSizeMultiplier,
  playKey,
  accessibilityLabel,
  testID,
}: CountUpProps & { prefix: string; suffix: string; accessibilityLabel: string }) {
  const reduced = useReducedMotionPref();
  const [startFrom] = useState(() => (reduced || (playKey && played.has(playKey)) ? to : 0));
  const value = useSharedValue(startFrom);
  const decimal = to % 1 !== 0;
  const firstRun = useRef(true);

  useEffect(() => {
    if (playKey) played.add(playKey);
  }, [playKey]);

  useEffect(() => {
    if (reduced) {
      value.value = to;
      firstRun.current = false;
      return;
    }
    // First run counts up over `duration`; later changes retarget from wherever the number is
    const ms = firstRun.current && value.value !== to ? duration : MotionDurations.roll;
    firstRun.current = false;
    value.value = withTiming(to, { duration: ms, easing: MotionCurves.decelerate });
  }, [to, duration, reduced, value]);

  const animatedProps = useAnimatedProps(() => {
    const v = decimal ? Math.round(value.value * 10) / 10 : Math.round(value.value);
    return { text: `${prefix}${v}${suffix}` } as object;
  });

  const startText = `${prefix}${decimal ? Math.round(startFrom * 10) / 10 : Math.round(startFrom)}${suffix}`;

  return (
    <AnimatedTextInput
      testID={testID}
      editable={false}
      pointerEvents="none"
      defaultValue={startText}
      accessibilityRole="text"
      accessibilityLabel={accessibilityLabel}
      allowFontScaling={allowFontScaling}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[baseStyle, styles.input, style]}
      animatedProps={animatedProps}
    />
  );
});

/** JS path: used for formatters the UI thread cannot rebuild, fit-to-width text and Jest. */
const CountUpJs = React.memo(function CountUpJs({
  to,
  duration = MotionDurations.count,
  format,
  style,
  numberOfLines,
  adjustsFontSizeToFit,
  allowFontScaling,
  maxFontSizeMultiplier,
  playKey,
  testID,
}: CountUpProps) {
  const reduced = useReducedMotionPref();
  const [startFrom] = useState(() => (reduced || (playKey && played.has(playKey)) ? to : 0));
  const currentRef = useRef(startFrom);
  const [current, setCurrent] = useState(startFrom);

  useEffect(() => {
    if (playKey) played.add(playKey);
  }, [playKey]);

  useEffect(() => {
    if (reduced) {
      currentRef.current = to;
      setCurrent(to);
      return;
    }
    // Retarget from the number currently shown, never from 0
    const from = currentRef.current;
    if (from === to) return;
    const start = Date.now();
    let raf = 0;
    const tick = () => {
      const elapsed = Date.now() - start;
      const next = countUpValue(elapsed, duration, to, from);
      currentRef.current = elapsed >= duration ? to : next;
      setCurrent(currentRef.current);
      if (elapsed < duration) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, duration, reduced]);

  const decimal = to % 1 !== 0;
  const shown = decimal ? Math.round(current * 10) / 10 : Math.round(current);
  return (
    <Text
      testID={testID}
      numberOfLines={numberOfLines}
      adjustsFontSizeToFit={adjustsFontSizeToFit}
      allowFontScaling={allowFontScaling}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[baseStyle, style]}
    >
      {format ? format(shown) : String(shown)}
    </Text>
  );
});

/**
 * M3: 0 to value on first appearance only; later changes of `to` retarget from the number shown.
 * On device the count runs on the UI thread; see `playKey` to skip the replay on remount.
 */
export const CountUp = React.memo(function CountUp(props: CountUpProps) {
  const { format, adjustsFontSizeToFit, to } = props;
  const split = useMemo(() => (IS_TEST ? null : splitFormat(format)), [format]);
  if (!split || adjustsFontSizeToFit) return <CountUpJs {...props} />;
  const formatted = format ? format(to) : String(to);
  return (
    <CountUpNative
      {...props}
      prefix={split.prefix}
      suffix={split.suffix}
      accessibilityLabel={formatted}
    />
  );
});

const styles = StyleSheet.create({
  input: { padding: 0, margin: 0, backgroundColor: 'transparent' },
});
