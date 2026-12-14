import * as Reanimated from 'react-native-reanimated';

/**
 * Jest's Reanimated mock returns `withTiming(value)` untouched and never runs the completion
 * callback. This emulates the one behaviour tests care about: a timing that carries a callback
 * finishes (`finished = true`) after its duration, and any later timing started on the same
 * test (a release draining the fill) cancels it (`finished = false`). Use with fake timers.
 *
 * Returns a restore function.
 */
export function emulateTimingCallbacks(): () => void {
  let pending: { timer: ReturnType<typeof setTimeout>; cb: (finished: boolean) => void } | null =
    null;
  const spy = jest.spyOn(Reanimated, 'withTiming').mockImplementation(((
    value: unknown,
    config?: { duration?: number },
    cb?: unknown
  ) => {
    if (pending) {
      clearTimeout(pending.timer);
      pending.cb(false);
      pending = null;
    }
    if (typeof cb === 'function') {
      const done = cb as (finished: boolean) => void;
      const timer = setTimeout(() => {
        pending = null;
        done(true);
      }, config?.duration ?? 0);
      pending = { timer, cb: done };
    }
    return value;
  }) as never);
  return () => {
    if (pending) clearTimeout(pending.timer);
    pending = null;
    spy.mockRestore();
  };
}
