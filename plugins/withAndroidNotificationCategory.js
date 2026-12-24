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

const LAYOUT_DIR = path.join('app', 'src', 'main', 'res', 'layout');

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
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.os.Build
import android.text.SpannableString
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.text.style.StyleSpan
import android.view.View
import android.widget.RemoteViews
import androidx.annotation.RequiresApi
import androidx.core.app.NotificationCompat
import expo.modules.notifications.notifications.model.Notification
import expo.modules.notifications.notifications.model.NotificationBehaviorRecord
import expo.modules.notifications.service.delegates.ExpoPresentationDelegate

class ReminderPresentationDelegate(context: Context) : ExpoPresentationDelegate(context) {
    companion object {
        private const val NEON_RED = 0xFFFF1744.toInt()
        private const val NEON_RED_GLOW = 0x44FF1744
        private const val BADGE_SIZE_PX = 128
    }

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
        val body = notification.notificationRequest.content.body
        val isLocalReminder = body?.optString("source") == "local_reminder"
        if (isReminderChannel || isLocalReminder) {
            androidNotification.category = NotificationCompat.CATEGORY_REMINDER
        }

        val isHighSeverity =
            (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                androidNotification.channelId == "reminders-level-3-v2") ||
                body?.optString("severity") == "High"

        if (isHighSeverity) {
            androidNotification.category = NotificationCompat.CATEGORY_REMINDER
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                return applyHighSeverityStyling(notification, androidNotification)
            }
        }
        return androidNotification
    }

    @RequiresApi(Build.VERSION_CODES.N)
    private fun applyHighSeverityStyling(
        notification: Notification,
        androidNotification: android.app.Notification
    ): android.app.Notification {
        return try {
            val builder = android.app.Notification.Builder.recoverBuilder(context, androidNotification)
            builder.setCategory(NotificationCompat.CATEGORY_REMINDER)
            builder.setColor(NEON_RED)

            val rawTitle = notification.notificationRequest.content.title ?: ""
            val rawBody = notification.notificationRequest.content.text ?: ""

            // Layer 1: Neon Red Bold Title (visible even in Samsung Brief pop-ups)
            val redTitle = SpannableString(rawTitle).apply {
                if (isNotEmpty()) {
                    setSpan(ForegroundColorSpan(NEON_RED), 0, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                    setSpan(StyleSpan(Typeface.BOLD), 0, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                }
            }
            builder.setContentTitle(redTitle)

            // Layer 2: Neon Red Circular '!' Alert Badge largeIcon
            builder.setLargeIcon(createHighSeverityBadgeBitmap())

            // Layer 3: 4dp Neon Red Left Accent Bar via DecoratedCustomViewStyle
            val collapsedViews = createCustomRemoteViews(R.layout.notification_high_reminder, rawTitle, rawBody)
            val expandedViews = createCustomRemoteViews(R.layout.notification_high_reminder_expanded, rawTitle, rawBody)
            builder.setStyle(android.app.Notification.DecoratedCustomViewStyle())
            builder.setCustomContentView(collapsedViews)
            builder.setCustomBigContentView(expandedViews)

            builder.build()
        } catch (_: Throwable) {
            androidNotification
        }
    }

    private fun createCustomRemoteViews(
        layoutResId: Int,
        rawTitle: String,
        rawBody: String
    ): RemoteViews {
        return RemoteViews(context.packageName, layoutResId).apply {
            setTextViewText(R.id.high_notification_title, rawTitle)
            setTextViewText(R.id.high_notification_body, rawBody)
            setViewVisibility(
                R.id.high_notification_body,
                if (rawBody.isEmpty()) View.GONE else View.VISIBLE
            )
        }
    }

    private fun createHighSeverityBadgeBitmap(): Bitmap {
        val bitmap = Bitmap.createBitmap(BADGE_SIZE_PX, BADGE_SIZE_PX, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val center = BADGE_SIZE_PX / 2f
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.FILL
        }

        // Outer translucent neon glow ring
        paint.color = NEON_RED_GLOW
        canvas.drawCircle(center, center, 62f, paint)

        // Inner vivid neon-red solid circle
        paint.color = NEON_RED
        canvas.drawCircle(center, center, 54f, paint)

        // Crisp bold white exclamation mark ('!') drawn geometrically
        paint.color = Color.WHITE
        canvas.drawRoundRect(57f, 31f, 71f, 75f, 7f, 7f, paint)
        canvas.drawCircle(center, 91f, 7f, paint)

        return bitmap
    }
}
`;

const buildHighNotificationLayoutXml = (bodyMaxLines) => `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:orientation="horizontal">

    <FrameLayout
        android:layout_width="4dp"
        android:layout_height="match_parent"
        android:background="#FF1744" />

    <LinearLayout
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_weight="1"
        android:orientation="vertical"
        android:paddingStart="10dp">

        <TextView
            android:id="@+id/high_notification_title"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:ellipsize="end"
            android:maxLines="1"
            android:textColor="#FF1744"
            android:textSize="14sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/high_notification_body"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="2dp"
            android:ellipsize="end"
            android:maxLines="${bodyMaxLines}"
            android:textColor="?android:attr/textColorSecondary"
            android:textSize="13sp" />
    </LinearLayout>
</LinearLayout>
`;

const NOTIFICATION_HIGH_REMINDER_XML = buildHighNotificationLayoutXml(1);
const NOTIFICATION_HIGH_REMINDER_EXPANDED_XML = buildHighNotificationLayoutXml(6);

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

      const layoutDir = path.join(modConfig.modRequest.platformProjectRoot, LAYOUT_DIR);
      fs.mkdirSync(layoutDir, { recursive: true });
      fs.writeFileSync(
        path.join(layoutDir, 'notification_high_reminder.xml'),
        NOTIFICATION_HIGH_REMINDER_XML,
        'utf8'
      );
      fs.writeFileSync(
        path.join(layoutDir, 'notification_high_reminder_expanded.xml'),
        NOTIFICATION_HIGH_REMINDER_EXPANDED_XML,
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
