import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  PanResponder,
  StyleProp,
  StyleSheet,
  Text,
  ViewStyle,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { fireHaptic } from './haptic';
import { isSwipeLocked, shouldClaimSwipe, swipeOutcome } from './logic';
import { useReducedMotionPref } from './useReducedMotionPref';

export interface SwipeRowProps {
  children: React.ReactNode;
  /**
   * Called after the slide-out and collapse have finished (or immediately if the row unmounts
   * mid-animation, so the delete is never dropped). Return `false` to say nothing was removed;
   * the row then restores itself. A row that is still mounted shortly after commit is restored too.
   */
  onCommit: () => boolean | void;
  actionLabel?: string;
  actionIcon?: React.ComponentProps<typeof Ionicons>['name'];
  actionColor?: string;
  enabled?: boolean;
  /** Setting this groups the row as one accessible element that exposes the action. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const SLIDE_MS = MotionDurations.emphasized;
const COLLAPSE_MS = MotionDurations.standard;
/** How long after onCommit a still-mounted row is assumed not to have been removed. */
const RESTORE_CHECK_MS = 50;

/**
 * M11: follows the finger (left swipe), reveals the action, locks to commit past 40%, then slides
 * out (200 ms) and collapses (180 ms). Built on PanResponder; only horizontal moves are claimed.
 */
export const SwipeRow = React.memo(function SwipeRow({
  children,
  onCommit,
  actionLabel = 'Delete',
  actionIcon = 'trash-outline',
  actionColor = Colors.error,
  enabled = true,
  accessibilityLabel,
  style,
  testID,
}: SwipeRowProps) {
  const reduced = useReducedMotionPref();
  const translateX = useSharedValue(0);
  const height = useSharedValue(-1);
  const fade = useSharedValue(1);
  const [width, setWidth] = useState(320);
  const widthRef = useRef(320);
  const measuredHeight = useRef(0);
  const lockedRef = useRef(false);
  const committing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restoreTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fired = useRef(false);
  const mounted = useRef(true);
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;

  /** Slide, collapse and fade back to the resting state after a commit that removed nothing. */
  const restore = useCallback(() => {
    if (!mounted.current) return;
    committing.current = false;
    fired.current = false;
    const back = { duration: MotionDurations.standard, easing: MotionCurves.easeOut };
    fade.value = withTiming(1, back);
    translateX.value = withTiming(0, back);
    if (height.value >= 0) {
      // Grow back to the measured height, then hand sizing back to layout
      height.value = withTiming(
        measuredHeight.current,
        { duration: MotionDurations.standard, easing: MotionCurves.easeInOut },
        finished => {
          if (finished) height.value = -1;
        }
      );
    }
  }, [fade, height, translateX]);

  const fire = useCallback(() => {
    if (fired.current) return;
    fired.current = true;
    timer.current = null;
    const result = onCommitRef.current();
    if (result === false) {
      restore();
      return;
    }
    // A removed row unmounts with the parent's state update; anything still here was not removed
    if (mounted.current) restoreTimer.current = setTimeout(restore, RESTORE_CHECK_MS);
  }, [restore]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (restoreTimer.current) clearTimeout(restoreTimer.current);
      if (timer.current) {
        // Unmounted mid-animation: the user already chose to delete, so commit now
        clearTimeout(timer.current);
        timer.current = null;
        fire();
      }
    };
  }, [fire]);

  const commit = useCallback(() => {
    if (committing.current) return;
    committing.current = true;
    fireHaptic('heavy');
    if (reducedRef.current) {
      fade.value = withTiming(0, { duration: MotionDurations.standard });
      timer.current = setTimeout(fire, MotionDurations.standard);
      return;
    }
    height.value = measuredHeight.current;
    translateX.value = withTiming(-widthRef.current, {
      duration: SLIDE_MS,
      easing: MotionCurves.easeIn,
    });
    height.value = withDelay(
      SLIDE_MS,
      withTiming(0, { duration: COLLAPSE_MS, easing: MotionCurves.easeInOut })
    );
    timer.current = setTimeout(fire, SLIDE_MS + COLLAPSE_MS);
  }, [fade, fire, height, translateX]);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => enabled && shouldClaimSwipe(g.dx, g.dy),
        onPanResponderGrant: () => {
          lockedRef.current = false;
        },
        onPanResponderMove: (_e, g) => {
          const dx = Math.min(0, Math.max(-widthRef.current, g.dx));
          translateX.value = dx;
          const locked = isSwipeLocked(dx, widthRef.current);
          if (locked !== lockedRef.current) {
            lockedRef.current = locked;
            fireHaptic('selection');
          }
        },
        onPanResponderRelease: (_e, g) => {
          if (swipeOutcome(g.dx, widthRef.current) === 'commit') commit();
          else
            translateX.value = withTiming(0, {
              duration: MotionDurations.standard,
              easing: MotionCurves.easeOut,
            });
        },
        onPanResponderTerminate: () => {
          translateX.value = withTiming(0, {
            duration: MotionDurations.standard,
            easing: MotionCurves.easeOut,
          });
        },
        onPanResponderTerminationRequest: () => false,
      }),
    [enabled, commit, translateX]
  );

  const onLayout = (e: LayoutChangeEvent) => {
    // While a commit or restore drives the height, layout events are our own animation
    if (committing.current || height.value >= 0) return;
    const w = e.nativeEvent.layout.width;
    widthRef.current = w;
    setWidth(prev => (prev === w ? prev : w));
    measuredHeight.current = e.nativeEvent.layout.height;
  };

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
    opacity: fade.value,
  }));
  const containerStyle = useAnimatedStyle(() =>
    height.value >= 0 ? { height: height.value } : {}
  );
  const actionStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.abs(translateX.value) / 48),
  }));

  return (
    <Animated.View
      testID={testID}
      onLayout={onLayout}
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
      accessibilityActions={[{ name: 'activate', label: actionLabel }]}
      onAccessibilityAction={e => {
        if (e.nativeEvent.actionName === 'activate' && enabled) commit();
      }}
      style={[styles.container, style, containerStyle]}
    >
      <Animated.View
        pointerEvents="none"
        style={[styles.action, { backgroundColor: actionColor, width }, actionStyle]}
      >
        <Ionicons name={actionIcon} size={20} color={Colors.onPrimary} />
        <Text style={styles.actionLabel}>{actionLabel}</Text>
      </Animated.View>
      <Animated.View style={[styles.row, rowStyle]} {...responder.panHandlers}>
        {children}
      </Animated.View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  container: { overflow: 'hidden', borderCurve: 'continuous' },
  row: { backgroundColor: Colors.card },
  action: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    paddingRight: 20,
  },
  actionLabel: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.onPrimary },
});
