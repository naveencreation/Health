import React, { useCallback, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, {
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts, Typography } from '@/theme/typography';
import { MotionCurves } from '@/theme/motion';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { PressableScale } from '@/components/motion/PressableScale';
import { fireHaptic } from '@/components/motion/haptic';
import { REPEAT_DELAY_MS, repeatIntervalAt } from '@/components/motion/logic';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';

export interface SetStepperProps {
  /** Text shown between the buttons. */
  display: string;
  /** Apply one step. Return false when the value is at its limit (shake + warning, repeat stops). */
  onStep: (dir: 1 | -1) => boolean;
  /** Tap on the number: opens the type-it / ruler keypad. */
  onPressValue: () => void;
  valueColor?: string;
  /** "weight" or "reps", used in the labels. */
  label: string;
  /** Row tinted for a done set: the −/+ wells turn white. */
  done?: boolean;
  /** Small tag drawn over the value corner, e.g. "@8". */
  tag?: string;
  tagTestID?: string;
  valueTestID: string;
  large?: boolean;
}

const SHAKE_PX = 4;
const SHAKE_MS = 35;

function playShake(shake: SharedValue<number>) {
  const leg = (to: number) => withTiming(to, { duration: SHAKE_MS, easing: MotionCurves.easeOut });
  shake.value = withSequence(leg(SHAKE_PX), leg(-SHAKE_PX), leg(SHAKE_PX / 2), leg(0));
}

/**
 * Compact [−] value [+] for a set row (M6): hold-to-repeat after 400 ms, a light haptic per step,
 * a 4 px shake and warning haptic at a limit. Tapping the number opens the keypad.
 */
export const SetStepper = React.memo(function SetStepper({
  display,
  onStep,
  onPressValue,
  valueColor = Colors.textPrimary,
  label,
  done = false,
  tag,
  tagTestID,
  valueTestID,
  large = false,
}: SetStepperProps) {
  const reduced = useReducedMotionPref();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shake = useSharedValue(0);
  const onStepRef = useRef(onStep);
  useEffect(() => {
    onStepRef.current = onStep;
  });

  const stop = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);
  useEffect(() => stop, [stop]);

  const step = useCallback(
    (dir: 1 | -1): boolean => {
      const ok = onStepRef.current(dir);
      if (ok) {
        fireHaptic('light');
      } else {
        fireHaptic('warning');
        if (!reduced) playShake(shake);
      }
      return ok;
    },
    [reduced, shake]
  );

  const startRepeat = useCallback(
    (dir: 1 | -1) => {
      stop();
      let tick = 0;
      const run = () => {
        if (!step(dir)) {
          stop();
          return;
        }
        timer.current = setTimeout(run, repeatIntervalAt(tick));
        tick += 1;
      };
      run();
    },
    [step, stop]
  );

  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const btnBg = done ? Colors.card : Colors.surfaceInset;

  const btn = (dir: 1 | -1) => (
    <PressableScale
      onPress={() => step(dir)}
      onLongPress={() => startRepeat(dir)}
      delayLongPress={REPEAT_DELAY_MS}
      onPressOut={stop}
      style={[styles.btn, { backgroundColor: btnBg }]}
      accessibilityRole="button"
      accessibilityLabel={`${dir === 1 ? 'Increase' : 'Decrease'} ${label}`}
      testID={`${valueTestID}-${dir === 1 ? 'plus' : 'minus'}`}
    >
      <Ionicons name={dir === 1 ? 'add' : 'remove'} size={16} color={Colors.textSecondary} />
    </PressableScale>
  );

  return (
    <Animated.View style={[styles.wrap, shakeStyle]}>
      {btn(-1)}
      <Pressable
        onPress={onPressValue}
        style={[styles.value, large && styles.valueLarge]}
        accessibilityRole="button"
        accessibilityLabel={`Edit ${label}, ${display}`}
        testID={valueTestID}
      >
        <NumberRoll value={display} style={[styles.valueText, { color: valueColor }]} />
        {tag ? (
          <Text style={styles.tag} testID={tagTestID}>
            {tag}
          </Text>
        ) : null}
      </Pressable>
      {btn(1)}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minWidth: 0,
  },
  btn: {
    width: 34,
    height: 44,
    borderRadius: 8,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    flexShrink: 1,
    minWidth: 34,
    height: 44,
    paddingHorizontal: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  valueLarge: {
    height: 52,
  },
  valueText: {
    ...Typography.telemetryMacro,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  tag: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 10,
    color: Colors.trainingDark,
  },
});
