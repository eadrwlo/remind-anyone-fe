# Feature Spec: High-Priority Android Notification Escalation

## Metadata

- **Feature ID:** `FEAT-012`
- **Status:** `Approved`
- **Owner:** `Frontend (Android)`
- **Last Updated:** `2026-12-24`
- **Builds On:** `FEAT-006` ([`006-android-local-notification-scheduling.md`](./006-android-local-notification-scheduling.md)), `FEAT-007` ([`007-android-background-push-notification-scheduling.md`](./007-android-background-push-notification-scheduling.md)), `FEAT-008` ([`008-severity-based-notification-cadence.md`](./008-severity-based-notification-cadence.md)), `FEAT-011` ([`011-android-exact-alarm-reliability.md`](./011-android-exact-alarm-reliability.md))
- **Related Specs:** [`002-reminders-and-notifications.md`](./002-reminders-and-notifications.md), [`013-notification-reliability-and-alarm-future.md`](./013-notification-reliability-and-alarm-future.md), [`CONSTITUTION.md`](../CONSTITUTION.md), [`STYLE-RULES.md`](../../STYLE-RULES.md)
- **Technical Plan & Alternatives:** [`plans/012-high-priority-notification-escalation.md`](../../plans/012-high-priority-notification-escalation.md)

---

## Goal & Non-Goals

### Goal
Make **`High`-severity** Android reminder notifications unmistakably noticeable — clearly differentiated from `Low` and `Medium` reminders — by upgrading their sound, audio routing, vibration, and (optionally) persistence/interactivity, without regressing `Low`/`Medium` behavior or breaking Web/iOS compatibility.

### Problem Statement
Under `FEAT-008`, `High`-severity reminders already fire on a dense cadence (`24h, 12h, 1h, 10m, 5m, 1m, 0m`) on channel `reminders-level-3` (`AndroidImportance.MAX`). However, on real Android devices:
- The channel uses the default ~0.5s system notification ding (`USAGE_NOTIFICATION`), which is easy to miss and **completely silent** when the phone is in Vibrate or Notification-Mute mode.
- The vibration pattern `[0, 250, 250, 250]` is very short (~0.75s total).
- Notifications are trivially swiped away without completing or snoozing the reminder.

### Non-Goals
- No changes to `Low` (`reminders-level-1`) or `Medium` (`reminders-level-2`) notification cadence, channels, or sound behavior.
- No device contacts access (`READ_CONTACTS` remains strictly prohibited per `CONSTITUTION.md`).
- No backend schema/API changes (`remind-anyone-be-fastapi`) unless a 4th severity tier is explicitly chosen later (recommended scope keeps the existing `'Low' | 'Medium' | 'High'` enum).
- No iOS Critical Alerts entitlement (Apple special-approval process) or Web audio alarms; non-Android platforms continue to safely no-op.

---

## Comparison: `Low` vs `Medium` vs `High` (Current & Proposed Options)

