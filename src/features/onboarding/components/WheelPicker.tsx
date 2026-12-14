import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityActionEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Extrapolation,
  SharedValue,
  interpolate,
  interpolateColor,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { haptics } from '@/utils/haptics';

interface WheelPickerProps {
  min: number;
  max: number;
  value: number;
  onChange: (v: number) => void;
  unit?: string;
  accessibilityLabel: string;
  testID?: string;
  itemHeight?: number;
  visibleItems?: number;
}

// RN types have no onKeyDown on View; react-native-web does.
type WebKeyEvent = { key: string; preventDefault: () => void };

// Web has no momentum events, so it settles sooner; native waits out the platform's own snap.
const SNAP_IDLE_MS = Platform.OS === 'web' ? 120 : 180;

/**
 * Rows within this many items of the centre get the animated perspective / colour style; the rest
 * are plain text in the style the animation would give them there, so a 375-row wheel costs
 * about 21 animated rows per frame instead of 375.
 */
const ANIMATED_WINDOW = 10;

interface StaticItemProps {
  label: number;
  itemHeight: number;
  /** -1 above the centre, 1 below it: the side decides which way the row is tilted. */
  side: -1 | 1;
  onPress: (index: number) => void;
  index: number;
}

/** A row far from the centre, in the exact look WheelItem gives it at 3+ rows away. */
const StaticItem = React.memo(function StaticItem({
  label,
  itemHeight,
  side,
  onPress,
  index,
}: StaticItemProps) {
  return (
    <Pressable
      onPress={() => onPress(index)}
      style={[styles.item, { height: itemHeight }]}
      accessible={false}
    >
      <View
        style={{
          opacity: 0.12,
          transform: [
            { perspective: 600 },
            { rotateX: `${side * 3 * -22}deg` },
            { scale: 1 - 3 * 0.09 },
          ],
        }}
      >
        <Text style={[styles.itemText, styles.itemTextFar]}>{label}</Text>
      </View>
    </Pressable>
  );
});

interface WheelItemProps {
  label: number;
  index: number;
  itemHeight: number;
  scrollY: SharedValue<number>;
  onPress: (index: number) => void;
}

const WheelItem = React.memo(function WheelItem({
  label,
  index,
  itemHeight,
  scrollY,
  onPress,
}: WheelItemProps) {
  const boxStyle = useAnimatedStyle(() => {
    const d = (index * itemHeight - scrollY.value) / itemHeight;
    const a = Math.abs(d);
    const c = Math.max(-3, Math.min(3, d));
    return {
      opacity: interpolate(a, [0, 1, 2, 3], [1, 0.7, 0.35, 0.12], Extrapolation.CLAMP),
      transform: [
        { perspective: 600 },
        { rotateX: `${c * -22}deg` },
        { scale: 1 - Math.min(a, 3) * 0.09 },
      ],
    };
  });
  const textStyle = useAnimatedStyle(() => {
    const a = Math.abs((index * itemHeight - scrollY.value) / itemHeight);
    return {
      color: interpolateColor(a, [0, 0.6], [Colors.primaryDeep, Colors.textMuted]),
    };
  });

  return (
    <Pressable
      onPress={() => onPress(index)}
      style={[styles.item, { height: itemHeight }]}
      accessible={false}
    >
      <Animated.View style={boxStyle}>
        <Animated.Text style={[styles.itemText, textStyle]}>{label}</Animated.Text>
      </Animated.View>
    </Pressable>
  );
});

