import React, { useState } from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { Enter, Exit, MotionDurations } from '@/theme/motion';
import { useReducedMotionPref } from './useReducedMotionPref';

export interface LabelMorphProps {
  label: string;
  style?: StyleProp<TextStyle>;
  testID?: string;
}

/**
 * M16: old label fades out and the new one fades in (180 ms). Instant when reduced.
 *
 * Each label is its own keyed layer with Reanimated `entering` / `exiting`, which run before the
 * first painted frame, so the new label never flashes at full opacity. An invisible in-flow
 * sizer holds the layout at the new label's width (no per-frame width animation).
 */
export const LabelMorph = React.memo(function LabelMorph({
  label,
  style,
  testID,
}: LabelMorphProps) {
  const reduced = useReducedMotionPref();
  const flat = StyleSheet.flatten(style) ?? {};
  const lineHeight = flat.lineHeight ?? Math.round((flat.fontSize ?? 15) * 1.3);

  // The first label appears without a transition; every later one fades in
  const [initial] = useState(label);
  const [changed, setChanged] = useState(false);
  if (!changed && label !== initial) setChanged(true);
  const animated = changed && !reduced;

  const textStyle = [styles.text, style, { lineHeight }];

  return (
    <View style={{ height: lineHeight }} testID={testID}>
      <Text
        style={[textStyle, styles.sizer]}
        numberOfLines={1}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        {label}
      </Text>
      <Animated.Text
        key={label}
        entering={animated ? Enter.fade(MotionDurations.standard) : undefined}
        exiting={animated ? Exit.fade(MotionDurations.standard) : undefined}
        style={[textStyle, styles.abs]}
        numberOfLines={1}
      >
        {label}
      </Animated.Text>
    </View>
  );
});

const styles = StyleSheet.create({
  text: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  abs: { position: 'absolute', left: 0, top: 0 },
  sizer: { opacity: 0 },
});
