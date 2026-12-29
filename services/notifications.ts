import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Linking, NativeModules, Platform } from 'react-native';
import api from './api';
import i18n from '../i18n';
import * as Storage from '../utils/storage';
import {
    ReminderSeverity,
    SchedulableReminder,
    computeReminderTriggerDates,
    computeSchedulableReminderSlots,
    getReminderSlotNotificationId,
    isReminderNotificationForId,
    isReminderNotificationId,
} from '../utils/notificationSchedule';
import {
    PUSH_ANNOUNCEMENT_SOURCE,
    shouldPresentForegroundNotification,
} from '../utils/backgroundNotificationPayload';

export { shouldPresentForegroundNotification };

export const REMINDER_LEVEL_1_CHANNEL_ID = 'reminders-level-1';
export const REMINDER_LEVEL_2_CHANNEL_ID = 'reminders-level-2';
export const LEGACY_REMINDER_LEVEL_3_CHANNEL_ID = 'reminders-level-3';
export const REMINDER_LEVEL_3_CHANNEL_ID = 'reminders-level-3-v2';
export const REMINDER_STATUS_UPDATES_CHANNEL_ID = 'reminder-status-updates';
export const HIGH_REMINDER_COLOR = '#FF1744';
export const HIGH_REMINDER_VIBRATION_PATTERN = [0, 500, 200, 500, 200, 800];
export const LOCAL_REMINDER_SOURCE = 'local_reminder';

const REMINDER_CHANNEL_BY_SEVERITY: Readonly<Record<ReminderSeverity, string>> = {
    Low: REMINDER_LEVEL_1_CHANNEL_ID,
    Medium: REMINDER_LEVEL_2_CHANNEL_ID,
    High: REMINDER_LEVEL_3_CHANNEL_ID,
};

/** Maps a reminder severity tier to its Android notification channel ID. */
export function getReminderChannelId(severity: ReminderSeverity): string {
    return REMINDER_CHANNEL_BY_SEVERITY[severity] ?? REMINDER_LEVEL_1_CHANNEL_ID;
}

Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
        const shouldPresent = shouldPresentForegroundNotification(notification.request.content.data);
        return {
            shouldShowAlert: shouldPresent,
            shouldPlaySound: shouldPresent,
            shouldSetBadge: false,
            shouldShowBanner: shouldPresent,
            shouldShowList: shouldPresent,
        };
    },
});

export async function registerForPushNotificationsAsync() {
    let token;

    if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
            name: 'default',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#FF231F7C',
        });
        await ensureReminderNotificationChannelsAsync();
    }

    if (Platform.OS === 'android' || Device.isDevice) {
        const { status: existingStatus } = await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;
        if (existingStatus !== 'granted') {
            const { status } = await Notifications.requestPermissionsAsync();
            finalStatus = status;
        }
        if (finalStatus !== 'granted') {
            // alert('Failed to get push token for push notification!');
            console.log('Failed to get push token for push notification!');
            return;
        }

        // Get the token (use project ID if needed, but usually Expo handles it with just getExpoPushTokenAsync())
        // Note: If using EAS Build, projectId is required in app.json/app.config.js and usually picked up auto.
        // If not, we might need to pass it explicitly: { projectId: '...' }
        try {
            const tokenData = await Notifications.getExpoPushTokenAsync();
            token = tokenData.data;
            console.log('Expo Push Token:', token);
        } catch (e) {
            console.error("Error fetching push token", e);
        }
    } else {
        console.log('Must use physical device for Push Notifications');
    }

    if (token) {
        await sendTokenToBackend(token);
    }

    return token;
}

