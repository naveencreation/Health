import { useCallback, useEffect, useRef } from 'react';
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

  return { ref, onScroll, initialOffset: index * itemSize };
}
