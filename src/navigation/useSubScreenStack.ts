import { useCallback, useEffect, useRef, useState } from 'react';
import { useBackStack } from './OverlayContext';

interface StackState<K extends string> {
  stack: K[];
  closing: K | null;
}

export interface SubScreenStack<K extends string> {
  /** Sub-screens that are mounted, bottom to top (the closing one included). */
  stack: K[];
  /** The sub-screen sliding out, if any. Pass `closing === key` to SlideInSubScreen.isClosing. */
  closing: K | null;
  /** Pushes a sub-screen. `nested` allows stacking on top of one that is already open. */
  open: (key: K, options?: { nested?: boolean }) => void;
  /** Slides the top sub-screen out. Android back calls this too. */
  close: () => void;
  /** SlideInSubScreen.onClosed: unmounts the sub-screen once its slide-out finished. */
  handleClosed: (key: K) => void;
  isOpen: (key: K) => boolean;
}

/**
 * State for screens that slide sub-screens in over themselves (Profile, Analytics detail, the
 * trackers' history and report). While anything is open it holds an entry on the back stack, so
 * Android back animates the top sub-screen closed exactly like the on-screen back button.
 */
export function useSubScreenStack<K extends string>(): SubScreenStack<K> {
  const backStack = useBackStack();
  const [state, setState] = useState<StackState<K>>({ stack: [], closing: null });
  // Source of truth; React state only drives rendering, so callbacks never go stale
  const stateRef = useRef(state);
  const popEntryRef = useRef<(() => void) | null>(null);

  const commit = useCallback((next: StackState<K>) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const close = useCallback(() => {
    const { stack, closing } = stateRef.current;
    if (stack.length === 0 || closing) return;
    commit({ stack, closing: stack[stack.length - 1] });
  }, [commit]);

  const open = useCallback(
    (key: K, options?: { nested?: boolean }) => {
      const { stack, closing } = stateRef.current;
      if (closing) return;
      if (stack[stack.length - 1] === key) return;
      // A fast second tap on the base screen must not stack another sub-screen
      if (!options?.nested && stack.length > 0) return;
      commit({ stack: [...stack, key], closing });
      // Pushed now, not in an effect, so the sub-screen's own handlers register above it
      if (!popEntryRef.current) {
        popEntryRef.current = backStack.push(() => {
          close();
          return true;
        });
      }
    },
    [backStack, close, commit]
  );

  const handleClosed = useCallback(
    (key: K) => {
      const { stack, closing } = stateRef.current;
      const next = stack.filter(k => k !== key);
      commit({ stack: next, closing: closing === key ? null : closing });
      if (next.length === 0) {
        popEntryRef.current?.();
        popEntryRef.current = null;
      }
    },
    [commit]
  );

  useEffect(
    () => () => {
      popEntryRef.current?.();
      popEntryRef.current = null;
    },
    []
  );

  const isOpen = useCallback((key: K) => state.stack.includes(key), [state.stack]);

  return { stack: state.stack, closing: state.closing, open, close, handleClosed, isOpen };
}
