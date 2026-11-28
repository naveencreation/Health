import { Platform } from 'react-native';
import type { DailyStepsUpdate } from '@/services/logs/logMutations';
import {
  backfillPastSevenDays,
  connectHealth,
  getStepsForDate,
  isBackfillCompleted,
  syncRolling48Hours,
} from './healthService';
import { hasStepsPermission } from './healthPermissions';
import { toDateString } from '@/utils/dateUtils';

/** How a sync ended. The screen turns this into a message; nothing here knows about UI. */
export type StepSyncOutcome =
  | { status: 'synced'; todaySteps: number; backfilledDays: number }
  /** Permission is missing (resume) or the user declined it (connect) */
  | { status: 'no_permission' }
  /** Health Connect is not installed or not ready on this device */
  | { status: 'unavailable' }
  /** Not Android */
  | { status: 'unsupported' }
  /** A read failed. `connected` says whether permission had already been confirmed. */
  | { status: 'error'; connected: boolean };

export interface StepSyncTarget {
  /** The logs as they are now, read after the awaits so a stale closure cannot be used */
  getLogs: () => Record<string, { steps: number } | undefined>;
  applyUpdates: (updates: DailyStepsUpdate[]) => void;
}

/** `connect` asks for permission when it is missing; `resume` only syncs if it is granted. */
export type StepSyncMode = 'connect' | 'resume';

/**
 * The one Health Connect sequence: permission, a one-time 7-day backfill, then today and
 * yesterday (yesterday only when it grew, since a watch can sync late). The results go to
 * `target.applyUpdates`; the logs, not the return value, are what the screen displays.
 */
export async function syncSteps(
  mode: StepSyncMode,
  target: StepSyncTarget
): Promise<StepSyncOutcome> {
  if (Platform.OS !== 'android') return { status: 'unsupported' };

  try {
    if (mode === 'connect') {
      const connection = await connectHealth();
      if (!connection.success) {
        return connection.reason === 'HEALTH_CONNECT_UNAVAILABLE'
          ? { status: 'unavailable' }
          : { status: 'no_permission' };
      }
    } else if (!(await hasStepsPermission())) {
      return { status: 'no_permission' };
    }
  } catch (error) {
    console.warn('[stepSync] Permission check failed:', error);
    return { status: 'error', connected: false };
  }

  let backfilledDays = 0;
  try {
    if (!(await isBackfillCompleted())) {
      const days = await backfillPastSevenDays();
      if (days.length > 0) {
        target.applyUpdates(days);
        backfilledDays = days.length;
      }
    }
  } catch (error) {
    // History is a bonus: today's sync below still runs
    console.warn('[stepSync] Backfill failed:', error);
  }

  try {
    const { today, yesterday } = await syncRolling48Hours();
    const updates: DailyStepsUpdate[] = [today];
    const loggedYesterday = target.getLogs()[yesterday.dateStr]?.steps ?? 0;
    if (yesterday.steps > loggedYesterday) updates.push(yesterday);
    target.applyUpdates(updates);
    return { status: 'synced', todaySteps: today.steps, backfilledDays };
  } catch (error) {
    console.warn('[stepSync] Rolling sync failed:', error);
  }

  // The 48-hour read failed: today's steps alone are still worth showing
  try {
    const dateStr = toDateString();
    const { steps, records } = await getStepsForDate(dateStr);
    target.applyUpdates([{ dateStr, steps, records }]);
    return { status: 'synced', todaySteps: steps, backfilledDays };
  } catch (error) {
    console.warn('[stepSync] Today fallback failed:', error);
    return { status: 'error', connected: true };
  }
}

/** Reads one past day from Health Connect and stores it when it has steps. */
export async function syncStepsForDay(
  dateStr: string,
  target: Pick<StepSyncTarget, 'applyUpdates'>
): Promise<StepSyncOutcome> {
  if (Platform.OS !== 'android') return { status: 'unsupported' };
  try {
    const { steps, records } = await getStepsForDate(dateStr);
    if (steps > 0) target.applyUpdates([{ dateStr, steps, records }]);
    return { status: 'synced', todaySteps: steps, backfilledDays: 0 };
  } catch (error) {
    console.warn('[stepSync] Single-day read failed for', dateStr, error);
    return { status: 'error', connected: true };
  }
}
