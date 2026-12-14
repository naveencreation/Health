import { useCallback, useEffect, useLayoutEffect, useMemo } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollView } from 'react-native';

type ScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => void;

export interface ScrollRestoreProps {
  /** Spread onto the ScrollView: it starts at the saved offset, so the first frame is already there. */
  contentOffset: { x: number; y: number };
  onMomentumScrollEnd: ScrollEnd;
  onScrollEndDrag: ScrollEnd;
}

/**
 * Tabs are unmounted when inactive, so each one scrolls back to where it was left.
 * Returns the scroll event handler that reports the offset to save.
 *
 * The restore runs before the first paint (a layout effect), so the tab never shows at the top
 * and then jumps. Pass `contentOffset` from `useScrollRestoreProps` as well where the ScrollView
 * can take it: that sets the offset as the view is created.
 */
export function useScrollRestore(
  scrollRef: React.RefObject<ScrollView | null> | undefined,
  initialScrollOffset: number,
  onScrollPositionChange?: (offset: number) => void
) {
  useLayoutEffect(() => {
    if (initialScrollOffset > 0) {
      scrollRef?.current?.scrollTo({ y: initialScrollOffset, animated: false });
    }
  }, [initialScrollOffset, scrollRef]);

  // Backstop for a ScrollView whose content was not laid out yet when the layout effect ran
  // (the scroll clamps to nothing); a no-op when the offset was already reached
  useEffect(() => {
    if (initialScrollOffset <= 0) return;
    const frame = requestAnimationFrame(() => {
      scrollRef?.current?.scrollTo({ y: initialScrollOffset, animated: false });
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

/** `useScrollRestore` plus the props to spread onto the ScrollView. */
export function useScrollRestoreProps(
  scrollRef: React.RefObject<ScrollView | null> | undefined,
  initialScrollOffset: number,
  onScrollPositionChange?: (offset: number) => void
): ScrollRestoreProps {
  const handleScrollEnd = useScrollRestore(scrollRef, initialScrollOffset, onScrollPositionChange);
  // Only the offset the tab mounted with: a later change must not move the ScrollView
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const contentOffset = useMemo(() => ({ x: 0, y: initialScrollOffset }), []);
  return { contentOffset, onMomentumScrollEnd: handleScrollEnd, onScrollEndDrag: handleScrollEnd };
}