/** Ensures all per-severity Android reminder notification channels are configured. */
export async function ensureReminderNotificationChannelsAsync(): Promise<void> {
    if (Platform.OS !== 'android') return;

    const channels: Array<{ id: string; input: Notifications.NotificationChannelInput }> = [
        {
            id: REMINDER_LEVEL_1_CHANNEL_ID,
            input: {
                name: i18n.t('notifications.channelName'),
                importance: Notifications.AndroidImportance.DEFAULT,
                lightColor: '#1E6DAC',
            },
        },
        {
            id: REMINDER_LEVEL_2_CHANNEL_ID,
            input: {
                name: i18n.t('notifications.channelNameMedium'),
                importance: Notifications.AndroidImportance.HIGH,
                lightColor: '#1E6DAC',
            },
        },
        {
            id: REMINDER_LEVEL_3_CHANNEL_ID,
            input: {
                name: i18n.t('notifications.channelNameHigh'),
                importance: Notifications.AndroidImportance.MAX,
                vibrationPattern: HIGH_REMINDER_VIBRATION_PATTERN,
                enableVibrate: true,
                lightColor: HIGH_REMINDER_COLOR,
            },
        },
        {
            id: REMINDER_STATUS_UPDATES_CHANNEL_ID,
            input: {
                name: i18n.t('notifications.channelNameStatusUpdates'),
                importance: Notifications.AndroidImportance.DEFAULT,
                lightColor: '#1E6DAC',
            },
        },
    ];

    try {
        try {
            await Notifications.deleteNotificationChannelAsync(LEGACY_REMINDER_LEVEL_3_CHANNEL_ID);
        } catch {}
        for (const channel of channels) {
            await Notifications.setNotificationChannelAsync(channel.id, channel.input);
        }
    } catch (error) {
        console.error('Failed to configure reminder notification channels', error);
    }
}

export async function ensureReminderNotificationChannelAsync(): Promise<void> {
    await ensureReminderNotificationChannelsAsync();
}

/** Opens Android's Alarms & reminders settings screen (falls back to App Settings). */
export async function openExactAlarmSettingsAsync(): Promise<void> {
    if (Platform.OS !== 'android') return;

    try {
        await Linking.sendIntent('android.settings.REQUEST_SCHEDULE_EXACT_ALARM');
    } catch {
        try {
            await Linking.openSettings();
        } catch (error) {
            console.error('Failed to open Android alarm settings', error);
        }
    }
}

/** Opens Android's Battery Optimization settings list (falls back to App Settings). */
export async function openBatteryOptimizationSettingsAsync(): Promise<void> {
    if (Platform.OS !== 'android') return;

    try {
        await Linking.sendIntent('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS');
    } catch {
        try {
            await Linking.openSettings();
        } catch (error) {
            console.error('Failed to open Android battery optimization settings', error);
        }
    }
}

/** Schedules a +3s High-priority test notification on Android to verify sound and vibration. */
export async function sendTestHighReminderNotificationAsync(): Promise<boolean> {
    if (Platform.OS !== 'android') return false;

    try {
        if ((await Notifications.getPermissionsAsync()).status !== 'granted') {
            return false;
        }

        await ensureReminderNotificationChannelsAsync();

        await Notifications.scheduleNotificationAsync({
            content: {
                title: i18n.t('notifications.testAlertTitle'),
                body: i18n.t('notifications.testAlertBody'),
                sound: 'default',
                color: HIGH_REMINDER_COLOR,
                data: {
                    source: LOCAL_REMINDER_SOURCE,
                    severity: 'High',
                    isTest: true,
                },
            },
            trigger: {
                type: Notifications.SchedulableTriggerInputTypes.DATE,
                date: new Date(Date.now() + 3000),
                channelId: REMINDER_LEVEL_3_CHANNEL_ID,
            },
        });

        return true;
    } catch (error) {
        console.error('Failed to schedule test notification', error);
        return false;
    }
}

async function cancelMatchingScheduledNotificationsAsync(
    predicate: (identifier: string) => boolean,
): Promise<void> {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const notification of scheduled) {
        if (predicate(notification.identifier)) {
            await Notifications.cancelScheduledNotificationAsync(notification.identifier);
        }
    }
}

