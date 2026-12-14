import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrozenWhileClosing } from '@/components/motion/usePresence';
import { MotionDurations } from '@/theme/motion';

/** How long an "Undo" snackbar stays up. */
export const UNDO_TOAST_MS = 4500;

export interface UseUndoToastReturn<T> {
  /** What the toast is about, or null when no toast is showing */
  toast: T | null;
  /** True while the toast is showing (false from the moment it is dismissed) */
  visible: boolean;
  /** The last payload, kept for the exit animation after `toast` has gone null */
  lastToast: T | null;
  /** Shows the toast for `UNDO_TOAST_MS`, replacing one that is already up */
  show: (payload: T) => void;
  /** Hides the toast now (after Undo was tapped, for example) */
  dismiss: () => void;
}

/** One "Undo" snackbar: the payload to undo, auto-hiding, cleaned up on unmount. */
export function useUndoToast<T>(): UseUndoToastReturn<T> {
  const [toast, setToast] = useState<T | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const show = useCallback(
    (payload: T) => {
      clearTimer();
      setToast(payload);
      timer.current = setTimeout(() => {
        timer.current = null;
        setToast(null);
      }, UNDO_TOAST_MS);
    },
    [clearTimer]
  );

  const dismiss = useCallback(() => {
    clearTimer();
    setToast(null);
  }, [clearTimer]);

  const { value: lastToast } = useFrozenWhileClosing(toast, MotionDurations.standard);
  const visible = toast !== null;

  return useMemo(
    () => ({ toast, visible, lastToast, show, dismiss }),
    [toast, visible, lastToast, show, dismiss]
  );
}
