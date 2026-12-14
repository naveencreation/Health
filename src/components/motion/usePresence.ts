import { useEffect, useState } from 'react';

/**
 * Keeps something mounted for `exitMs` after `visible` turns false, so its exit animation can
 * play. `mounted` is what to render; `isClosing` is true during the exit.
 */
export function usePresence(
  visible: boolean,
  exitMs: number
): { mounted: boolean; isClosing: boolean } {
  const [mounted, setMounted] = useState(visible);
  // Mount in the same render that asks for it, so the first frame is already on screen
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (visible || !mounted) return;
    const t = setTimeout(() => setMounted(false), exitMs);
    return () => clearTimeout(t);
  }, [visible, mounted, exitMs]);

  return { mounted: visible || mounted, isClosing: !visible && mounted };
}

/**
 * Returns the current payload, and keeps returning the last non-null one for `exitMs` after it
 * turns null. Use it for content that must not change (or go blank) while it animates out.
 */
export function useFrozenWhileClosing<T>(
  payload: T | null,
  exitMs: number
): { value: T | null; isClosing: boolean } {
  const [last, setLast] = useState<T | null>(payload);
  if (payload !== null && payload !== last) setLast(payload);

  useEffect(() => {
    if (payload !== null || last === null) return;
    const t = setTimeout(() => setLast(null), exitMs);
    return () => clearTimeout(t);
  }, [payload, last, exitMs]);

  return { value: payload ?? last, isClosing: payload === null && last !== null };
}