| Dimension | `Low` (Existing) | `Medium` (Existing) | `High` (Current `FEAT-008`) | `High` — **Option A** *(Recommended)* | `High` — **Option B** *(Sticky + Actions)* | `High` — **Option C** *(Full-Screen Alarm)* |
| --- | --- | --- | --- | --- | --- | --- |
| **Cadence Slots** | Single (`24h`, `1h`, or `0m`) | 5 slots (`24h, 6h, 1h, 15m, 0m`) | 7 slots (`24h, 12h, 1h, 10m, 5m, 1m, 0m`) | Same 7 slots | Same 7 slots (+ optional `+5m` snooze) | Same 7 slots (full-screen on `0m` or all urgent slots) |
| **Android Channel** | `reminders-level-1` | `reminders-level-2` | `reminders-level-3` | `reminders-level-3-v2` *(replaces legacy)* | `reminders-level-3-v2` *(replaces legacy)* | `reminders-alarm-v1` (Notifee/native) |
| **Importance** | `DEFAULT` (shade, no pop-up) | `HIGH` (heads-up banner) | `MAX` (heads-up banner) | `MAX` (heads-up banner) | `MAX` (heads-up banner) | `MAX` + `FullScreenIntent` |
| **Audio Stream** | Notification (`USAGE_NOTIFICATION`) | Notification (`USAGE_NOTIFICATION`) | Notification (`USAGE_NOTIFICATION`) | **Alarm (`USAGE_ALARM`)** | **Alarm (`USAGE_ALARM`)** | **Alarm (`USAGE_ALARM`)** |
| **Android `Notification.category`** | `null` *(unset)* | `null` *(unset)* | `null` *(unset)* | `null` *(unset — `expo-notifications` default)* | `null` *(unset — `expo-notifications` default)* | **`CATEGORY_ALARM`** (`"alarm"`) |
| **Sound** | System default (~0.5s ding) | System default (~0.5s ding) | System default (~0.5s ding) | **Custom bundled 6–8s urgent chime** | **Custom bundled 6–8s urgent chime** | **Continuous looping alarm until dismissed** |
| **Rings in Vibrate / Mute?** | No (silent/vibrate only) | No (silent/vibrate only) | No (silent/vibrate only) | **Yes** (uses Alarm volume) | **Yes** (uses Alarm volume) | **Yes** (uses Alarm volume) |
| **Vibration** | Default short buzz | Default short buzz | Short `[0, 250, 250, 250]` | **Heavy `[0, 500, 200, 500, 200, 800]`** | **Heavy `[0, 500, 200, 500, 200, 800]`** | **Continuous looping vibration** |
| **Lock Screen** | System default (`PRIVATE`) | System default (`PRIVATE`) | System default (`PRIVATE`) | **`PUBLIC`** (visible on lock screen) | **`PUBLIC`** + action buttons | **Wakes screen** with full-screen UI |
| **Bypass DND** | No | No | No | Requested (`bypassDnd: true`)* | Requested (`bypassDnd: true`)* | Requested (`bypassDnd: true`)* |
| **Dismissible by Swipe?** | Yes | Yes | Yes | Yes | **No (`sticky: true`)** — act via Complete/Snooze | **No** — must Dismiss/Complete/Snooze |
| **Quick Actions** | Tap to open app | Tap to open app | Tap to open app | Tap to open app | **Mark Done** & **Snooze 5 min** | Full-screen **Complete** & **Snooze 5 min** |
| **New Native Deps / Permissions** | None | None | None | **None** (pure `expo-notifications` plugin) | **None** (pure `expo-notifications` plugin) | `@notifee/react-native` or custom Kotlin + `USE_FULL_SCREEN_INTENT` |
| **Google Play Policy Risk** | None | None | None | **None** | **None** | **High** (Android 14+ Play Console declaration required) |
| **Demo Video** | [`00-baseline-low-medium.mp4`](../../docs/demos/012-high-priority-notification-escalation/00-baseline-low-medium.mp4) | [`00-baseline-low-medium.mp4`](../../docs/demos/012-high-priority-notification-escalation/00-baseline-low-medium.mp4) | — | [`01-option-a-alarm-sound.mp4`](../../docs/demos/012-high-priority-notification-escalation/01-option-a-alarm-sound.mp4) | [`02-option-b-sticky-actions.mp4`](../../docs/demos/012-high-priority-notification-escalation/02-option-b-sticky-actions.mp4) | [`03-option-c-fullscreen-alarm.mp4`](../../docs/demos/012-high-priority-notification-escalation/03-option-c-fullscreen-alarm.mp4) |

*\*Note on `bypassDnd`: On Android, `bypassDnd: true` marks the channel as requesting Do Not Disturb override; Android still requires user permission in system Settings for non-system apps to actually bypass active DND.*

### Baseline Defaults & Android `Notification.category` Notes

Verified against `services/notifications.ts` and `expo-notifications` (`~0.32.16` — `ExpoNotificationBuilder.kt`, `AndroidXNotificationsChannelManager.java`):

