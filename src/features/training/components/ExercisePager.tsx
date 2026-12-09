import React, { useEffect, useMemo, useRef } from 'react';
import { PanResponder, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { MotionCurves } from '@/theme/motion';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';

/** The exercise pager slide (M14) is 320 ms, longer than the screen token. */
export const PAGER_MS = 320;
const SLIDE_PX = 36;
const SWIPE_PX = 60;

export interface ExercisePagerProps {
  /** Index of the exercise shown; a change slides the page in from the matching side. */
  index: number;
  onSwipePrev: () => void;
  onSwipeNext: () => void;
  children: React.ReactNode;
}

/**
 * One exercise at a time: the page slides 36 px in from the direction of travel while it
 * cross-fades over 320 ms (reduced motion: cross-fade only). A horizontal swipe on the page moves
 * to the previous / next exercise; set rows claim their own swipe first, so delete still works.
 */
export const ExercisePager: React.FC<ExercisePagerProps> = ({
  index,
  onSwipePrev,
  onSwipeNext,
  children,
}) => {
  const reduced = useReducedMotionPref();
  const prevIndex = useRef(index);
  const progress = useSharedValue(1);
  const dir = useSharedValue(1);
  const handlers = useRef({ onSwipePrev, onSwipeNext });
  useEffect(() => {
    handlers.current = { onSwipePrev, onSwipeNext };
  });

  useEffect(() => {
    if (prevIndex.current === index) return;
    dir.value = index > prevIndex.current ? 1 : -1;
    prevIndex.current = index;
    progress.value = 0;
    progress.value = withTiming(1, { duration: PAGER_MS, easing: MotionCurves.decelerate });
  }, [index, dir, progress]);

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

  const style = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: reduced ? [] : [{ translateX: (1 - progress.value) * SLIDE_PX * dir.value }],
  }));

  return (
    <Animated.View style={[styles.page, style]} testID="exercise-pager" {...pan.panHandlers}>
      {children}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  page: {
    gap: 10,
  },
});
