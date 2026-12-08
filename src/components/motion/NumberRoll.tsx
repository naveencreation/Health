import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, View } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { DigitDiff, diffDigits } from './logic';
import { useReducedMotionPref } from './useReducedMotionPref';

export interface NumberRollProps {
  value: number | string;
  /** Formats a numeric `value` (ignored when `value` is a string). */
  format?: (n: number) => string;
  style?: StyleProp<TextStyle>;
  /** Reserve width for at least this many characters so the layout never jumps. */
  minChars?: number;
  testID?: string;
}

const DEFAULT_FONT_SIZE = 15;

interface SlotProps {
  diff: DigitDiff;
  height: number;
  textStyle: StyleProp<TextStyle>;
  duration: number;
}

const DigitSlot = React.memo(function DigitSlot({ diff, height, textStyle, duration }: SlotProps) {
  const progress = useSharedValue(1);
  const rolls = diff.changed && diff.prev !== null && /\d/.test(diff.char + diff.prev);

  useEffect(() => {
    if (!rolls) return;
    progress.value = 0;
    progress.value = withTiming(1, { duration, easing: MotionCurves.decelerate });
  }, [rolls, diff.char, diff.prev, duration, progress]);

  const up = diff.direction === 1;
  const columnStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: up ? -height * progress.value : -height * (1 - progress.value) }],
  }));
  const cell = [textStyle, { height, lineHeight: height }];

  if (!rolls) {
    return (
      <Text style={cell} allowFontScaling={false}>
        {diff.char}
      </Text>
    );
  }
  const first = up ? diff.prev : diff.char;
  const second = up ? diff.char : diff.prev;
  return (
    <View style={{ height, overflow: 'hidden' }}>
      <Animated.View style={columnStyle}>
        <Text style={cell} allowFontScaling={false}>
          {first}
        </Text>
        <Text style={cell} allowFontScaling={false}>
          {second}
        </Text>
      </Animated.View>
    </View>
  );
});

/**
 * M2: each changed digit rolls up (increase) or down (decrease) over 360 ms. Tabular numerals keep
 * the width stable. Idle state is a single Text; the per-digit columns only exist while rolling.
 */
export const NumberRoll = React.memo(function NumberRoll({
  value,
  format,
  style,
  minChars,
  testID,
}: NumberRollProps) {
  const reduced = useReducedMotionPref();
  const text = typeof value === 'number' ? (format ? format(value) : String(value)) : value;
  const flat = StyleSheet.flatten(style) ?? {};
  const fontSize = flat.fontSize ?? DEFAULT_FONT_SIZE;
  const height = flat.lineHeight ?? Math.round(fontSize * 1.3);

  const prevRef = useRef(text);
  const [diffs, setDiffs] = useState<DigitDiff[] | null>(null);

  useEffect(() => {
    if (prevRef.current === text) return;
    const previous = prevRef.current;
    prevRef.current = text;
    if (reduced) return;
    setDiffs(diffMemo(previous, text));
    const t = setTimeout(() => setDiffs(null), MotionDurations.roll + 40);
    return () => clearTimeout(t);
  }, [text, reduced]);

  const textStyle = useMemo<StyleProp<TextStyle>>(
    () => [styles.text, { fontSize }, style, styles.tabular],
    [fontSize, style]
  );
  const minWidth = minChars ? minChars * fontSize * 0.6 : undefined;

  if (!diffs || reduced) {
    return (
      <Text
        testID={testID}
        style={[textStyle, minWidth ? { minWidth } : null]}
        accessibilityLabel={text}
      >
        {text}
      </Text>
    );
  }
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={text}
      style={[styles.row, minWidth ? { minWidth } : null]}
    >
      <View style={styles.row} importantForAccessibility="no-hide-descendants">
        {diffs.map((d, i) => (
          <DigitSlot
            key={`${diffs.length - i}`}
            diff={d}
            height={height}
            textStyle={textStyle}
            duration={MotionDurations.roll}
          />
        ))}
      </View>
    </View>
  );
});

function diffMemo(prev: string, next: string): DigitDiff[] {
  return diffDigits(prev, next);
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  text: {
    fontFamily: Fonts.urbanist.bold,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  tabular: { fontVariant: ['tabular-nums'] },
});