- **`Notification.category = null` (unset) across all current tiers:** `expo-notifications` never calls `NotificationCompat.Builder.setCategory(...)` and exposes no JS API for it. As a result, all baseline notifications (`Low`, `Medium`, `High`) are posted as uncategorized generic alerts, which causes:
  1. **Blocked by Do Not Disturb (DND):** Silenced under DND even when Android's default *"Alarms can interrupt"* (ON by default on stock Android & Samsung One UI) or *"Reminders"* exceptions are enabled — unless the user manually grants per-channel DND override in Android Settings.
  2. **Standard ranking:** Ranked below `CATEGORY_ALARM`, `CATEGORY_CALL`, and `CATEGORY_REMINDER` in the notification shade, lock screen, Wear OS, Android Auto, and Focus/Sleep modes.
  3. **Android 14+ Full-Screen Intent eligibility:** Does not qualify as an alarm/call-class notification without `CATEGORY_ALARM` (only set in Option C via native/Notifee).
- **Other unset baseline defaults:** `audioAttributes = USAGE_NOTIFICATION` + `CONTENT_TYPE_SONIFICATION` (obeys Notification volume; silent in Vibrate/Mute), `sound = DEFAULT_NOTIFICATION_URI` (~0.5s ding), `bypassDnd = false`, `lockscreenVisibility = system default (PRIVATE)`, `sticky = false` (`setOngoing(false)`), `autoDismiss = true` (`setAutoCancel(true)`), and Expo `categoryIdentifier = null` (no action buttons).
- **Do not confuse with Expo's `categoryIdentifier`:** In Option B (`REQ-012-B1`), `categoryIdentifier: 'high-reminder-actions'` only attaches interactive action buttons (`Mark Done` / `Snooze 5 min`) via `expo-notifications`'s local action store; it does **not** set Android's `Notification.category`.
- **Complementary to `USAGE_ALARM`:** Under Options A & B, `USAGE_ALARM` still makes `High` ring audibly in **Vibrate/Mute** mode (Alarm volume), while `Notification.category` remains `null` (so DND override still requires manual user opt-in in Android Settings unless Option C / native `setCategory(CATEGORY_ALARM)` is used).

---

## Approved Scope (`FEAT-012` Final)

> The comparison table and Options A/B/C above are preserved for architectural reference. The finalized, approved `FEAT-012` scope applies the following 5 targeted upgrades on top of the baseline (keeping `USAGE_NOTIFICATION` default sound across all severities):

1. **Android `Notification.category = CATEGORY_REMINDER` (`"reminder"`)** on all Android reminder notifications (`Low`, `Medium`, `High`).
2. **Additional `30m` pre-due slot for `High`** (`24h, 12h, 1h, 30m, 10m, 5m, 1m, 0m`).
3. **Overdue `+5m` follow-up (`overdue5m`) for every reminder** (`Low`, `Medium`, `High`) at `due_date + 5m`, with localized copy (`"You didn't do: {{title}}"` / `"Nie wykonano: {{title}}"`), automatically cancelled if the reminder is marked `Completed`.
4. **Heavy vibration for `High`** (`[0, 500, 200, 500, 200, 800]`) on versioned channel `reminders-level-3-v2` (deleting legacy `reminders-level-3`).
5. **Neon Red accent (`#FF1744`) for `High`** applied to both `reminders-level-3-v2` `lightColor` and per-notification `content.color`.

### Approved EARS Requirements

