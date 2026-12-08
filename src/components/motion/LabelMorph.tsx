import React, { useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleProp, StyleSheet, Text, TextStyle, View } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { useReducedMotionPref } from './useReducedMotionPref';

export interface LabelMorphProps {
  label: string;
  style?: StyleProp<TextStyle>;
  testID?: string;
}

/** M16: old label fades out, new fades in, and the width animates (180 ms). Instant when reduced. */
export const LabelMorph = React.memo(function LabelMorph({
  label,
  style,
  testID,
}: LabelMorphProps) {
  const reduced = useReducedMotionPref();
  const flat = StyleSheet.flatten(style) ?? {};
  const lineHeight = flat.lineHeight ?? Math.round((flat.fontSize ?? 15) * 1.3);

  const [previous, setPrevious] = useState<string | null>(null);
  const shown = useRef(label);
  const width = useSharedValue(-1);
  const mix = useSharedValue(1);

  useEffect(() => {
    if (shown.current === label) return;
    const old = shown.current;
    shown.current = label;
    if (reduced) return;
    setPrevious(old);
    mix.value = 0;
    mix.value = withTiming(1, {
      duration: MotionDurations.standard,
      easing: MotionCurves.easeInOut,
    });
    const t = setTimeout(() => setPrevious(null), MotionDurations.standard + 20);
    return () => clearTimeout(t);
  }, [label, reduced, mix]);

  const onMeasure = (e: LayoutChangeEvent) => {
    const w = Math.ceil(e.nativeEvent.layout.width);
    width.value =
      width.value < 0 || reduced
        ? w
        : withTiming(w, { duration: MotionDurations.standard, easing: MotionCurves.easeInOut });
  };

  const containerStyle = useAnimatedStyle(() => (width.value >= 0 ? { width: width.value } : {}));
  const inStyle = useAnimatedStyle(() => ({ opacity: mix.value }));
  const outStyle = useAnimatedStyle(() => ({ opacity: 1 - mix.value }));
  const textStyle = [styles.text, style, { lineHeight }];

  return (
    <Animated.View style={[{ height: lineHeight }, containerStyle]} testID={testID}>
      {/* Hidden measurer: reports the natural width of the current label */}
      <View
        style={styles.measure}
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
      >
        <Text style={textStyle} onLayout={onMeasure} numberOfLines={1}>
          {label}
        </Text>
      </View>
      {previous !== null ? (
        <Animated.Text style={[textStyle, styles.abs, outStyle]} numberOfLines={1}>
          {previous}
        </Animated.Text>
      ) : null}
      <Animated.Text
        style={[textStyle, styles.abs, previous !== null ? inStyle : null]}
        numberOfLines={1}
      >
        {label}
      </Animated.Text>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  text: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  abs: { position: 'absolute', left: 0, top: 0 },
  measure: { position: 'absolute', opacity: 0, flexDirection: 'row', left: 0, top: 0 },
});
