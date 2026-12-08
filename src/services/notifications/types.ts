import type { MealType } from '@/types';
import type { ReminderKind, ReminderRoute } from './registry';

/** The current (v2) shape. Older shapes are read only by `normalizeSettings`. */
export interface NotificationSettings {
  version: 2;
  enabled: boolean;
  quietHours: {
    start: string; // "22:00"
    end: string; // "07:00"
  };
  meals: {
    enabled: boolean;
    breakfast: string; // "08:30"
    lunch: string; // "13:00"
    dinner: string; // "19:30"
    skipsBreakfast: boolean;
  };
  water: {
    enabled: boolean;
    intervalMinutes: 60 | 120 | 180;
  };
  steps: {
    enabled: boolean; // fixed time (registry)
  };
  streak: {
    enabled: boolean; // fixed time (registry)
  };
  weight: {
    enabled: boolean;
    time: string; // e.g. "07:30"
  };
  workout?: {
    enabled: boolean;
    time: string; // e.g. "18:00"
  };
}

/** A partial change to the current shape; each block merges into the stored one. */
export interface NotificationSettingsUpdate {
  enabled?: boolean;
  quietHours?: Partial<NotificationSettings['quietHours']>;
  meals?: Partial<NotificationSettings['meals']>;
  water?: Partial<NotificationSettings['water']>;
  steps?: Partial<NotificationSettings['steps']>;
  streak?: Partial<NotificationSettings['streak']>;
  weight?: Partial<NotificationSettings['weight']>;
  workout?: Partial<NonNullable<NotificationSettings['workout']>>;
}

/** On/off flags carried by the user's goals, used to seed first-run settings. */
export interface SeedGoalsInput {
  waterReminder?: boolean;
  mealReminder?: boolean;
  stepReminder?: boolean;
  streakReminder?: boolean;
}

/** Weekday index matching `Date.prototype.getDay()` (`0` = Sunday .. `6` = Saturday). */
export type ReminderWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Optional scheduler options for aligning reminders with training schedules. */
export interface SyncOptions {
  scheduledTrainingWeekdays?: ReminderWeekday[];
  skippedTrainingDate?: string;
}

/** What the OS hands back in `content.data` when the user taps a reminder. */
export interface PlannedNotificationData {
  route: ReminderRoute;
  reminderType: ReminderKind;
  mealSlot?: MealType;
}

export interface PlannedNotification {
  id: string; // `calori_<kind>_<YYYY-MM-DD>` (water: `calori_water_<date>_<slot>`)
  type: ReminderKind;
  fireAt: number; // ms epoch
  channelId: string;
  title: string;
  body: string;
  data: PlannedNotificationData;
}
