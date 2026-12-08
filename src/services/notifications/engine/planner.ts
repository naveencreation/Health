import { MealType } from '@/types';
import { NotificationSettings, PlannedNotification } from '../types';
import {
  MEAL_REMINDER_KINDS,
  REMINDERS,
  ReminderKind,
  reminderChannelId,
  reminderId,
} from '../registry';
import { toDateString } from '@/utils/dateUtils';

export interface PlannerInput {
  settings: NotificationSettings;
  now?: Date | number;
  loggedMealsToday?: Set<MealType> | MealType[];
  waterStats?: {
    currentMl: number;
    targetMl: number;
    lastLoggedAt?: number;
  };
  streakDays?: number;
  hasLoggedWeightToday?: boolean;
  hasLoggedActivityToday?: boolean;
  stepStats?: {
    currentSteps: number;
    targetSteps: number;
  };
  /** Optional 0=Sun..6=Sat weekdays for workout reminders; omit (undefined) for daily/rotation schedules. */
  scheduledTrainingWeekdays?: number[];
  /** Local `YYYY-MM-DD` the user skipped their workout for; no workout reminder that day. */
  skippedTrainingDate?: string;
}

export function isInsideQuietHours(date: Date, startStr: string, endStr: string): boolean {
  if (!startStr || !endStr) return false;
  const [startH, startM] = startStr.split(':').map(Number);
  const [endH, endM] = endStr.split(':').map(Number);

  if (isNaN(startH) || isNaN(startM) || isNaN(endH) || isNaN(endM)) {
    return false;
  }

  const timeMin = date.getHours() * 60 + date.getMinutes();
  const startMin = startH * 60 + startM;
  const endMin = endH * 60 + endM;

  if (startMin === endMin) {
    return false;
  }

  // Wraps past midnight (e.g., 22:00 to 07:00)
  if (startMin > endMin) {
    return timeMin >= startMin || timeMin < endMin;
  }

  // Same-day window (e.g., 01:00 to 06:00)
  return timeMin >= startMin && timeMin < endMin;
}

function parseTimeToDate(baseDate: Date, timeStr: string): Date {
  const [hours, minutes] = (timeStr || '12:00').split(':').map(Number);
  const result = new Date(baseDate);
  result.setHours(hours || 0, minutes || 0, 0, 0);
  return result;
}

