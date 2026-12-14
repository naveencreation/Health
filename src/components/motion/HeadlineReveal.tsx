import React, { useEffect } from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { useReducedMotionPref } from './useReducedMotionPref';

export interface HeadlineRevealProps {
  lines: string[];
  textStyle?: StyleProp<TextStyle>;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const LINE_MS = MotionDurations.reveal;
const STAGGER_MS = MotionDurations.staggerLine;
const RISE = 8;

const Line = React.memo(function Line({
  text,
  index,
  reduced,
  textStyle,
}: {
  text: string;
  index: number;
  reduced: boolean;
  textStyle?: StyleProp<TextStyle>;
}) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(
      index * STAGGER_MS,
      withTiming(1, { duration: LINE_MS, easing: MotionCurves.decelerate })
    );
  }, [index, p]);
  const style = useAnimatedStyle(() => ({
    opacity: p.value,
    // Fade only under reduced motion
    transform: reduced ? [] : [{ translateY: (1 - p.value) * RISE }],
  }));
  return (
    <Animated.View style={style}>
      <Text accessibilityRole="header" style={[styles.line, textStyle]}>
        {text}
      </Text>
    </Animated.View>
  );
});

/** M18: each line fades up 8 px over 240 ms, 60 ms apart. */
export const HeadlineReveal = React.memo(function HeadlineReveal({
  lines,
  textStyle,
  style,
  testID,
}: HeadlineRevealProps) {
  const reduced = useReducedMotionPref();
  return (
    <View style={style} testID={testID}>
      {lines.map((line, i) => (
        <Line key={`${i}-${line}`} text={line} index={i} reduced={reduced} textStyle={textStyle} />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  line: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 28,
    lineHeight: 34,
    color: Colors.textPrimary,
  },
});