export const WheelPicker: React.FC<WheelPickerProps> = ({
  min,
  max,
  value,
  onChange,
  unit,
  accessibilityLabel,
  testID,
  itemHeight = 40,
  visibleItems = 5,
}) => {
  const reduceMotion = useReducedMotion();
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useSharedValue(0);
  const ready = useSharedValue(false);
  const isLaidOut = useRef(false);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const valueRef = useRef(value);
  // Latest onChange, so the callbacks below keep one identity while the parent re-renders
  const onChangeRef = useRef(onChange);
  useLayoutEffect(() => {
    onChangeRef.current = onChange;
  });
  // Index a programmatic jump (tap, keys, a11y) is rolling to; detents are silent until it lands.
  const targetRef = useRef<number | null>(null);
  // Last value the wheel itself reported, so the sync effect never fights a live scroll.
  const emittedRef = useRef<number | null>(null);
  useLayoutEffect(() => {
    valueRef.current = value;
  }, [value]);

  const count = max - min + 1;
  const values = useMemo(() => Array.from({ length: count }, (_, i) => min + i), [min, count]);
  const lastIndex = count - 1;
  const clampIndex = useCallback((i: number) => Math.max(0, Math.min(lastIndex, i)), [lastIndex]);
  // Index the animated window is centred on
  const [centerIndex, setCenterIndex] = useState(() =>
    Math.max(0, Math.min(count - 1, value - min))
  );

  const scrollToIndex = useCallback(
    (index: number, animated: boolean) => {
      scrollRef.current?.scrollTo({ y: clampIndex(index) * itemHeight, animated });
    },
    [scrollRef, clampIndex, itemHeight]
  );

  const handleLayout = useCallback(() => {
    if (isLaidOut.current) return;
    isLaidOut.current = true;
    scrollToIndex(valueRef.current - min, false);
    ready.value = true;
  }, [scrollToIndex, min, ready]);

  // Live value + detent tick, called from the UI-thread reaction.
  const emitIndex = useCallback(
    (index: number) => {
      setCenterIndex(index);
      if (targetRef.current !== null) {
        if (index === targetRef.current) targetRef.current = null;
        return;
      }
      const next = min + index;
      if (next === valueRef.current) return;
      haptics.selection();
      emittedRef.current = next;
      onChangeRef.current(next);
    },
    [min]
  );

  // Programmatic jump: report the final value once, then roll there silently.
  const jumpTo = useCallback(
    (index: number) => {
      const i = clampIndex(index);
      const next = min + i;
      if (next !== valueRef.current) {
        haptics.selection();
        onChangeRef.current(next);
      }
      if (clampIndex(Math.round(scrollY.value / itemHeight)) === i) return;
      targetRef.current = i;
      scrollToIndex(i, !reduceMotion);
    },
    [clampIndex, min, scrollY, itemHeight, scrollToIndex, reduceMotion]
  );

  useAnimatedReaction(
    () => Math.max(0, Math.min(lastIndex, Math.round(scrollY.value / itemHeight))),
    (current, previous) => {
      if (previous === null || previous === undefined || !ready.value) return;
      if (current !== previous) scheduleOnRN(emitIndex, current);
    },
    [emitIndex, lastIndex, itemHeight]
  );

  // Values set from outside the wheel (e.g. a restored draft) move it; its own reports and jumps don't.
  useEffect(() => {
    if (!isLaidOut.current || value === emittedRef.current) return;
    const i = clampIndex(value - min);
    if (i === targetRef.current) return;
    if (clampIndex(Math.round(scrollY.value / itemHeight)) === i) return;
    targetRef.current = i;
    scrollToIndex(i, !reduceMotion);
  }, [value, min, itemHeight, reduceMotion, clampIndex, scrollToIndex, scrollY]);

  useEffect(
    () => () => {
      if (settleTimer.current) clearTimeout(settleTimer.current);
    },
    []
  );

  // Web: react-native-web ignores snapToInterval and has no momentum events, so this is the snap.
  // Native: safety net for interrupted gestures (a parent ScrollView stealing the drag cancels the
  // wheel's snap), re-aligning only when the wheel came to rest between two items.
  const snapAfterIdle = useCallback(() => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => {
      const i = clampIndex(Math.round(scrollY.value / itemHeight));
      if (Math.abs(scrollY.value - i * itemHeight) < 1) return;
      scrollToIndex(i, !reduceMotion);
    }, SNAP_IDLE_MS);
  }, [clampIndex, scrollToIndex, scrollY, itemHeight, reduceMotion]);

  const cancelSnap = useCallback(() => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = null;
  }, []);

  // Web has no drag or momentum events: re-arm the snap timer on every scroll event there.
  // Native arms it only when a drag or its momentum ends, so scrolling costs no bridge calls.
  const onScroll = useAnimatedScrollHandler({
    onScroll: event => {
      scrollY.value = event.contentOffset.y;
      if (Platform.OS === 'web') scheduleOnRN(snapAfterIdle);
    },
    onBeginDrag: () => {
      scheduleOnRN(cancelSnap);
    },
    onEndDrag: () => {
      scheduleOnRN(snapAfterIdle);
    },
    onMomentumBegin: () => {
      scheduleOnRN(cancelSnap);
    },
    onMomentumEnd: () => {
      scheduleOnRN(snapAfterIdle);
    },
  });

  const step = useCallback(
    (delta: number) => jumpTo(valueRef.current - min + delta),
    [jumpTo, min]
  );

  const handleAction = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === 'increment') step(1);
    else if (e.nativeEvent.actionName === 'decrement') step(-1);
  };

  const webProps =
    Platform.OS === 'web'
      ? {
          focusable: true,
          onKeyDown: (e: WebKeyEvent) => {
            const delta =
              e.key === 'ArrowUp'
                ? -1
                : e.key === 'ArrowDown'
                  ? 1
                  : e.key === 'PageUp'
                    ? -10
                    : e.key === 'PageDown'
                      ? 10
                      : 0;
            if (!delta) return;
            e.preventDefault();
            step(delta);
          },
        }
      : {};

  const pad = (itemHeight * (visibleItems - 1)) / 2;

  return (
    <View
      style={[styles.container, { height: itemHeight * visibleItems }]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: `${value} ${unit ?? ''}`.trim() }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={handleAction}
      testID={testID ? `${testID}-container` : undefined}
      {...webProps}
    >
      <View style={[styles.band, { top: pad, height: itemHeight }]} pointerEvents="none">
        {unit ? <Text style={styles.unit}>{unit}</Text> : null}
      </View>
      <Animated.ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        nestedScrollEnabled
        onLayout={handleLayout}
        onScrollBeginDrag={() => {
          targetRef.current = null;
        }}
        showsVerticalScrollIndicator={false}
        snapToInterval={itemHeight}
        decelerationRate="fast"
        contentContainerStyle={{ paddingVertical: pad }}
        testID={testID}
      >
        {values.map((v, i) =>
          Math.abs(i - centerIndex) <= ANIMATED_WINDOW ? (
            <WheelItem
              key={v}
              label={v}
              index={i}
              itemHeight={itemHeight}
              scrollY={scrollY}
              onPress={jumpTo}
            />
          ) : (
            <StaticItem
              key={v}
              label={v}
              index={i}
              itemHeight={itemHeight}
              side={i < centerIndex ? -1 : 1}
              onPress={jumpTo}
            />
          )
        )}
      </Animated.ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 10,
    borderCurve: 'continuous',
    overflow: 'hidden',
    elevation: 0,
  },
  band: {
    position: 'absolute',
    left: 12,
    right: 12,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  unit: {
    marginRight: 18,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.primaryDeep,
  },
  item: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 26,
  },
  itemTextFar: { color: Colors.textMuted },
});