- **`REQ-012-01` (Channel Version Migration):** WHILE running on Android, WHEN configuring reminder notification channels, the app SHALL create `'reminders-level-3-v2'` (`AndroidImportance.MAX`, `vibrationPattern: [0, 500, 200, 500, 200, 800]`, `enableVibrate: true`, `lightColor: '#FF1744'`, default `USAGE_NOTIFICATION` sound) AND SHALL best-effort delete `'reminders-level-3'` via `deleteNotificationChannelAsync`.
- **`REQ-012-02` (Android `CATEGORY_REMINDER` for All Tiers):** WHILE running on Android, WHEN posting any local reminder notification (`reminders-level-1`, `reminders-level-2`, `reminders-level-3-v2`), the native notification presenter SHALL set `Notification.category = NotificationCompat.CATEGORY_REMINDER` (`"reminder"`).
- **`REQ-012-03` (`High` 30m Slot):** WHEN computing scheduled slots for a `High`-severity reminder, the app SHALL include a `'30m'` (`30 * 60 * 1000` ms before `due_date`) slot alongside `24h, 12h, 1h, 10m, 5m, 1m, 0m`.
- **`REQ-012-04` (Overdue `+5m` Follow-Up for All Reminders):** WHEN computing scheduled slots for any uncompleted reminder (`Low`, `Medium`, or `High`) whose `due_date + 5m > now`, the app SHALL include an `'overdue5m'` slot at `due_date + 5m` using `notifications.overdueTitle` (`"You didn't do: {{title}}"` / `"Nie wykonano: {{title}}"`) and `reminder.description` or `notifications.overdueBody`. WHEN the reminder is marked `Completed`, all slots including `'overdue5m'` SHALL be cancelled.
- **`REQ-012-05` (`High` Neon Red Notification Accent):** WHEN scheduling a `High`-severity reminder notification on Android, the app SHALL pass `color: '#FF1744'` in notification `content` and route to `'reminders-level-3-v2'` (`lightColor: '#FF1744'`).
- **`REQ-012-06` (Platform Safety & EN/PL Parity):** IF `Platform.OS !== 'android'` OR `POST_NOTIFICATIONS` is not granted, the app SHALL safely no-op. All new user-facing keys (`notifications.overdueTitle`, `notifications.overdueBody`) SHALL exist in both `i18n/en.json` and `i18n/pl.json`.

---

## Candidate EARS Requirements (Reference Archive — Options A / B / C)

### Common Requirements (All Options)
- **`REQ-012-01` (Channel Version Migration):** WHILE running on Android, WHEN configuring reminder notification channels, the app SHALL create a new versioned High-priority channel ID (because Android freezes `sound`, `vibrationPattern`, and `audioAttributes` on existing channel IDs) AND SHALL delete the obsolete `'reminders-level-3'` channel via `deleteNotificationChannelAsync` so users do not see duplicate High-priority channels in Android Settings.
- **`REQ-012-02` (`Low` & `Medium` Non-Regression):** WHEN scheduling `Low` or `Medium` reminders, the app SHALL preserve `'reminders-level-1'` and `'reminders-level-2'` channel configurations, cadences, and default notification sound unchanged.
- **`REQ-012-03` (Platform & Permission Safety):** IF `Platform.OS !== 'android'` OR `POST_NOTIFICATIONS` is not granted, WHEN channel setup or scheduling runs, the app SHALL safely no-op without throwing.
- **`REQ-012-04` (EN / PL Localization Parity):** WHEN introducing any new channel description, action button label, or UI label, the app SHALL provide matching keys in both `i18n/en.json` and `i18n/pl.json`.

### Option A Specific Requirements
- **`REQ-012-A1` (Alarm Audio Stream & Custom Sound):** WHILE running on Android, WHEN configuring `'reminders-level-3-v2'`, the app SHALL set `importance: AndroidImportance.MAX`, `sound: 'high_reminder_alarm.wav'`, `audioAttributes: { usage: AndroidAudioUsage.ALARM, contentType: AndroidAudioContentType.SONIFICATION }`, `vibrationPattern: [0, 500, 200, 500, 200, 800]`, `lockscreenVisibility: AndroidNotificationVisibility.PUBLIC`, `bypassDnd: true`, and `lightColor: '#1E6DAC'`.
- **`REQ-012-A2` (Custom Sound Payload):** WHEN scheduling a `High`-severity reminder notification on Android, the app SHALL pass `sound: 'high_reminder_alarm.wav'` in `content` and `channelId: 'reminders-level-3-v2'` in `trigger`.

