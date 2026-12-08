import React, { useEffect } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { StyleSheet, Text, View } from 'react-native';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { PressableScale } from '@/components/motion/PressableScale';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';

export interface UndoToastProps {
  message: string;
  onUndo: () => void;
  /** Distance above the bottom edge, so it clears a sticky footer. */
  bottomOffset?: number;
  testID?: string;
}

/** Calm snackbar with an Undo action; pair it with `useUndoToast`. M13: slides up 12 px and fades. */
export const UndoToast: React.FC<UndoToastProps> = ({
  message,
  onUndo,
  bottomOffset = 16,
  testID = 'undo-toast',
}) => {
  const reduced = useReducedMotionPref();
  const enter = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    enter.value = withTiming(1, {
      duration: MotionDurations.standard,
      easing: MotionCurves.decelerate,
    });
  }, [enter]);
  const enterStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: reduced ? [] : [{ translateY: (1 - enter.value) * 12 }],
  }));
  return (
    <View style={[styles.wrap, { bottom: bottomOffset }]} pointerEvents="box-none" testID={testID}>
      <Animated.View style={[styles.card, enterStyle]} accessibilityLiveRegion="polite">
        <Text style={styles.text} numberOfLines={2}>
          {message}
        </Text>
        <PressableScale
          onPress={onUndo}
          style={styles.btn}
          accessibilityRole="button"
          accessibilityLabel="Undo"
          testID={`${testID}-undo`}
        >
          <Text style={styles.btnText}>Undo</Text>
        </PressableScale>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 50 },
  card: {
    width: '100%',
    maxWidth: 420,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 16,
    paddingRight: 4,
    borderRadius: 12,
    borderCurve: 'continuous',
    backgroundColor: Colors.textPrimary,
    elevation: 0,
  },
  text: { flex: 1, fontFamily: Fonts.urbanist.medium, fontSize: 14, color: Colors.onPrimary },
  btn: { minWidth: 64, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.trainingBorder },
});
