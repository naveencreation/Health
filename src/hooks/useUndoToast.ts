import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/** How long an "Undo" snackbar stays up. */
export const UNDO_TOAST_MS = 4500;

export interface UseUndoToastReturn<T> {
  /** What the toast is about, or null when no toast is showing */
  toast: T | null;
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

  return useMemo(() => ({ toast, show, dismiss }), [toast, show, dismiss]);
}
