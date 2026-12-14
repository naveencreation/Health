import { useCallback, useEffect, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';

export interface UseRestTimerInput {
  restEndsAtMs: number | null;
  restDurationSec: number;
  restDoneAtMs?: number | null;
  onExpiredWhileActive: () => void;
}

export interface UseRestTimerResult {
  remainingSec: number;
  /** Exact time left, from the end timestamp (sampled on the 500 ms tick). */
  remainingMs: number;
  totalSec: number;
  progress: number; // 0..1 remaining fraction
  isRunning: boolean;
  isJustFinished: boolean;
  syncRestFromClock: () => void;
}

/**
 * Wall-clock rest timer derived strictly from `restEndsAtMs - Date.now()`.
 * Automatically reconciles on `AppState` transitions back to `'active'` so backgrounding
 * or Android Doze never drifts the countdown.
 */
export function useRestTimer(input: UseRestTimerInput): UseRestTimerResult {
  const { restEndsAtMs, restDurationSec, restDoneAtMs, onExpiredWhileActive } = input;
  const [nowMs, setNowMs] = useState(() => Date.now());

  const syncRestFromClock = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    if (restEndsAtMs != null && now >= restEndsAtMs) {
      onExpiredWhileActive();
    }
  }, [restEndsAtMs, onExpiredWhileActive]);

  useEffect(() => {
    if (restEndsAtMs == null) {
      if (restDoneAtMs == null) return;
      const elapsed = Date.now() - restDoneAtMs;
      if (elapsed >= 5500) return;
      const remainingToastMs = Math.max(20, 5500 - elapsed + 20);
      const t = setTimeout(() => setNowMs(Date.now()), remainingToastMs);
      return () => clearTimeout(t);
    }

    const tick = () => {
      const now = Date.now();
      setNowMs(now);
      if (now >= restEndsAtMs) {
        onExpiredWhileActive();
      }
    };

    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [restEndsAtMs, restDoneAtMs, onExpiredWhileActive]);

  useEffect(() => {
    const handleState = (state: AppStateStatus) => {
      if (state === 'active') {
        syncRestFromClock();
      }
    };
    const sub = AppState.addEventListener('change', handleState);
    return () => sub.remove();
  }, [syncRestFromClock]);

  const remainingSec =
    restEndsAtMs != null ? Math.max(0, Math.ceil((restEndsAtMs - nowMs) / 1000)) : 0;
  const remainingMs = restEndsAtMs != null ? Math.max(0, restEndsAtMs - nowMs) : 0;
  const isRunning = restEndsAtMs != null && remainingSec > 0;
  const totalSec = Math.max(1, restDurationSec || 90);
  const progress = isRunning ? Math.min(1, Math.max(0, remainingSec / totalSec)) : 0;
  const isJustFinished =
    !isRunning && restDoneAtMs != null && nowMs - restDoneAtMs >= 0 && nowMs - restDoneAtMs < 5500;

  return {
    remainingSec,
    remainingMs,
    totalSec,
    progress,
    isRunning,
    isJustFinished,
    syncRestFromClock,
  };
}
