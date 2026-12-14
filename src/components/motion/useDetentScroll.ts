import { useCallback, useEffect, useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, ScrollView } from 'react-native';
import { fireHaptic } from './haptic';
import { indexFromOffset } from './logic';

interface Options {
  count: number;
  itemSize: number;
  /** Controlled index. */
  index: number;
  horizontal: boolean;
  reduced: boolean;
  onIndexChange: (index: number) => void;
}

/**
 * Shared engine for RulerPicker / WheelPicker. Native momentum plus `snapToInterval` do the
 * physics (no gesture-handler). This hook turns scroll offsets into detent indices, fires one
 * `selection` haptic per detent and a `warning` when the min or max end is reached or overscrolled.
 * `scrolling` is true while the user drags or the scroll coasts; pickers use it to hold their
 * readout roll until the value settles.
 */
export function useDetentScroll({
  count,
  itemSize,
  index,
  horizontal,
  reduced,
  onIndexChange,
}: Options) {
  const ref = useRef<ScrollView>(null);
  const lastIndex = useRef(index);
  const overscrolled = useRef(false);
  const onChangeRef = useRef(onIndexChange);
  useEffect(() => {
    onChangeRef.current = onIndexChange;
  });

  // Bring the scroll position in line with an externally changed value
  useEffect(() => {
    if (index === lastIndex.current) return;
    lastIndex.current = index;
    const offset = index * itemSize;
    ref.current?.scrollTo(
      horizontal ? { x: offset, animated: !reduced } : { y: offset, animated: !reduced }
    );
  }, [index, itemSize, horizontal, reduced]);

  // True from the first touch until the scroll (drag plus momentum) has settled
  const [scrolling, setScrolling] = useState(false);
  const momentum = useRef(false);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearSettle = useCallback(() => {
    if (settleTimer.current) {
      clearTimeout(settleTimer.current);
      settleTimer.current = null;
    }
  }, []);
  useEffect(() => clearSettle, [clearSettle]);

  const onScrollBeginDrag = useCallback(() => {
    clearSettle();
    momentum.current = false;
    setScrolling(true);
  }, [clearSettle]);
  const onMomentumScrollBegin = useCallback(() => {
    clearSettle();
    momentum.current = true;
  }, [clearSettle]);
  const onMomentumScrollEnd = useCallback(() => {
    clearSettle();
    momentum.current = false;
    setScrolling(false);
  }, [clearSettle]);
  const onScrollEndDrag = useCallback(() => {
    // A lift that starts no momentum (already on a detent) never fires a momentum end
    clearSettle();
    settleTimer.current = setTimeout(() => {
      settleTimer.current = null;
      if (!momentum.current) setScrolling(false);
    }, 120);
  }, [clearSettle]);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset } = e.nativeEvent;
      const offset = horizontal ? contentOffset.x : contentOffset.y;
      const maxOffset = (count - 1) * itemSize;

      const beyond = offset < -2 || offset > maxOffset + 2;
      if (beyond && !overscrolled.current) fireHaptic('warning');
      overscrolled.current = beyond;

      const next = indexFromOffset(offset, itemSize, count);
      if (next === lastIndex.current) return;
      lastIndex.current = next;
      if (!beyond) fireHaptic(next === 0 || next === count - 1 ? 'warning' : 'selection');
      onChangeRef.current(next);
    },
    [count, itemSize, horizontal]
  );

  return {
    ref,
    onScroll,
    initialOffset: index * itemSize,
    scrolling,
    scrollHandlers: {
      onScrollBeginDrag,
      onScrollEndDrag,
      onMomentumScrollBegin,
      onMomentumScrollEnd,
    },
  };
}
