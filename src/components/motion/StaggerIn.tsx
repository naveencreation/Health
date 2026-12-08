import React, { useEffect } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { useReducedMotionPref } from './useReducedMotionPref';

export interface StaggerInProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Delay between items. Default 40 ms. */
  staggerMs?: number;
  /** Only this many leading items animate; the rest appear instantly. Default 6. */
  maxAnimated?: number;
  testID?: string;
}

const RISE = 8;

const Item = React.memo(function Item({
  index,
  staggerMs,
  children,
}: {
  index: number;
  staggerMs: number;
  children: React.ReactNode;
}) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(
      index * staggerMs,
      withTiming(1, { duration: MotionDurations.emphasized, easing: MotionCurves.decelerate })
    );
  }, [index, staggerMs, p]);
  const style = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: (1 - p.value) * RISE }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
});

/**
 * M19: on first mount the first six children rise 8 px and fade in over 200 ms, 40 ms apart.
 * Items added later (or beyond the cap) render without animation. No motion under reduced motion.
 */
export const StaggerIn = React.memo(function StaggerIn({
  children,
  style,
  staggerMs = 40,
  maxAnimated = 6,
  testID,
}: StaggerInProps) {
  const reduced = useReducedMotionPref();
  // Frozen at first mount so list updates never replay the entrance
  const initialCount = React.useRef(React.Children.toArray(children).length).current;
  const items = React.Children.toArray(children);

  return (
    <View style={style} testID={testID}>
      {items.map((child, i) =>
        !reduced && i < maxAnimated && i < initialCount ? (
          <Item key={(child as React.ReactElement).key ?? i} index={i} staggerMs={staggerMs}>
            {child}
          </Item>
        ) : (
          child
        )
      )}
    </View>
  );
});
