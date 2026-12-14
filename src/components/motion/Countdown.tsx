import React, { useEffect, useRef, useState } from 'react';
import { StyleProp, StyleSheet, Text, TextStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { Enter, Exit, MotionDurations } from '@/theme/motion';
import { fireHaptic } from './haptic';
import { useReducedMotionPref } from './useReducedMotionPref';

export interface CountdownProps {
  /** Start number. Default 5 (5-4-3-2-1-Go). */
  from?: number;
  /** Set true to run; resets when it goes false. */
  active: boolean;
  goLabel?: string;
  /** Called once "Go" has been shown. */
  onDone?: () => void;
  style?: StyleProp<TextStyle>;
  testID?: string;
}

const TICK_MS = 1000;

/**
 * M20: each number scales 1.2 to 1 and fades in over 300 ms; `light` per number, `medium` on Go.
 * Every number is a keyed view with an `entering` animation (applied before first paint, so a new
 * number never flashes at rest size), and "Go" fades out when the countdown ends.
 */
export const Countdown = React.memo(function Countdown({
  from = 5,
  active,
  goLabel = 'Go',
  onDone,
  style,
  testID,
}: CountdownProps) {
  const reduced = useReducedMotionPref();
  const [n, setN] = useState(from);
  const runKey = `${active ? 1 : 0}:${from}`;
  const [seenKey, setSeenKey] = useState(runKey);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  // Restart from the top the moment `active` or `from` changes, so no frame shows a stale number
  if (runKey !== seenKey) {
    setSeenKey(runKey);
    setN(from);
  }

  useEffect(() => {
    if (!active) return;
    // Deadline based, so a late timer does not push every later number back
    const startedAt = Date.now();
    let step = 0;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      step += 1;
      const value = from - step;
      setN(value);
      if (value < 0) return;
      timer = setTimeout(tick, Math.max(0, startedAt + (step + 1) * TICK_MS - Date.now()));
    };
    timer = setTimeout(tick, TICK_MS);
    return () => clearTimeout(timer);
  }, [active, from]);

  useEffect(() => {
    if (!active) return;
    if (n >= 1) fireHaptic('light');
    else if (n === 0) fireHaptic('medium');
    else onDoneRef.current?.();
  }, [n, active]);

  if (!active || n < 0) return null;
  const isGo = n === 0;
  return (
    <Animated.View
      key={n}
      entering={reduced ? undefined : Enter.pop(MotionDurations.countdownPop)}
      exiting={reduced || !isGo ? undefined : Exit.fade(MotionDurations.standard)}
      testID={testID}
      accessibilityLiveRegion="polite"
    >
      <Text style={[styles.text, style]}>{isGo ? goLabel : String(n)}</Text>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  text: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 96,
    color: Colors.training,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
});
