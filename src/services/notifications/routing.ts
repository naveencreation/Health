/**
 * Notification tap routing: the `data` of a tapped notification becomes a typed target the app
 * navigates to. One entry per ReminderRoute, so a new route cannot be forgotten.
 */
import type { MealType } from '@/types';
import type { ReminderRoute } from './registry';

export type NotificationTarget =
  | { screen: 'foodVision'; mealSlot?: MealType }
  | { screen: 'water' }
  | { screen: 'weight' }
  | { screen: 'today' }
  | { screen: 'training'; mode?: 'rest_done' | 'start' };

const MEAL_SLOTS: readonly MealType[] = ['breakfast', 'lunch', 'snacks', 'dinner'];

const asMealSlot = (v: unknown): MealType | undefined =>
  MEAL_SLOTS.includes(v as MealType) ? (v as MealType) : undefined;

export const ROUTE_TARGETS: Record<
  ReminderRoute,
  (data: Record<string, unknown>) => NotificationTarget
> = {
  food_vision: data => ({ screen: 'foodVision', mealSlot: asMealSlot(data.mealSlot) }),
  water: () => ({ screen: 'water' }),
  weight: () => ({ screen: 'weight' }),
  today: () => ({ screen: 'today' }),
  training: data => ({
    screen: 'training',
    mode: data.mode === 'rest_done' ? 'rest_done' : 'start',
  }),
};

/** Null for notifications that carry no known route (ignored, not an error). */
export function resolveNotificationTarget(raw: unknown): NotificationTarget | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const route = data.route;
  if (typeof route !== 'string' || !Object.prototype.hasOwnProperty.call(ROUTE_TARGETS, route)) {
    return null;
  }
  return ROUTE_TARGETS[route as ReminderRoute](data);
}
