import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { useReducedMotionPref } from './useReducedMotionPref';

export interface SegmentThumbProps {
  /** Active segment, 0-based. */
  index: number;
  /** Number of equal-width segments. */
  count: number;
  /** The thumb's look: background, border, radius. */
  style?: StyleProp<ViewStyle>;
  /** Track padding on each side (default 3). */
  inset?: number;
  /** Space between segments (default 0). */
  gap?: number;
  testID?: string;
}

/**
 * A1: sliding indicator for a row of equal-width segments. Render it first inside a
 * `position: 'relative'` track, before the segments. Slides over 180 ms; the first layout is
 * placed without animation and reduced motion jumps.
 */
export const SegmentThumb: React.FC<SegmentThumbProps> = ({
  index,
  count,
  style,
  inset = 3,
  gap = 0,
  testID,
}) => {
  const reduced = useReducedMotionPref();
  const [width, setWidth] = useState(0);
  const x = useSharedValue(0);
  const placed = useRef(false);
  const lastIndex = useRef(index);

  const segmentFor = useCallback(
    (w: number) => (w > 0 && count > 0 ? (w - 2 * inset - gap * (count - 1)) / count : 0),
    [count, inset, gap]
  );

  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const w = e.nativeEvent.layout.width;
      // Write the position before the thumb mounts (or resizes), so its first painted frame is
      // already on the active segment: no frame on segment 0, no slide from the edge
      const seg = segmentFor(w);
      if (seg > 0) {
        x.set(inset + index * (seg + gap));
        placed.current = true;
      }
      setWidth(w);
    },
    [segmentFor, inset, index, gap, x]
  );

  const segment = segmentFor(width);
  const target = inset + index * (segment + gap);

  useEffect(() => {
    if (segment <= 0 || !placed.current) return;
    const moved = lastIndex.current !== index;
    lastIndex.current = index;
    if (!moved || reduced) {
      x.set(target);
      return;
    }
    x.set(
      withTiming(target, {
        duration: MotionDurations.standard,
        easing: MotionCurves.easeInOut,
      })
    );
  }, [target, segment, index, reduced, x]);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <Animated.View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      onLayout={onLayout}
      testID={testID}
    >
      {segment > 0 ? (
        <Animated.View
          style={[
            styles.thumb,
            { top: inset, bottom: inset, width: segment },
            style,
            animatedStyle,
          ]}
        />
      ) : null}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  thumb: { position: 'absolute', left: 0, elevation: 0 },
});