/** Schedules all upcoming severity-based notification slots for an incoming reminder. */
export async function scheduleReminderNotificationAsync(
    reminder: SchedulableReminder,
    now?: Date,
): Promise<string[]> {
    if (Platform.OS !== 'android') return [];

    try {
        const slots = computeSchedulableReminderSlots(reminder, now);
        if (slots.length === 0) {
            await cancelReminderNotificationAsync(reminder.id);
            return [];
        }

        if ((await Notifications.getPermissionsAsync()).status !== 'granted') return [];

        await ensureReminderNotificationChannelsAsync();
        await cancelReminderNotificationAsync(reminder.id);

        const channelId = getReminderChannelId(reminder.severity);
        const title = i18n.t('notifications.localTitle', { title: reminder.title });
        const body = reminder.description?.trim()
            ? reminder.description.trim()
            : i18n.t('notifications.localBodyDue', {
                  time: new Date(reminder.due_date).toLocaleString(),
              });

        const scheduledIds: string[] = [];
        for (const slot of slots) {
            const identifier = getReminderSlotNotificationId(reminder.id, slot.slotKey);
            const isOverdueSlot = slot.slotKey === 'overdue5m';
            const slotTitle = isOverdueSlot
                ? i18n.t('notifications.overdueTitle', { title: reminder.title })
                : title;
            const slotBody = isOverdueSlot
                ? reminder.description?.trim()
                    ? reminder.description.trim()
                    : i18n.t('notifications.overdueBody')
                : body;

            await Notifications.scheduleNotificationAsync({
                identifier,
                content: {
                    title: slotTitle,
                    body: slotBody,
                    sound: 'default',
                    ...(reminder.severity === 'High' ? { color: HIGH_REMINDER_COLOR } : {}),
                    data: {
                        reminderId: reminder.id,
                        source: LOCAL_REMINDER_SOURCE,
                        severity: reminder.severity,
                        slotKey: slot.slotKey,
                    },
                },
                trigger: {
                    type: Notifications.SchedulableTriggerInputTypes.DATE,
                    date: slot.triggerDate,
                    channelId,
                },
            });
            scheduledIds.push(identifier);
        }
        return scheduledIds;
    } catch (error) {
        console.error('Failed to schedule reminder notification', error);
        return [];
    }
}

export async function cancelReminderNotificationAsync(reminderId: number): Promise<void> {
    if (Platform.OS !== 'android') return;

    try {
        await cancelMatchingScheduledNotificationsAsync((identifier) =>
            isReminderNotificationForId(identifier, reminderId),
        );
    } catch (error) {
        console.error('Failed to cancel reminder notification', error);
    }
}

export async function cancelAllReminderNotificationsAsync(): Promise<void> {
    if (Platform.OS !== 'android') return;

    try {
        await Notifications.cancelAllScheduledNotificationsAsync();
        await cancelMatchingScheduledNotificationsAsync(isReminderNotificationId);
    } catch (error) {
        console.error('Failed to cancel reminder notifications', error);
    }
}

export async function syncReminderNotificationsFromListAsync(
    reminders: SchedulableReminder[],
    currentUserId: number,
): Promise<void> {
    if (Platform.OS !== 'android') return;

    try {
        const permissionStatus = await Notifications.getPermissionsAsync();
        if (permissionStatus.status !== 'granted') {
            await cancelAllReminderNotificationsAsync();
            return;
        }

        const now = new Date();
        const desiredIds = new Set<string>();
        const activeIncoming: SchedulableReminder[] = [];

        for (const reminder of reminders) {
            if (reminder.recipient_id !== currentUserId) {
                continue;
            }
            const slots = computeSchedulableReminderSlots(reminder, now);
            if (slots.length === 0) {
                continue;
            }
            activeIncoming.push(reminder);
            for (const slot of slots) {
                desiredIds.add(getReminderSlotNotificationId(reminder.id, slot.slotKey));
            }
        }

        await cancelMatchingScheduledNotificationsAsync(
            (identifier) => isReminderNotificationId(identifier) && !desiredIds.has(identifier),
        );

        for (const reminder of activeIncoming) {
            await scheduleReminderNotificationAsync(reminder, now);
        }
    } catch (error) {
        console.error('Failed to sync reminder notifications', error);
    }
}

export async function syncIncomingReminderNotificationsAsync(currentUserId: number): Promise<void> {
    if (Platform.OS !== 'android') return;

    try {
        const response = await api.get<SchedulableReminder[]>('/reminders/');
        await syncReminderNotificationsFromListAsync(response.data, currentUserId);
    } catch (error) {
        console.error('Failed to fetch reminders for notification sync', error);
    }
}