### Option B Additional Requirements (Builds on Option A)
- **`REQ-012-B1` (Sticky Notification & Category):** WHEN scheduling a `High`-severity reminder notification on Android, the app SHALL set `sticky: true`, `autoDismiss: false`, and `categoryIdentifier: 'high-reminder-actions'`, with category actions `COMPLETE` ("Mark Done" / "Oznacz jako zrobione") and `SNOOZE_5M` ("Snooze 5 min" / "Drzemka 5 min").
- **`REQ-012-B2` (Action Handling):** WHEN the user taps `COMPLETE`, the app SHALL call `PUT /reminders/:id` (`{ status: 'Completed' }`), cancel all remaining slots for `reminderId`, and dismiss the notification. WHEN the user taps `SNOOZE_5M`, the app SHALL dismiss the current notification and schedule a one-off local notification at `now + 5m` on `'reminders-level-3-v2'`.

### Option C Additional Requirements (Full-Screen Alarm)
- **`REQ-012-C1` (Full-Screen Intent & Looping Alarm):** WHEN a `High`-severity reminder's `0m` (due) alarm fires on Android while the screen is locked or app is backgrounded, the app SHALL display a full-screen ringing activity (`USE_FULL_SCREEN_INTENT`, `setShowWhenLocked(true)`, `setTurnScreenOn(true)`) that loops the alarm tone and vibration until the user taps **Complete** or **Snooze 5 min**.
- **`REQ-012-C2` (Graceful Fallback):** IF `USE_FULL_SCREEN_INTENT` is denied by the user on Android 14+, WHEN the alarm fires, the app SHALL fall back to Option A's heads-up notification with `USAGE_ALARM` audio.

---

## UI, Platform (Web vs Android) & i18n Impact

- **UI / Styling (`STYLE-RULES.md`):**
  - Option A & B: Zero screen layout changes; brand cobalt `#1E6DAC` preserved for channel `lightColor`.
  - Option C: Adds a full-screen ringing overlay using the `#1E6DAC` brand cobalt accent and light/dark theme tokens.
- **Localization (`i18n/en.json`, `i18n/pl.json`):**
  - Option A: No new keys required (reuses `notifications.channelNameHigh`).
  - Option B / C: Adds `notifications.actionComplete` (`"Mark Done"` / `"Oznacz jako zrobione"`), `notifications.actionSnooze5m` (`"Snooze 5 min"` / `"Drzemka 5 min"`), and (for Option C) `notifications.alarmDueNow` (`"Due now"` / `"Termin teraz"`).

---

## Future Enhancements

- **Server-Scheduled High-Priority FCM Push Backup (`FEAT-013` Track 3 — Planned, Not Yet Implemented):** For `High`-severity reminders, enqueue a backend scheduled task (e.g., Google Cloud Tasks) to dispatch a `priority: "high"` FCM backup push at `due_date` if not yet `Completed`, with client-side deduplication by `reminderId` + `slotKey` so OEM background kills or reboots never miss a critical due-time alert. See [`013-notification-reliability-and-alarm-future.md`](./013-notification-reliability-and-alarm-future.md#track-3--backend-scheduled-high-priority-fcm-push-backup-online-redundancy).
- **Privacy / GDPR:**
  - Zero new user data collected, zero device contacts access, no changes to `public/privacy/` or `public/delete-account/`.
  - Note: Option A & B set `lockscreenVisibility: PUBLIC` for `High` notifications so the reminder title is visible on the lock screen; users can override this per-channel in Android System Settings.

---

## Verification Checklist (Post-Selection)

- [ ] User selects Option A, B, or C (and confirms whether to upgrade `High` or add a 4th tier).
- [ ] Selected option's EARS requirements promoted to `Approved` and unchosen option sections archived.
- [ ] Atomic task cards generated in `tasks/012-high-priority-notification-escalation/`.
- [ ] Unit tests (`node --test utils/__tests__/*.test.ts`), `npx tsc --noEmit`, `npm run lint`, and `npx expo export -c --platform web` pass.
- [ ] Dual-emulator QA (`pixel_34` + `galaxy_s25_34`) and physical Android phone check (with phone in Vibrate mode) confirm audible alarm playback and channel migration.
