const fs = require('fs');
const path = require('path');
const {
  AndroidConfig,
  withAndroidManifest,
  withDangerousMod,
} = require('@expo/config-plugins');

const PACKAGE_DIR = path.join(
  'app',
  'src',
  'main',
  'java',
  'com',
  'wlodek14a',
  'remindanyonefe'
);

const RECEIVER_NAME = '.ReminderNotificationsService';

const REMINDER_NOTIFICATIONS_SERVICE_KT = `package com.wlodek14a.remindanyonefe

import android.content.Context
import expo.modules.notifications.service.NotificationsService
import expo.modules.notifications.service.interfaces.PresentationDelegate

class ReminderNotificationsService : NotificationsService() {
    protected override fun getPresentationDelegate(context: Context): PresentationDelegate =
        ReminderPresentationDelegate(context)
}
`;

const REMINDER_PRESENTATION_DELEGATE_KT = `package com.wlodek14a.remindanyonefe

import android.content.Context
import android.os.Build
import androidx.core.app.NotificationCompat
import expo.modules.notifications.notifications.model.Notification
import expo.modules.notifications.notifications.model.NotificationBehaviorRecord
import expo.modules.notifications.service.delegates.ExpoPresentationDelegate

class ReminderPresentationDelegate(context: Context) : ExpoPresentationDelegate(context) {
    protected override suspend fun createNotification(
        notification: Notification,
        notificationBehavior: NotificationBehaviorRecord?
    ): android.app.Notification {
        val androidNotification = super.createNotification(notification, notificationBehavior)
        val isReminderChannel = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            androidNotification.channelId?.startsWith("reminders-level-") == true
        } else {
            false
        }
        val isLocalReminder =
            notification.notificationRequest.content.body?.optString("source") == "local_reminder"
        if (isReminderChannel || isLocalReminder) {
            androidNotification.category = NotificationCompat.CATEGORY_REMINDER
        }
        return androidNotification
    }
}
`;

const REMINDER_RECEIVER = {
  $: {
    'android:name': RECEIVER_NAME,
    'android:enabled': 'true',
    'android:exported': 'false',
  },
  'intent-filter': [
    {
      $: {
        'android:priority': '0',
      },
      action: [
        { $: { 'android:name': 'expo.modules.notifications.NOTIFICATION_EVENT' } },
        { $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } },
        { $: { 'android:name': 'android.intent.action.REBOOT' } },
        { $: { 'android:name': 'android.intent.action.QUICKBOOT_POWERON' } },
        { $: { 'android:name': 'com.htc.intent.action.QUICKBOOT_POWERON' } },
        { $: { 'android:name': 'android.intent.action.MY_PACKAGE_REPLACED' } },
      ],
    },
  ],
};

const withAndroidNotificationCategory = (config) => {
  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const targetDir = path.join(modConfig.modRequest.platformProjectRoot, PACKAGE_DIR);
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(
        path.join(targetDir, 'ReminderNotificationsService.kt'),
        REMINDER_NOTIFICATIONS_SERVICE_KT,
        'utf8'
      );
      fs.writeFileSync(
        path.join(targetDir, 'ReminderPresentationDelegate.kt'),
        REMINDER_PRESENTATION_DELEGATE_KT,
        'utf8'
      );
      return modConfig;
    },
  ]);

  config = withAndroidManifest(config, (modConfig) => {
    const mainApplication = AndroidConfig.Manifest.getMainApplicationOrThrow(modConfig.modResults);
    if (!Array.isArray(mainApplication.receiver)) {
      mainApplication.receiver = [];
    }
    const existingIndex = mainApplication.receiver.findIndex(
      (receiver) => receiver?.$?.['android:name'] === RECEIVER_NAME
    );
    if (existingIndex >= 0) {
      mainApplication.receiver[existingIndex] = REMINDER_RECEIVER;
    } else {
      mainApplication.receiver.push(REMINDER_RECEIVER);
    }
    return modConfig;
  });

  return config;
};

module.exports = withAndroidNotificationCategory;