export async function handleIncomingPushNotificationAsync(
    notification: Notifications.Notification,
    currentUserId: number,
): Promise<void> {
    if (Platform.OS !== 'android') return;

    try {
        const data = notification.request.content.data;
        if (data?.source === LOCAL_REMINDER_SOURCE || data?.source === PUSH_ANNOUNCEMENT_SOURCE) {
            return;
        }

        if (
            data?.type === 'reminder_in_progress' ||
            data?.type === 'reminder_completed' ||
            (typeof data?.recipient_id === 'number' && data.recipient_id !== currentUserId)
        ) {
            return;
        }

        if (
            data?.type === 'reminder_deleted' &&
            typeof data?.reminderId === 'number' &&
            Number.isFinite(data.reminderId)
        ) {
            await cancelReminderNotificationAsync(data.reminderId);
            return;
        }

        if (
            data?.type === 'reminder_updated' &&
            data?.status === 'Completed' &&
            typeof data?.reminderId === 'number' &&
            Number.isFinite(data.reminderId)
        ) {
            await cancelReminderNotificationAsync(data.reminderId);
            return;
        }

        const severity = data?.severity;
        if (
            typeof data?.reminderId === 'number' &&
            typeof data?.title === 'string' &&
            typeof data?.due_date === 'string' &&
            (severity === 'Low' || severity === 'Medium' || severity === 'High')
        ) {
            await scheduleReminderNotificationAsync({
                id: data.reminderId,
                title: data.title,
                ...(typeof data.description === 'string' ? { description: data.description } : {}),
                due_date: data.due_date,
                severity,
                status: data?.status === 'InProgress' ? 'InProgress' : 'Created',
                creator_id: 0,
                recipient_id: currentUserId,
            });
        } else {
            await syncIncomingReminderNotificationsAsync(currentUserId);
        }
    } catch (error) {
        console.error('Failed to handle incoming reminder notification', error);
    }
}

async function sendTokenToBackend(token: string) {
    try {
        await api.put('/auth/me/device-token', { token, language: i18n.language });
        console.log('Device token updated on backend');
    } catch (error) {
        console.error('Failed to update device token on backend', error);
    }
}

export const EXACT_ALARM_PROMPTED_STORAGE_KEY = 'exact_alarm_prompted_v1';

/** Reads Android's real AlarmManager.canScheduleExactAlarms() via ExactAlarmModule. */
export async function canScheduleExactAlarmsAsync(): Promise<boolean> {
    if (Platform.OS !== 'android') return true;
    if (Number(Platform.Version) < 31) return true;

    try {
        const mod = NativeModules.ExactAlarmModule as
            | { canScheduleExactAlarms?: () => Promise<boolean> }
            | undefined;
        if (typeof mod?.canScheduleExactAlarms === 'function') {
            return Boolean(await mod.canScheduleExactAlarms());
        }
        return false;
    } catch {
        return false;
    }
}

/** Reads Android's PowerManager.isIgnoringBatteryOptimizations() via ExactAlarmModule (null if unavailable). */
export async function isIgnoringBatteryOptimizationsAsync(): Promise<boolean | null> {
    if (Platform.OS !== 'android') return null;

    try {
        const mod = NativeModules.ExactAlarmModule as
            | { isIgnoringBatteryOptimizations?: () => Promise<boolean> }
            | undefined;
        if (typeof mod?.isIgnoringBatteryOptimizations !== 'function') {
            return null;
        }
        return Boolean(await mod.isIgnoringBatteryOptimizations());
    } catch {
        return null;
    }
}

/** Returns true when the first-startup Android 12+ exact-alarm modal should appear. */
export async function shouldPromptExactAlarmAsync(): Promise<boolean> {
    if (Platform.OS !== 'android') return false;
    if (Number(Platform.Version) < 31) return false;

    try {
        const { status } = await Notifications.getPermissionsAsync();
        if (status !== 'granted') return false;

        const alreadyGranted = await canScheduleExactAlarmsAsync();
        if (alreadyGranted) return false;

        const prompted = await Storage.getItem(EXACT_ALARM_PROMPTED_STORAGE_KEY);
        return prompted !== '1';
    } catch {
        return false;
    }
}

export async function markExactAlarmPromptedAsync(): Promise<void> {
    try {
        await Storage.setItem(EXACT_ALARM_PROMPTED_STORAGE_KEY, '1');
    } catch (error) {
        console.error('Failed to persist exact alarm prompt state', error);
    }
}

