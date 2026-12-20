import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import api from './api';
import i18n from '../i18n';
import {
    SchedulableReminder,
    computeReminderTriggerDate,
    getReminderNotificationId,
    isReminderNotificationId,
} from '../utils/notificationSchedule';

export const REMINDER_LEVEL_1_CHANNEL_ID = 'reminders-level-1';
export const LOCAL_REMINDER_SOURCE = 'local_reminder';

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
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
        await ensureReminderNotificationChannelAsync();
    }

    if (Device.isDevice) {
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

export async function ensureReminderNotificationChannelAsync(): Promise<void> {
    if (Platform.OS !== 'android') return;

    try {
        await Notifications.setNotificationChannelAsync(REMINDER_LEVEL_1_CHANNEL_ID, {
            name: i18n.t('notifications.channelName'),
            importance: Notifications.AndroidImportance.DEFAULT,
            lightColor: '#1E6DAC',
        });
    } catch (error) {
        console.error('Failed to configure reminder notification channel', error);
    }
}

export async function scheduleReminderNotificationAsync(reminder: SchedulableReminder): Promise<string | null> {
    if (Platform.OS !== 'android') return null;

    try {
        if (reminder.status === 'Completed') return null;

        const triggerDate = computeReminderTriggerDate(reminder.due_date);
        if (!triggerDate) {
            await cancelReminderNotificationAsync(reminder.id);
            return null;
        }

        if ((await Notifications.getPermissionsAsync()).status !== 'granted') return null;

        await ensureReminderNotificationChannelAsync();
        const identifier = getReminderNotificationId(reminder.id);
        await Notifications.cancelScheduledNotificationAsync(identifier);
        await Notifications.scheduleNotificationAsync({
            identifier,
            content: {
                title: i18n.t('notifications.localTitle', { title: reminder.title }),
                body: reminder.description?.trim()
                    ? reminder.description.trim()
                    : i18n.t('notifications.localBodyDue', {
                          time: new Date(reminder.due_date).toLocaleString(),
                      }),
                sound: 'default',
                data: {
                    reminderId: reminder.id,
                    source: LOCAL_REMINDER_SOURCE,
                    severity: reminder.severity,
                },
            },
            trigger: {
                type: Notifications.SchedulableTriggerInputTypes.DATE,
                date: triggerDate,
                channelId: REMINDER_LEVEL_1_CHANNEL_ID,
            },
        });
        return identifier;
    } catch (error) {
        console.error('Failed to schedule reminder notification', error);
        return null;
    }
}

export async function cancelReminderNotificationAsync(reminderId: number): Promise<void> {
    if (Platform.OS !== 'android') return;

    try {
        await Notifications.cancelScheduledNotificationAsync(getReminderNotificationId(reminderId));
    } catch (error) {
        console.error('Failed to cancel reminder notification', error);
    }
}

export async function cancelAllReminderNotificationsAsync(): Promise<void> {
    if (Platform.OS !== 'android') return;

    try {
        const scheduled = await Notifications.getAllScheduledNotificationsAsync();
        for (const notification of scheduled) {
            if (isReminderNotificationId(notification.identifier)) {
                await Notifications.cancelScheduledNotificationAsync(notification.identifier);
            }
        }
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
        const activeIncoming = reminders.filter(
            (reminder) =>
                reminder.recipient_id === currentUserId &&
                reminder.status !== 'Completed' &&
                computeReminderTriggerDate(reminder.due_date) !== null,
        );
        const desiredIds = new Set(activeIncoming.map((reminder) => getReminderNotificationId(reminder.id)));
        const scheduled = await Notifications.getAllScheduledNotificationsAsync();

        for (const notification of scheduled) {
            if (isReminderNotificationId(notification.identifier) && !desiredIds.has(notification.identifier)) {
                await Notifications.cancelScheduledNotificationAsync(notification.identifier);
            }
        }

        for (const reminder of activeIncoming) {
            await scheduleReminderNotificationAsync(reminder);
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
        if (data?.source === LOCAL_REMINDER_SOURCE) return;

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
                status: 'Created',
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
        await api.put('/auth/me/device-token', { token });
        console.log('Device token updated on backend');
    } catch (error) {
        console.error('Failed to update device token on backend', error);
    }
}
