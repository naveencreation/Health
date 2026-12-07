import { NotificationSettings } from './types';
import { REMINDERS, groupDefaultEnabled } from './registry';

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  version: 2,
  enabled: true,
  quietHours: {
    start: '22:00',
    end: '07:00',
  },
  meals: {
    enabled: groupDefaultEnabled('meals'),
    breakfast: REMINDERS.meal_breakfast.defaultTime,
    lunch: REMINDERS.meal_lunch.defaultTime,
    dinner: REMINDERS.meal_dinner.defaultTime,
    skipsBreakfast: false,
  },
  water: {
    enabled: groupDefaultEnabled('water'),
    intervalMinutes: 120,
  },
  steps: {
    enabled: groupDefaultEnabled('steps'),
  },
  streak: {
    enabled: groupDefaultEnabled('streak'),
  },
  weight: {
    enabled: groupDefaultEnabled('weight'),
    time: REMINDERS.weight.defaultTime,
  },
  workout: {
    enabled: groupDefaultEnabled('workout'),
    time: REMINDERS.workout.defaultTime,
  },
};
