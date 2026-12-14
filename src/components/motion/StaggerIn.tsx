import React, { useEffect, useState } from 'react';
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
  /** Delay between items. Default 40 ms (MotionDurations.stagger). */
  staggerMs?: number;
  /** Only this many leading items animate; the rest appear instantly. Default 6. */
  maxAnimated?: number;
  /**
   * Plays the entrance once per key for the life of the app: a remount with the same key
   * (sub-screen reopen) shows the items straight away.
   */
  playKey?: string;
  testID?: string;
}

const RISE = 8;

/** Keys that have already played their entrance. */
const played = new Set<string>();

const Item = React.memo(function Item({
  index,
  animate,
  staggerMs,
  children,
}: {
  index: number;
  animate: boolean;
  staggerMs: number;
  children: React.ReactNode;
}) {
  const p = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    if (!animate) return;
    p.value = withDelay(
      index * staggerMs,
      withTiming(1, { duration: MotionDurations.emphasized, easing: MotionCurves.decelerate })
    );
    // The entrance belongs to the item's first mount only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const style = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: (1 - p.value) * RISE }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
});

/**
 * M19: on first mount the first six children rise 8 px and fade in over 200 ms, 40 ms apart.
 * Items added later (or beyond the cap) render without animation. Every child is wrapped in the
 * same element type, so a list that grows, shrinks or reorders never remounts a row.
 * No motion under reduced motion.
 */
export const StaggerIn = React.memo(function StaggerIn({
  children,
  style,
  staggerMs = MotionDurations.stagger,
  maxAnimated = 6,
  playKey,
  testID,
}: StaggerInProps) {
  const reduced = useReducedMotionPref();
  const items = React.Children.toArray(children);

  // The keys that animate are decided once, at first mount, so list updates never replay them
  const [animatedKeys] = useState<Map<React.Key, number>>(() => {
    const map = new Map<React.Key, number>();
    if (reduced || (playKey && played.has(playKey))) return map;
    items.slice(0, maxAnimated).forEach((child, i) => {
      map.set((child as React.ReactElement).key ?? i, i);
    });
    return map;
  });

  useEffect(() => {
    if (playKey) played.add(playKey);
  }, [playKey]);

  return (
    <View style={style} testID={testID}>
      {items.map((child, i) => {
        const key = (child as React.ReactElement).key ?? i;
        const index = animatedKeys.get(key);
        return (
          <Item key={key} index={index ?? 0} animate={index !== undefined} staggerMs={staggerMs}>
            {child}
          </Item>
        );
      })}
    </View>
  );
});
