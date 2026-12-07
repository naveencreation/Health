import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StartConflictSheet } from '../components/StartConflictSheet';
import type {
  StartOptions,
  StartResult,
  TrainingSessionContextValue,
} from '../context/TrainingSessionContext';
import { useOptionalTrainingSession, useTrainingSession } from './useTrainingSession';

export type StartWorkoutResult = StartResult | { status: 'unavailable' };

type StartSession = Pick<
  TrainingSessionContextValue,
  | 'startEmptyWorkout'
  | 'startFromRoutine'
  | 'startFromTodayPlan'
  | 'startFromProposal'
  | 'startBackdatedWorkout'
>;

/** Maps a parked start request onto the matching context start function. */
export function runStart(session: StartSession, opts: StartOptions): StartResult {
  let result: StartResult | undefined;
  switch (opts.kind) {
    case 'empty':
      result = session.startEmptyWorkout(opts.name, opts.initialExercises);
      break;
    case 'routine':
      result = session.startFromRoutine(opts.routine);
      break;
    case 'todayPlan':
      result = session.startFromTodayPlan(opts.day);
      break;
    case 'proposal':
      result = session.startFromProposal(opts.proposal);
      break;
    case 'backdated':
      result = session.startBackdatedWorkout(opts.dateStr, opts.timeStr, opts.routine);
      break;
  }
  const final = result ?? { status: 'started' };
  if (final.status === 'started') opts.onStarted?.();
  return final;
}

function useStartWith(session: TrainingSessionContextValue | null) {
  return useCallback(
    (opts: StartOptions): StartWorkoutResult => {
      if (!session) return { status: 'unavailable' };
      const result = runStart(session, opts);
      // A live draft is never replaced silently: park the request and let the user choose
      if (result.status === 'conflict') session.setPendingStart?.(opts);
      return result;
    },
    [session]
  );
}

/**
 * Single entry for starting any workout. On a conflict with a live draft it parks the request;
 * `StartConflictHost` (mounted once in App) then asks the user what to do.
 */
export function useStartWorkout(): { start: (opts: StartOptions) => StartWorkoutResult } {
  const session = useTrainingSession();
  return { start: useStartWith(session) };
}

/** Same as `useStartWorkout`, but tolerates a missing TrainingSessionProvider (Ria cards). */
export function useOptionalStartWorkout(): { start: (opts: StartOptions) => StartWorkoutResult } {
  const session = useOptionalTrainingSession();
  return { start: useStartWith(session) };
}

/** Renders the conflict sheet for a parked start request. Mount once. */
export const StartConflictHost: React.FC = () => {
  const session = useOptionalTrainingSession();
  const [busy, setBusy] = useState(false);
  const pending = session?.pendingStart ?? null;
  const draft = session?.draft ?? null;

  const close = useCallback(() => session?.setPendingStart(null), [session]);

  const resume = useCallback(() => {
    if (!session) return;
    session.setPendingStart(null);
    session.expand();
  }, [session]);

  // The start functions close over the session list, so after finishing use the latest render
  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const finishAndStart = useCallback(async () => {
    if (!session || !pending || busy) return;
    setBusy(true);
    try {
      session.setPendingStart(null);
      const result = await session.finish();
      if (result.status === 'busy') {
        // A finish is already in flight: keep the request so the user can choose again
        session.setPendingStart(pending);
        return;
      }
      // Nothing was logged, so there is nothing to save: just drop the empty draft
      if (result.status === 'empty') await session.discardWorkout();
      // Let the saved session reach state so the new draft's "previous" values include it
      await new Promise<void>(resolve => setTimeout(resolve, 0));
      runStart(sessionRef.current ?? session, pending);
    } catch (err) {
      if (__DEV__) console.warn('[StartConflictHost] finish and start failed', err);
    } finally {
      setBusy(false);
    }
  }, [busy, pending, session]);

  const discardAndStart = useCallback(async () => {
    if (!session || !pending || busy) return;
    setBusy(true);
    try {
      session.setPendingStart(null);
      await session.discardWorkout();
      runStart(sessionRef.current ?? session, pending);
    } catch (err) {
      if (__DEV__) console.warn('[StartConflictHost] discard and start failed', err);
    } finally {
      setBusy(false);
    }
  }, [busy, pending, session]);

  return (
    <StartConflictSheet
      visible={Boolean(pending && draft)}
      currentName={draft?.name ?? 'Workout'}
      busy={busy}
      onResume={resume}
      onFinishAndStart={finishAndStart}
      onDiscardAndStart={discardAndStart}
      onClose={close}
    />
  );
};
