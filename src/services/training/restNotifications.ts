import {
  cancelScheduledNotificationAsync,
  scheduleNotificationAsync,
  SchedulableTriggerInputTypes,
} from '@/services/notifications/expoNotifications';
import { REST_TIMER_CHANNEL, REST_TIMER_ID_PREFIX } from '@/services/notifications/registry';

let seqCounter = 0;
let lastWasCancel = false;

export function restNotificationId(sessionId: string): string {
  return `${REST_TIMER_ID_PREFIX}${sessionId}`;
}

export const RestNotificationService = {
  async scheduleRestEnd(args: {
    sessionId: string;
    restEndsAtMs: number;
    exerciseName: string;
    setLabel?: string;
    enabled: boolean;
  }): Promise<void> {
    const id = restNotificationId(args.sessionId);
    const mySeq = ++seqCounter;
    lastWasCancel = false;
    try {
      await cancelScheduledNotificationAsync(id).catch(() => {});
      if (!args.enabled || args.restEndsAtMs <= Date.now() + 1000) return;
      if (mySeq !== seqCounter) return;

      const scheduledId = await scheduleNotificationAsync({
        identifier: id,
        content: {
          title: 'Rest done',
          body: `${args.exerciseName}${args.setLabel ? ` · ${args.setLabel}` : ''} ready`,
          sound: 'default',
          data: {
            id,
            route: 'training',
            mode: 'rest_done',
            sessionId: args.sessionId,
          },
        },
        trigger: {
          type: SchedulableTriggerInputTypes.DATE,
          date: new Date(args.restEndsAtMs),
          channelId: REST_TIMER_CHANNEL.id,
        },
      });
      // A cancel (or newer schedule) landed while scheduling: this notification is stale
      // (a newer schedule reuses the same identifier and replaces it, so only a cancel needs undoing)
      if (mySeq !== seqCounter && lastWasCancel) {
        await cancelScheduledNotificationAsync(
          typeof scheduledId === 'string' ? scheduledId : id
        ).catch(() => {});
      }
    } catch {
      // Notifications are best-effort; foreground haptic & banner still work cleanly
    }
  },

  async cancelRestEnd(sessionId: string): Promise<void> {
    ++seqCounter;
    lastWasCancel = true;
    try {
      await cancelScheduledNotificationAsync(restNotificationId(sessionId));
    } catch {
      // Ignore if already dismissed or absent
    }
  },
};
