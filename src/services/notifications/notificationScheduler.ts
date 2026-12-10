import { MealType, DailyLog, UserGoals } from '@/types';
import { effectiveWaterMl } from '@/services/domain/hydration';
import { BIOMETRIC_DEFAULTS } from '@/constants/biometricDefaults';
import { NotificationSettings, NotificationSettingsUpdate } from './types';
import { applySettingsUpdate } from './settingsNormalizer';
import { NotificationStorage } from './storage/notificationStorage';
import { planNotifications } from './engine/planner';
import { NotificationReconciler, ReconcileResult } from './engine/reconciler';
import { NotificationService } from './notificationService';

export interface SyncSchedulesOptions {
  settings?: NotificationSettings;
  streakDays?: number;
  loggedMealSlots?: MealType[];
  currentWaterMl?: number;
  targetWaterMl?: number;
  lastWaterLoggedAt?: number;
  hasLoggedWeightToday?: boolean;
  hasLoggedActivityToday?: boolean;
  currentSteps?: number;
  stepGoal?: number;
  scheduledTrainingWeekdays?: number[];
  skippedTrainingDate?: string;
  uid?: string;
  now?: number | Date;
  reason?: string;
}

/** Full planner context from today's log; every syncSchedules caller passes this, not a subset */
export const buildSyncOptions = (
  log: DailyLog | undefined,
  goals: Pick<UserGoals, 'streakDays' | 'waterGoalMl' | 'stepGoal'>,
  uid?: string,
  scheduledTrainingWeekdays?: number[],
  skippedTrainingDate?: string
): SyncSchedulesOptions => ({
  streakDays: goals.streakDays || 0,
  loggedMealSlots: log?.meals?.map(m => m.mealType) || [],
  currentWaterMl: effectiveWaterMl(log),
  targetWaterMl: goals.waterGoalMl || BIOMETRIC_DEFAULTS.waterGoalMl,
  lastWaterLoggedAt: log?.waterEntries?.length
    ? Math.max(...log.waterEntries.map(e => new Date(e.loggedAt).getTime()))
    : undefined,
  hasLoggedWeightToday: typeof log?.weightKg === 'number' || Boolean(log?.weightEntries?.length),
  hasLoggedActivityToday: Boolean(log?.activities?.length),
  currentSteps: log?.steps || 0,
  stepGoal: goals.stepGoal || BIOMETRIC_DEFAULTS.stepGoal,
  ...(scheduledTrainingWeekdays !== undefined ? { scheduledTrainingWeekdays } : {}),
  ...(skippedTrainingDate ? { skippedTrainingDate } : {}),
  uid,
});

type SyncContext = Omit<SyncSchedulesOptions, 'settings' | 'now' | 'reason'>;

export class NotificationScheduler {
  /** Latest planner context from the app, so a settings change can reschedule on its own. */
  private static lastContext: SyncContext = {};

  /**
   * Loads the user's settings, plans the horizon (pure) and reconciles it with the pending
   * OS notifications.
   */
  public static async syncSchedules(
    options: SyncSchedulesOptions = {}
  ): Promise<{ plannedCount: number; reconcileResult: ReconcileResult }> {
    if (!options.settings) {
      const { settings: _s, now: _n, reason: _r, ...context } = options;
      this.lastContext = context;
    }
    const settings = options.settings || (await NotificationStorage.loadSettings(options.uid));

    const planned = planNotifications({
      settings,
      now: options.now,
      loggedMealsToday: options.loggedMealSlots || [],
      waterStats:
        options.targetWaterMl !== undefined
          ? {
              currentMl: options.currentWaterMl || 0,
              targetMl: options.targetWaterMl,
              lastLoggedAt: options.lastWaterLoggedAt,
            }
          : undefined,
      streakDays: options.streakDays,
      hasLoggedWeightToday: options.hasLoggedWeightToday,
      hasLoggedActivityToday: options.hasLoggedActivityToday,
      stepStats:
        options.stepGoal !== undefined
          ? {
              currentSteps: options.currentSteps || 0,
              targetSteps: options.stepGoal,
            }
          : undefined,
      scheduledTrainingWeekdays: options.scheduledTrainingWeekdays,
      skippedTrainingDate: options.skippedTrainingDate,
    });

    const reconcileResult = await NotificationReconciler.reconcile(planned);

    return {
      plannedCount: planned.length,
      reconcileResult,
    };
  }

  /**
   * Applies a settings change for a user, saves it and reschedules with the latest planner
   * context. Callers do not reschedule themselves. Rejects if reading, saving or rescheduling fails.
   */
  public static async updateSettings(
    updates: NotificationSettingsUpdate,
    uid?: string
  ): Promise<NotificationSettings> {
    const current = await NotificationStorage.loadSettingsOrThrow(uid);
    const saved = await NotificationStorage.saveSettings(
      applySettingsUpdate(current, updates),
      uid
    );
    const context = this.lastContext.uid === uid ? this.lastContext : {};
    await this.syncSchedules({ ...context, uid, settings: saved, reason: 'settings_change' });
    return saved;
  }

  /**
   * Cancels all scheduled notifications and resets settings.
   * Allowed ONLY on sign-out and full factory resets.
   */
  public static async cancelAllAndReset(uid?: string): Promise<void> {
    await NotificationService.cancelAllScheduledNotifications();
    await NotificationStorage.resetSettings(uid);
  }
}
