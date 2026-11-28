import { useCallback, useEffect } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollView } from 'react-native';

/**
 * Tabs are unmounted when inactive, so each one scrolls back to where it was left.
 * Returns the scroll event handler that reports the offset to save.
 */
export function useScrollRestore(
  scrollRef: React.RefObject<ScrollView | null> | undefined,
  initialScrollOffset: number,
  onScrollPositionChange?: (offset: number) => void
) {
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (initialScrollOffset > 0) {
        scrollRef?.current?.scrollTo({ y: initialScrollOffset, animated: false });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [initialScrollOffset, scrollRef]);

  return useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      onScrollPositionChange?.(event.nativeEvent.contentOffset.y);
    },
    [onScrollPositionChange]
  );
}