export function planNotifications(input: PlannerInput): PlannedNotification[] {
  const { settings } = input;
  if (!settings.enabled) {
    return [];
  }

  const now = input.now instanceof Date ? input.now : new Date(input.now ?? Date.now());
  const nowMs = now.getTime();

  const loggedMealsSet = new Set<MealType>(
    Array.isArray(input.loggedMealsToday)
      ? input.loggedMealsToday
      : input.loggedMealsToday
        ? Array.from(input.loggedMealsToday)
        : []
  );

  const streakDays = typeof input.streakDays === 'number' ? input.streakDays : 0;
  const waterStats = input.waterStats;
  const waterGoalMet = Boolean(
    waterStats && waterStats.targetMl > 0 && waterStats.currentMl >= waterStats.targetMl
  );
  const lastWaterLoggedAt = waterStats?.lastLoggedAt;
  const { quietHours } = settings;

  const candidates: PlannedNotification[] = [];

  /** Builds one reminder from the registry; null when it is in the past or in quiet hours. */
  const build = (
    kind: ReminderKind,
    dateStr: string,
    fireAt: number,
    opts: { slot?: number; done?: boolean } = {}
  ): PlannedNotification | null => {
    if (fireAt <= nowMs || isInsideQuietHours(new Date(fireAt), quietHours.start, quietHours.end)) {
      return null;
    }
    const def = REMINDERS[kind];
    const copy = opts.done && def.doneCopy ? def.doneCopy : def.copy;
    return {
      id: reminderId(kind, dateStr, opts.slot),
      type: kind,
      fireAt,
      channelId: reminderChannelId(kind),
      title: copy.title,
      body: copy.body,
      data: {
        route: def.route,
        reminderType: kind,
        ...(def.mealSlot ? { mealSlot: def.mealSlot } : {}),
      },
    };
  };

  const push = (n: PlannedNotification | null) => {
    if (n) candidates.push(n);
  };

  // Horizon: meals, weight and steps 7 days; streak and water today and tomorrow
  for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
    const dayDate = new Date(now);
    dayDate.setDate(dayDate.getDate() + dayOffset);
    const dateStr = toDateString(dayDate);
    const isToday = dayOffset === 0;
    const at = (time: string) => parseTimeToDate(dayDate, time).getTime();

    if (settings.meals.enabled) {
      for (const kind of MEAL_REMINDER_KINDS) {
        const slot = REMINDERS[kind].mealSlot as 'breakfast' | 'lunch' | 'dinner';
        if (slot === 'breakfast' && settings.meals.skipsBreakfast) continue;
        if (isToday && loggedMealsSet.has(slot)) continue;
        push(build(kind, dateStr, at(settings.meals[slot])));
      }
    }

    if (settings.weight?.enabled && !(isToday && input.hasLoggedWeightToday)) {
      push(build('weight', dateStr, at(settings.weight.time || REMINDERS.weight.defaultTime)));
    }

    const isScheduledWorkoutDay =
      input.scheduledTrainingWeekdays === undefined ||
      input.scheduledTrainingWeekdays.includes(dayDate.getDay());

    if (
      settings.workout?.enabled &&
      isScheduledWorkoutDay &&
      input.skippedTrainingDate !== dateStr &&
      !(isToday && input.hasLoggedActivityToday)
    ) {
      push(build('workout', dateStr, at(settings.workout.time || REMINDERS.workout.defaultTime)));
    }

    if (settings.steps.enabled) {
      const stepStats = input.stepStats;
      const isGoalCrushed = Boolean(
        isToday &&
        stepStats &&
        stepStats.targetSteps > 0 &&
        stepStats.currentSteps >= stepStats.targetSteps
      );
      push(build('steps', dateStr, at(REMINDERS.steps.fixedTime), { done: isGoalCrushed }));
    }

    // Streak (today and tomorrow); nothing to protect at streakDays === 0
    if (settings.streak.enabled && dayOffset <= 1 && streakDays > 0) {
      // Mirrors computeStreak: any meal, water, weigh-in or workout today keeps the streak
      const loggedAnythingToday =
        isToday &&
        (loggedMealsSet.size > 0 ||
          (waterStats?.currentMl ?? 0) > 0 ||
          Boolean(input.hasLoggedWeightToday) ||
          Boolean(input.hasLoggedActivityToday));
      if (!loggedAnythingToday) {
        push(build('streak', dateStr, at(REMINDERS.streak.fixedTime)));
      }
    }

    // Water (today and tomorrow); dropped for today once the goal is met
    if (settings.water.enabled && dayOffset <= 1 && !(isToday && waterGoalMet)) {
      const intervalMs = (settings.water.intervalMinutes || 120) * 60 * 1000;

      // Check-in slots through waking hours (09:00 to 21:00), at most 8 per day
      let slotIndex = 0;
      let kept = 0;
      const waterEnd = at('21:00');
      for (let slotAt = at('09:00'); slotAt <= waterEnd && kept < 8; slotAt += intervalMs) {
        // Today's first reminder must be at least one interval after the last logged water
        const respectsLastLog =
          !isToday || !lastWaterLoggedAt || slotAt >= lastWaterLoggedAt + intervalMs;
        const n = respectsLastLog ? build('water', dateStr, slotAt, { slot: slotIndex }) : null;
        if (n) {
          candidates.push(n);
          kept++;
        }
        slotIndex++;
      }
    }
  }

  // Two reminders less than 30 min apart collide: the higher registry priority wins
  const sortedByPriority = [...candidates].sort((a, b) => {
    const pDiff = REMINDERS[b.type].priority - REMINDERS[a.type].priority;
    if (pDiff !== 0) return pDiff;
    return a.fireAt - b.fireAt;
  });

  const accepted: PlannedNotification[] = [];
  const COLLISION_WINDOW_MS = 30 * 60 * 1000;

  for (const candidate of sortedByPriority) {
    const hasCollision = accepted.some(
      existing => Math.abs(existing.fireAt - candidate.fireAt) < COLLISION_WINDOW_MS
    );
    if (!hasCollision) {
      accepted.push(candidate);
    }
  }

  // Hard cap of 60: iOS keeps at most 64 pending local notifications
  accepted.sort((a, b) => a.fireAt - b.fireAt);

  return accepted.length > 60 ? accepted.slice(0, 60) : accepted;
}
