import { Platform } from 'react-native';
import {
  scheduleNotificationAsync,
  cancelAllScheduledNotificationsAsync,
  initializeNotifications,
  addNotificationResponseReceivedListener,
  getLastNotificationResponseAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  NotificationResponse,
  EventSubscription,
} from './expoNotifications';
import { setupNotificationChannels } from './channels';

export class NotificationService {
  private static isInitialized = false;

  /**
   * Initializes native notification subsystem: binds the foreground handler and registers
   * Android notification channels. Called once at app start.
   */
  public static async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      initializeNotifications();
      await setupNotificationChannels();
      this.isInitialized = true;
    } catch (error) {
      console.warn('[NotificationService] Initialization error:', error);
    }
  }

  public static async getPermissionStatus(): Promise<boolean> {
    try {
      const perms = await getPermissionsAsync();
      return perms?.status === 'granted';
    } catch {
      return false;
    }
  }

  /**
   * Asks for notification permission; true when granted. Never throws.
   */
  public static async requestPermission(): Promise<boolean> {
    try {
      // Android 13+ shows the prompt only once a channel exists
      await setupNotificationChannels();

      const existing = await getPermissionsAsync();
      let finalStatus = existing?.status;

      if (finalStatus !== 'granted') {
        const req = await requestPermissionsAsync({
          ios: {
            allowAlert: true,
            allowBadge: true,
            allowSound: true,
          },
        });
        finalStatus = req?.status;
      }

      return finalStatus === 'granted';
    } catch (error) {
      console.warn('[NotificationService] Permission request error:', error);
      return false;
    }
  }

  public static async scheduleNotification(options: {
    title: string;
    body: string;
    triggerSeconds?: number;
    channelId?: string;
    data?: Record<string, unknown>;
  }): Promise<string | null> {
    try {
      const id = await scheduleNotificationAsync({
        content: {
          title: options.title,
          body: options.body,
          sound: true,
          data: options.data,
          ...(Platform.OS === 'android' && options.channelId
            ? { channelId: options.channelId }
            : {}),
        },
        trigger: options.triggerSeconds
          ? {
              type: SchedulableTriggerInputTypes.TIME_INTERVAL,
              seconds: Math.max(1, options.triggerSeconds),
              repeats: false,
              ...(Platform.OS === 'android' && options.channelId
                ? { channelId: options.channelId }
                : {}),
            }
          : null,
      });

      return id;
    } catch (error) {
      console.warn('[NotificationService] Failed to schedule notification:', error);
      return null;
    }
  }

  public static async cancelAllScheduledNotifications(): Promise<void> {
    try {
      await cancelAllScheduledNotificationsAsync();
    } catch (error) {
      console.warn('[NotificationService] Failed to cancel scheduled notifications:', error);
    }
  }

  public static addResponseListener(
    listener: (response: NotificationResponse) => void
  ): EventSubscription {
    return addNotificationResponseReceivedListener(listener);
  }

  /** The notification tap that cold-launched the app, if any. */
  public static async getLaunchResponse(): Promise<NotificationResponse | null> {
    try {
      return await getLastNotificationResponseAsync();
    } catch {
      return null;
    }
  }
}
