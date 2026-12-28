import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import i18n from '../i18n';
import {
  PUSH_ANNOUNCEMENT_SOURCE,
  parseBackgroundNotificationPayload,
} from '../utils/backgroundNotificationPayload';
import { emitRemindersRefresh } from '../utils/reminderEvents';
import * as Storage from '../utils/storage';
import api from './api';
import {
  HIGH_REMINDER_COLOR,
  cancelReminderNotificationAsync,
  ensureReminderNotificationChannelsAsync,
  getReminderChannelId,
  scheduleReminderNotificationAsync,
  syncIncomingReminderNotificationsAsync,
} from './notifications';

export const BACKGROUND_NOTIFICATION_TASK = 'REMIND_ANYONE_BACKGROUND_NOTIFICATION_TASK';

if (Platform.OS === 'android') {
  TaskManager.defineTask<Notifications.NotificationTaskPayload>(
    BACKGROUND_NOTIFICATION_TASK,
    async ({ data, error }) => {
      if (Platform.OS !== 'android') return;

      try {
        if (error || !data) {
          if (error) {
            console.error('Background notification task error:', error);
          }
          return;
        }

        const parsed = parseBackgroundNotificationPayload(data);

        switch (parsed.kind) {
          case 'ignore':
            return;

          case 'delete':
            await cancelReminderNotificationAsync(parsed.reminderId);
            emitRemindersRefresh();
            return;

          case 'refresh_only':
            emitRemindersRefresh();
            return;

          case 'upsert': {
            if (parsed.reminder.status === 'Completed') {
              await cancelReminderNotificationAsync(parsed.reminder.id);
              emitRemindersRefresh();
              return;
            }

            if (parsed.announce) {
              const { status } = await Notifications.getPermissionsAsync();
              if (status === 'granted') {
                await ensureReminderNotificationChannelsAsync();

                const isNudge = parsed.announceKind === 'nudge';
                const title = parsed.creatorUsername
                  ? i18n.t(isNudge ? 'notifications.nudgeTitle' : 'notifications.newReminderTitle', {
                      username: parsed.creatorUsername,
                    })
                  : i18n.t(
                      isNudge
                        ? 'notifications.nudgeTitleFallback'
                        : 'notifications.newReminderTitleFallback',
                    );
                const isHigh = parsed.reminder.severity === 'High';

                await Notifications.scheduleNotificationAsync({
                  content: {
                    title,
                    body: parsed.reminder.title,
                    sound: 'default',
                    ...(isHigh ? { color: HIGH_REMINDER_COLOR } : {}),
                    data: {
                      reminderId: parsed.reminder.id,
                      severity: parsed.reminder.severity,
                      source: PUSH_ANNOUNCEMENT_SOURCE,
                    },
                  },
                  trigger: { channelId: isHigh ? getReminderChannelId(parsed.reminder.severity) : 'default' },
                });
              }
            }

            await scheduleReminderNotificationAsync(parsed.reminder);
            emitRemindersRefresh();
            return;
          }

          case 'sync_fallback': {
            const token = await Storage.getItem('token');
            if (!token) return;

            const me = await api.get<{ id: number }>('/auth/me');
            await syncIncomingReminderNotificationsAsync(me.data.id);
            emitRemindersRefresh();
            return;
          }
        }
      } catch (taskError) {
        console.error('Failed to process background notification task:', taskError);
      }
    },
  );
}

export async function registerBackgroundNotificationTaskAsync(): Promise<void> {
  if (Platform.OS !== 'android') return;

  try {
    await Notifications.registerTaskAsync(BACKGROUND_NOTIFICATION_TASK);
  } catch (error) {
    console.error('Failed to register background notification task:', error);
  }
}
