/**
 * The one table that describes every reminder: id, tap route, Android channel, fixed/default
 * time, default on/off, copy and collision priority. The planner, tap routing, the channel
 * setup and the settings screens all read from here instead of repeating these values.
 *
 * Pure data: no React, no expo-notifications.
 */
import type { MealType } from '@/types';
import { Colors } from '@/theme/colors';

export type ReminderKind =
  | 'meal_breakfast'
  | 'meal_lunch'
  | 'meal_dinner'
  | 'water'
  | 'steps'
  | 'streak'
  | 'weight'
  | 'workout';

/** One settings block and one Android channel per group. */
export type ReminderGroup = 'meals' | 'water' | 'steps' | 'streak' | 'weight' | 'workout';

/** Where a tap on the notification goes (the `route` in the notification data). */
export type ReminderRoute = 'food_vision' | 'water' | 'weight' | 'today' | 'training';

/**
 * Android channel ids and light colours. Channels are created once per install, so changing
 * an id or colour needs the channel recreated: keep these values.
 */
export const REMINDER_CHANNELS: Record<ReminderGroup, { id: string; lightColor: string }> = {
  meals: { id: 'reminders-meals', lightColor: Colors.calories },
  water: { id: 'reminders-water', lightColor: Colors.water },
  streak: { id: 'reminders-streak', lightColor: Colors.steps },
  steps: { id: 'reminders-steps', lightColor: Colors.steps },
  weight: { id: 'reminders-weight', lightColor: Colors.weight },
  workout: { id: 'reminders-workout', lightColor: Colors.training },
};

export const REST_TIMER_CHANNEL = { id: 'rest_timer', lightColor: Colors.training } as const;

export interface ReminderCopy {
  title: string;
  body: string;
}

export interface ReminderDef {
  kind: ReminderKind;
  group: ReminderGroup;
  route: ReminderRoute;
  /** Higher wins when two reminders fall within 30 minutes of each other. */
  priority: number;
  defaultEnabled: boolean;
  /** Time the planner always uses ('HH:mm'); the user cannot change it. */
  fixedTime?: string;
  /** First-run time for reminders whose time the user can change. */
  defaultTime?: string;
  mealSlot?: MealType;
  copy: ReminderCopy;
  /** Shown instead of `copy` once the day's goal is already met (steps). */
  doneCopy?: ReminderCopy;
}

type TimedKind = 'meal_breakfast' | 'meal_lunch' | 'meal_dinner' | 'weight' | 'workout';
type FixedKind = 'steps' | 'streak';

/** Per-kind times are guaranteed for the kinds that have them, so readers need no assertion. */
export const REMINDERS: Record<ReminderKind, ReminderDef> &
  Record<TimedKind, ReminderDef & { defaultTime: string }> &
  Record<FixedKind, ReminderDef & { fixedTime: string }> = {
  meal_breakfast: {
    kind: 'meal_breakfast',
    group: 'meals',
    route: 'food_vision',
    priority: 3,
    defaultEnabled: true,
    defaultTime: '08:30',
    mealSlot: 'breakfast',
    copy: {
      title: '🍳 Breakfast Time',
      body: 'Good morning! Log your breakfast to jumpstart your daily energy.',
    },
  },
  meal_lunch: {
    kind: 'meal_lunch',
    group: 'meals',
    route: 'food_vision',
    priority: 3,
    defaultEnabled: true,
    defaultTime: '13:00',
    mealSlot: 'lunch',
    copy: {
      title: '🥗 Fuel Your Afternoon',
      body: 'Midday meal? Snap a quick photo with Nomzo AI for effortless macro tracking.',
    },
  },
  meal_dinner: {
    kind: 'meal_dinner',
    group: 'meals',
    route: 'food_vision',
    priority: 3,
    defaultEnabled: true,
    defaultTime: '19:30',
    mealSlot: 'dinner',
    copy: {
      title: '🍽️ Dinner Time',
      body: 'Dinner is served. Wrap up your nutrition log to see your daily progress.',
    },
  },
  weight: {
    kind: 'weight',
    group: 'weight',
    route: 'weight',
    priority: 2.5,
    defaultEnabled: false,
    defaultTime: '07:30',
    copy: {
      title: '⚖️ Morning Weigh-In',
      body: 'Step on the scale for a quick, consistent check-in to track your long-term trend.',
    },
  },
  steps: {
    kind: 'steps',
    group: 'steps',
    route: 'today',
    priority: 2,
    defaultEnabled: true,
    fixedTime: '17:30',
    copy: {
      title: '🚶 Afternoon Movement Check',
      body: 'Keep your momentum going! Take a quick walk to stay on pace for your daily step goal.',
    },
    doneCopy: {
      title: '🎉 Step Goal Crushed!',
      body: "You've already hit your daily movement target. Fantastic job staying active today!",
    },
  },
  streak: {
    kind: 'streak',
    group: 'streak',
    route: 'today',
    priority: 4,
    defaultEnabled: true,
    fixedTime: '21:00',
    copy: {
      title: '🔥 Keep Your Streak Alive',
      body: "Don't let today slip away. Log your nutrition to protect your streak!",
    },
  },
  water: {
    kind: 'water',
    group: 'water',
    route: 'water',
    priority: 1,
    defaultEnabled: true,
    copy: {
      title: '💧 Stay Hydrated',
      body: 'Time for a fresh glass of water to keep your body energized.',
    },
  },
  workout: {
    kind: 'workout',
    group: 'workout',
    route: 'training',
    priority: 2.8,
    defaultEnabled: false,
    defaultTime: '18:00',
    copy: {
      title: '🏋️ Time to Train',
      body: 'Your planned workout is ready whenever you are.',
    },
  },
};

/** Planner order: meals first, then weight, steps, streak, water. */
export const REMINDER_KINDS = Object.keys(REMINDERS) as ReminderKind[];
export const MEAL_REMINDER_KINDS: ReminderKind[] = REMINDER_KINDS.filter(
  k => REMINDERS[k].group === 'meals'
);

export const reminderChannelId = (kind: ReminderKind): string =>
  REMINDER_CHANNELS[REMINDERS[kind].group].id;

export const groupDefaultEnabled = (group: ReminderGroup): boolean =>
  REMINDER_KINDS.map(k => REMINDERS[k]).find(d => d.group === group)?.defaultEnabled ?? true;

/** Every scheduled reminder id starts with this; the reconciler only touches such ids. */
export const REMINDER_ID_PREFIX = 'calori_';
export const REST_TIMER_ID_PREFIX = 'calori_rest_';

/** `calori_<kind>_<YYYY-MM-DD>` (water adds `_<slot>`): the format already scheduled on phones. */
export const reminderId = (kind: ReminderKind, dateStr: string, slot?: number): string =>
  `${REMINDER_ID_PREFIX}${kind}_${dateStr}${slot === undefined ? '' : `_${slot}`}`;

export const isReminderId = (id: string): boolean =>
  id.startsWith(REMINDER_ID_PREFIX) && !id.startsWith(REST_TIMER_ID_PREFIX);
