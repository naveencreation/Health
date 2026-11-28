/**
 * Safe adapter for expo-notifications. The only file that imports it.
 *
 * Deep-imports individual notification submodules to prevent Metro from evaluating
 * `expo-notifications/build/index.js` -> `DevicePushTokenAutoRegistration.fx.js`.
 * In Expo SDK 53+, `DevicePushTokenAutoRegistration.fx` unconditionally invokes
 * `warnOfExpoGoPushUsage()`, which throws an uncaught fatal exception on Android inside
 * the Expo Go client even when an application only uses local notifications.
 *
 * Platform no-ops live here too: on web every call resolves to an empty result, and Android
 * channels are skipped off Android and in Expo Go. Callers do not need their own guards.
 */
import { Platform } from 'react-native';
import { isRunningInExpoGo } from 'expo';
import { scheduleNotificationAsync as rawSchedule } from 'expo-notifications/build/scheduleNotificationAsync';
import { cancelScheduledNotificationAsync as rawCancel } from 'expo-notifications/build/cancelScheduledNotificationAsync';
import { cancelAllScheduledNotificationsAsync as rawCancelAll } from 'expo-notifications/build/cancelAllScheduledNotificationsAsync';
import { getAllScheduledNotificationsAsync as rawGetAll } from 'expo-notifications/build/getAllScheduledNotificationsAsync';
import { setNotificationHandler } from 'expo-notifications/build/NotificationsHandler';
import {
  addNotificationResponseReceivedListener as rawAddResponseListener,
  getLastNotificationResponseAsync as rawGetLastResponse,
} from 'expo-notifications/build/NotificationsEmitter';
import { setNotificationChannelAsync as rawSetChannel } from 'expo-notifications/build/setNotificationChannelAsync';
import { AndroidImportance } from 'expo-notifications/build/NotificationChannelManager.types';
import {
  getPermissionsAsync as rawGetPermissions,
  requestPermissionsAsync as rawRequestPermissions,
} from 'expo-notifications/build/NotificationPermissions';
import type {
  NotificationRequest,
  NotificationRequestInput,
  NotificationResponse,
  EventSubscription,
} from 'expo-notifications/build/Notifications.types';
import { SchedulableTriggerInputTypes } from 'expo-notifications/build/Notifications.types';

export {
  AndroidImportance,
  SchedulableTriggerInputTypes,
  type NotificationRequest,
  type NotificationResponse,
  type EventSubscription,
};

const isWeb = () => Platform.OS === 'web';

let handlerInstalled = false;

/** Shows reminders while the app is open. Call once at app start; later calls do nothing. */
export function initializeNotifications(): void {
  if (isWeb() || handlerInstalled) return;
  handlerInstalled = true;
  setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

/** The id of the scheduled notification, or null on web. */
export async function scheduleNotificationAsync(
  request: NotificationRequestInput
): Promise<string | null> {
  return isWeb() ? null : rawSchedule(request);
}

export async function cancelScheduledNotificationAsync(identifier: string): Promise<void> {
  if (!isWeb()) await rawCancel(identifier);
}

export async function cancelAllScheduledNotificationsAsync(): Promise<void> {
  if (!isWeb()) await rawCancelAll();
}

export async function getAllScheduledNotificationsAsync(): Promise<NotificationRequest[]> {
  return isWeb() ? [] : rawGetAll();
}

/** Android only, and not in Expo Go (its native client strips the channels provider). */
export async function setNotificationChannelAsync(
  ...args: Parameters<typeof rawSetChannel>
): Promise<void> {
  if (Platform.OS !== 'android' || isRunningInExpoGo()) return;
  await rawSetChannel(...args);
}

/** Web reports 'denied' since no local reminder can fire there. */
export async function getPermissionsAsync(): Promise<{ status: string }> {
  return isWeb() ? { status: 'denied' } : rawGetPermissions();
}

export async function requestPermissionsAsync(
  ...args: Parameters<typeof rawRequestPermissions>
): Promise<{ status: string }> {
  return isWeb() ? { status: 'denied' } : rawRequestPermissions(...args);
}

export function addNotificationResponseReceivedListener(
  listener: (response: NotificationResponse) => void
): EventSubscription {
  return isWeb() ? { remove: () => {} } : rawAddResponseListener(listener);
}

export async function getLastNotificationResponseAsync(): Promise<NotificationResponse | null> {
  return isWeb() ? null : rawGetLastResponse();
}
