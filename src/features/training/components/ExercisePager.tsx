import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import Animated, { withTiming } from 'react-native-reanimated';
import { MotionCurves } from '@/theme/motion';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';

/** The exercise pager slide (M14) is 320 ms, longer than the screen token. */
export const PAGER_MS = 320;
const SLIDE_PX = 36;
const SWIPE_PX = 60;

export interface ExercisePagerProps {
  /** Index of the exercise shown; a change slides the page in from the matching side. */
  index: number;
  /** Identity of the page. A new key remounts the page with the entrance (defaults to `index`). */
  pageKey?: string | number;
  onSwipePrev: () => void;
  onSwipeNext: () => void;
  children: React.ReactNode;
}

/**
 * One exercise at a time: the new page slides 36 px in from the direction of travel while it
 * fades in over 320 ms (reduced motion: fade only). The entrance is a Reanimated layout
 * animation on the keyed page, so its very first painted frame is already the start state (no
 * flash of the final position). A horizontal swipe on the page moves to the previous / next
 * exercise; set rows claim their own swipe first, so delete still works.
 */
export const ExercisePager: React.FC<ExercisePagerProps> = ({
  index,
  pageKey,
  onSwipePrev,
  onSwipeNext,
  children,
}) => {
  const reduced = useReducedMotionPref();
  const key = pageKey ?? index;
  // Direction of travel, derived during render from the previous index (state pair, no effect)
  const [travel, setTravel] = useState({ index, dir: 1, moved: false });
  let dir = travel.dir;
  if (travel.index !== index) {
    dir = index > travel.index ? 1 : -1;
    setTravel({ index, dir, moved: true });
  }
  const handlers = useRef({ onSwipePrev, onSwipeNext });
  useEffect(() => {
    handlers.current = { onSwipePrev, onSwipeNext };
  });

  const entering = useMemo(() => {
    const easing = MotionCurves.decelerate;
    const shift = reduced ? 0 : SLIDE_PX * dir;
    return () => {
      'worklet';
      return {
        initialValues: { opacity: 0, transform: [{ translateX: shift }] },
        animations: {
          opacity: withTiming(1, { duration: PAGER_MS, easing }),
          transform: [{ translateX: withTiming(0, { duration: PAGER_MS, easing }) }],
        },
      };
    };
    // `dir` and `key` change together with the page; the entrance is rebuilt per page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, dir, reduced]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) =>
          Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderRelease: (_e, g) => {
          if (g.dx <= -SWIPE_PX) handlers.current.onSwipeNext();
          else if (g.dx >= SWIPE_PX) handlers.current.onSwipePrev();
        },
      }),
    []
  );

  return (
    <View style={styles.page} testID="exercise-pager" {...pan.panHandlers}>
      <Animated.View key={key} entering={travel.moved ? entering : undefined} style={styles.page}>
        {children}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  page: {
    gap: 10,
  },
});
