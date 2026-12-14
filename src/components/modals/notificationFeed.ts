import { useMemo, useSyncExternalStore } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { effectiveWaterMl } from '@/services/domain/hydration';
import { resolveGoals } from '@/services/domain/goals';
import { Colors } from '@/theme/colors';
import { useGoals, useAuth, useDailyLog } from '@/context';
import { fmtInt } from '@/utils/format';
import type { ActiveModal } from '@/navigation/types';

export interface NotificationItem {
  id: string;
  type: 'streak' | 'water' | 'calorie' | 'step';
  title: string;
  description: string;
  timeAgo: string;
  isUnread: boolean;
  accentColor: string;
  tintColor: string;
  iconName: keyof typeof Ionicons.glyphMap;
  /** Where tapping the card goes; null closes the sheet. Same targets as a tapped reminder. */
  target: ActiveModal | null;
}

// Only what the user read or cleared is remembered (by id), shared by the bell badge and the sheet,
// so new items still appear after the data changes. It belongs to one account and one day:
// a different uid or a new local date starts empty.
interface FeedState {
  scope: string;
  read: ReadonlySet<string>;
  cleared: ReadonlySet<string>;
}
const EMPTY: ReadonlySet<string> = new Set();
let feedState: FeedState = { scope: '', read: EMPTY, cleared: EMPTY };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const getState = () => feedState;

/** Test helper: forget what was read or cleared. */
export function resetNotificationFeed() {
  feedState = { scope: '', read: EMPTY, cleared: EMPTY };
  emit();
}

/** The in-app notification feed, derived from live data, with its read and cleared state. */
export function useNotificationFeed() {
  const { userGoals } = useGoals();
  const { currentUser } = useAuth();
  const { currentLog, remainingCalories, todayStr } = useDailyLog();
  const scope = `${currentUser?.id ?? 'guest'}|${todayStr}`;
  const state = useSyncExternalStore(subscribe, getState, getState);
  const read = state.scope === scope ? state.read : EMPTY;
  const cleared = state.scope === scope ? state.cleared : EMPTY;

  const firstName = (currentUser?.name || userGoals.name || 'there').split(' ')[0];

  const dynamicNotifications = useMemo((): NotificationItem[] => {
    const notifs: NotificationItem[] = [];

    // Streak notification: only show if user has a meaningful streak
    const streak = userGoals.streakDays || 0;
    if (streak >= 3) {
      notifs.push({
        id: 'n_streak',
        type: 'streak',
        title: `${streak}-day streak`,
        description: `Outstanding discipline, ${firstName}! You have logged your meals for ${streak} days straight. Keep going!`,
        timeAgo: 'Today',
        isUnread: true,
        accentColor: Colors.warningDark,
        tintColor: Colors.warningLight,
        iconName: 'flame',
        target: { type: 'foodLog' },
      });
    }

    const waterMl = effectiveWaterMl(currentLog);
    const waterGoal = resolveGoals(userGoals).waterGoalMl;
    if (waterMl < waterGoal) {
      const pct = Math.round((waterMl / waterGoal) * 100);
      notifs.push({
        id: 'n_water',
        type: 'water',
        title: 'Hydration check-in',
        description: `You're at ${fmtInt(waterMl)} mL of your ${fmtInt(waterGoal)} mL target (${pct}%). Tap to log a drink.`,
        timeAgo: 'Now',
        isUnread: waterMl === 0,
        accentColor: Colors.water,
        tintColor: Colors.waterLight,
        iconName: 'water',
        target: { type: 'waterTracker' },
      });
    } else {
      notifs.push({
        id: 'n_water_done',
        type: 'water',
        title: 'Hydration goal hit',
        description: `Amazing, ${firstName}! You've reached your ${fmtInt(waterGoal)} mL water goal for today.`,
        timeAgo: 'Today',
        isUnread: false,
        accentColor: Colors.water,
        tintColor: Colors.waterLight,
        iconName: 'water',
        target: { type: 'waterTracker' },
      });
    }

    const budget = resolveGoals(userGoals).dailyCalorieBudget;
    if (remainingCalories > 0 && remainingCalories < budget) {
      notifs.push({
        id: 'n_cals',
        type: 'calorie',
        title: 'Calorie budget update',
        description: `${fmtInt(remainingCalories)} kcal left today, out of your ${fmtInt(budget)} kcal budget. Tap to log a meal.`,
        timeAgo: 'Today',
        isUnread: false,
        accentColor: Colors.caloriesDark,
        tintColor: Colors.caloriesLight,
        iconName: 'pie-chart',
        target: { type: 'foodLog' },
      });
    } else if (remainingCalories <= 0) {
      notifs.push({
        id: 'n_cals_over',
        type: 'calorie',
        title: 'Calorie budget reached',
        description: `You've hit your ${fmtInt(budget)} kcal budget for today. Light snacks like fruits or salads are a safe choice now.`,
        timeAgo: 'Today',
        isUnread: true,
        accentColor: Colors.caloriesDark,
        tintColor: Colors.caloriesLight,
        iconName: 'pie-chart',
        target: null,
      });
    }

    const steps = currentLog.steps || 0;
    const stepGoal = resolveGoals(userGoals).stepGoal;
    if (steps > 0 && steps < stepGoal) {
      const stepsLeft = stepGoal - steps;
      notifs.push({
        id: 'n_steps',
        type: 'step',
        title: 'Step goal progress',
        description: `You've reached ${fmtInt(steps)} steps today. Just ${fmtInt(stepsLeft)} more to hit your ${fmtInt(stepGoal)} step goal!`,
        timeAgo: 'Today',
        isUnread: false,
        accentColor: Colors.steps,
        tintColor: Colors.stepsLight,
        iconName: 'footsteps',
        target: { type: 'stepTracker' },
      });
    } else if (steps >= stepGoal) {
      notifs.push({
        id: 'n_steps_done',
        type: 'step',
        title: 'Step goal achieved',
        description: `Incredible, ${firstName}! You've hit ${fmtInt(steps)} steps today, so your ${fmtInt(stepGoal)} step goal is done.`,
        timeAgo: 'Today',
        isUnread: true,
        accentColor: Colors.steps,
        tintColor: Colors.stepsLight,
        iconName: 'footsteps',
        target: { type: 'stepTracker' },
      });
    }

    return notifs;
  }, [firstName, userGoals, currentLog, remainingCalories]);

  const notifications = useMemo(
    () =>
      dynamicNotifications
        .filter(n => !cleared.has(n.id))
        .map(n => (read.has(n.id) ? { ...n, isUnread: false } : n)),
    [dynamicNotifications, read, cleared]
  );

  const markAllAsRead = () => {
    const base = feedState.scope === scope ? feedState : { scope, read: EMPTY, cleared: EMPTY };
    feedState = { ...base, read: new Set(dynamicNotifications.map(n => n.id)) };
    emit();
  };

  const clearAll = () => {
    const base = feedState.scope === scope ? feedState : { scope, read: EMPTY, cleared: EMPTY };
    feedState = { ...base, cleared: new Set(dynamicNotifications.map(n => n.id)) };
    emit();
  };

  const unreadCount = notifications.filter(n => n.isUnread).length;
  return { notifications, unreadCount, markAllAsRead, clearAll };
}
