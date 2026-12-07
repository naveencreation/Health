import { setNotificationChannelAsync, AndroidImportance } from './expoNotifications';
import { REMINDER_CHANNELS, REST_TIMER_CHANNEL, type ReminderGroup } from './registry';

/** Per-channel text and behaviour; ids and light colours come from the registry. */
const CHANNEL_META: Record<
  ReminderGroup,
  {
    name: string;
    description: string;
    importance: AndroidImportance;
    vibrationPattern: number[];
  }
> = {
  meals: {
    name: 'Meal Reminders',
    description: 'Timely reminders to log breakfast, lunch, and dinner.',
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
  },
  water: {
    name: 'Hydration Reminders',
    description: 'Gentle hydration check-ins to help hit your daily water target.',
    importance: AndroidImportance.DEFAULT,
    vibrationPattern: [0, 200],
  },
  streak: {
    name: 'Streak Protection',
    description: 'Evening alerts when your logging streak is at risk.',
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 300, 150, 300],
  },
  steps: {
    name: 'Activity & Movement Reminders',
    description: 'Afternoon step progress checks to keep you on pace.',
    importance: AndroidImportance.DEFAULT,
    vibrationPattern: [0, 200],
  },
  weight: {
    name: 'Weigh-In Reminders',
    description: 'Morning reminders to log your weight.',
    importance: AndroidImportance.DEFAULT,
    vibrationPattern: [0, 200],
  },
  workout: {
    name: 'Workout Reminders',
    description: 'Scheduled daily alerts to start your planned workout.',
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 150, 250],
  },
};

/** Registers the Android channels. The adapter makes it a no-op off Android and in Expo Go. */
export async function setupNotificationChannels(): Promise<void> {
  try {
    for (const group of Object.keys(CHANNEL_META) as ReminderGroup[]) {
      const { id, lightColor } = REMINDER_CHANNELS[group];
      await setNotificationChannelAsync(id, { ...CHANNEL_META[group], lightColor });
    }
    await setNotificationChannelAsync(REST_TIMER_CHANNEL.id, {
      name: 'Rest Timer Alerts',
      description: 'Sounds when an active workout rest interval completes.',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 220, 140, 220],
      lightColor: REST_TIMER_CHANNEL.lightColor,
    });
  } catch (error) {
    console.warn('[NotificationChannels] Failed to configure Android channels:', error);
  }
}
