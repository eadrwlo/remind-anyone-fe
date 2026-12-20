# Emulator Test Specification: Android Local Notification Scheduling (Level 1)

## 1. Metadata & References

- **Test Spec ID:** `TEST-006`
- **Feature Under Test:** `FEAT-006` ([`../features/006-android-local-notification-scheduling.md`](../features/006-android-local-notification-scheduling.md))
- **Technical Plan:** [`../../plans/006-android-local-notification-scheduling.md`](../../plans/006-android-local-notification-scheduling.md)
- **Atomic Task Cards:** [`../../tasks/006-android-local-notification-scheduling/README.md`](../../tasks/006-android-local-notification-scheduling/README.md)
- **Planned Upgrade Reference:** `FEAT-007` ([`../features/007-android-background-push-notification-scheduling.md`](../features/007-android-background-push-notification-scheduling.md))
- **Target Device / AVD:** `pixel_34` (Android 14 / API 34)
- **App Package:** `com.wlodek14a.remindanyonefe`
- **Main Activity:** `com.wlodek14a.remindanyonefe/.MainActivity`
- **Last Updated:** `2026-12-20`

> [!NOTE]
> `FEAT-006` uses an interim foreground-push / notification-tap / app-open & resume sync strategy (no `expo-task-manager`, no native rebuild, no `android/` or `package.json` changes). Headless background/terminated push scheduling when the user never opens the app or taps the push is out of scope for `TEST-006` and tracked under `FEAT-007`.

---

## 2. Environment & Prerequisites

### 2.1 Verified Local Tooling & Artifacts
- `adb`: `/home/user/android-sdk/platform-tools/adb`
- `emulator`: `/home/user/android-sdk/emulator/emulator`
- AVD: `pixel_34`
- Existing debug APK: `android/app/build/outputs/apk/debug/app-debug.apk`
  - **No Gradle rebuild is required** for `FEAT-006` because no native dependencies or `android/` changes are introduced.

### 2.2 Boot the `pixel_34` Emulator

- **Interactive GUI (Wayland-safe, via `Makefile`):**
  ```bash
  make emulator
  ```
- **Headless (automated agent / CI run):**
  ```bash
  $(HOME)/android-sdk/emulator/emulator -avd pixel_34 -gpu swiftshader_indirect -no-window -no-audio -no-snapshot-load
  ```
- **Wait until Android finishes booting:**
  ```bash
  adb -e wait-for-device && adb -e shell 'while [ "$(getprop sys.boot_completed)" != "1" ]; do sleep 2; done'
  ```

### 2.3 Install Debug APK, Forward Metro & Start Expo Dev Server

1. **Install APK and reverse-forward port `8081`:**
   ```bash
   make install-emulator
   ```
   *(Executes `adb -e install -r android/app/build/outputs/apk/debug/app-debug.apk` and `adb -e reverse tcp:8081 tcp:8081`.)*
2. **Start Metro (in a dedicated terminal or background session):**
   ```bash
   make start
   ```
   *(Executes `npx expo start`.)*
3. **Grant Android 13+ notification permission:**
   ```bash
   adb -e shell pm grant com.wlodek14a.remindanyonefe android.permission.POST_NOTIFICATIONS
   ```
4. **Launch app on emulator (if not auto-opened):**
   ```bash
   adb -e shell am start -n com.wlodek14a.remindanyonefe/.MainActivity
   ```

### 2.4 Backend Test Setup (API-Driven Incoming Reminders)

- **API Base URL (`.env`):**
  ```bash
  export API_URL="https://remindanyone-109055600533.us-central1.run.app"
  # Or override with a local backend URL if running locally.
  ```
- **App User (`testuser` / `test@example.com`):**
  - On the emulator Login screen, tap **`Dev Login (Simulated)`** (`login.devLogin`), which calls `signIn('test-token')` (`POST /auth/login` with `{ "id_token": "test-token" }`).
  - Confirm `testuser` ID via API if needed:
    ```bash
    TESTUSER_TOKEN=$(curl -sf -X POST "$API_URL/auth/login" \
      -H "Content-Type: application/json" \
      -d '{"id_token":"test-token"}' | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(d.access_token)")
    TESTUSER_ID=$(curl -sf "$API_URL/auth/me" \
      -H "Authorization: Bearer $TESTUSER_TOKEN" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(d.id)")
    echo "TESTUSER_ID=$TESTUSER_ID"
    ```
- **Sender User (`test_sender`) Setup & Friendship:**
  ```bash
  SENDER_TOKEN=$(curl -sf -X POST "$API_URL/auth/token" \
    -H "Content-Type: application/x-www-form-urlencoded" \
    -d "username=test_sender&password=dev" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(d.access_token)")

  # Ensure friendship with testuser (safe if already friends)
  curl -sf -X POST "$API_URL/friends/" \
    -H "Authorization: Bearer $SENDER_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"friend_email_or_username":"testuser"}' || true
  ```
- **Helper to Create / Delete Incoming Reminders as `test_sender`:**
  ```bash
  # Example: create reminder due N seconds from now (using node for UTC ISO-8601)
  DUE_ISO=$(node -e "console.log(new Date(Date.now() + 48*3600*1000).toISOString())")
  curl -sf -X POST "$API_URL/reminders/" \
    -H "Authorization: Bearer $SENDER_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{\"title\":\"Test +48h\",\"description\":\"Level 1 >24h\",\"due_date\":\"$DUE_ISO\",\"severity\":\"Low\",\"recipient_id\":$TESTUSER_ID}"

  # Delete a temporary reminder by ID
  curl -sf -X DELETE "$API_URL/reminders/<REMINDER_ID>" \
    -H "Authorization: Bearer $SENDER_TOKEN"
  ```
- **Cleanup Requirement:** Record every temporary reminder ID created during the test run and delete all temporary reminders at the end of the run so no stale test data remains on the backend.

### 2.5 ADB Inspection Commands (Verification Primitives)

Use these exact commands throughout `TC-02` – `TC-12`:

- **Inspect notification channels (`reminders-level-1` and `default`):**
  ```bash
  adb -e shell dumpsys notification --noredact | grep -A 12 "reminders-level-1"
  adb -e shell dumpsys notification --noredact | grep -A 12 "default"
  ```
- **Inspect Expo scheduled notifications store:**
  ```bash
  adb -e shell run-as com.wlodek14a.remindanyonefe cat shared_prefs/expo.modules.notifications.SharedPreferencesNotificationsStore.xml
  ```
- **Inspect Android `AlarmManager` entries:**
  ```bash
  adb -e shell dumpsys alarm | grep -i "remindanyone"
  ```
- **Inspect active posted notifications in shade:**
  ```bash
  adb -e shell dumpsys notification --noredact | grep -A 25 "com.wlodek14a.remindanyonefe"
  ```
- **Inspect app JS / native logs:**
  ```bash
  adb -e logcat -d -s ReactNativeJS:V ExpoNotifications:V
  ```
  *(Optional before a test step: `adb -e logcat -c` to clear the log buffer.)*

---

## 3. Automated Pre-Emulator Gate Checks (`TC-00` – `TC-01`)

### `TC-00`: Static Verification
- **Precondition:** `FEAT-006` implementation is present in the working tree.
- **Steps:**
  1. Run TypeScript typecheck:
     ```bash
     npx tsc --noEmit
     ```
  2. Run ESLint / Expo lint:
     ```bash
     npm run lint
     ```
  3. Verify `i18n/en.json` and `i18n/pl.json` key parity for `notifications`:
     ```bash
     node -e '
       const en = require("./i18n/en.json").notifications;
       const pl = require("./i18n/pl.json").notifications;
       const keys = ["channelName", "localTitle", "localBodyDue"];
       for (const k of keys) {
         if (!en?.[k] || !pl?.[k]) throw new Error("Missing i18n key: notifications." + k);
       }
       console.log("OK:", { en, pl });
     '
     ```
  4. Verify no native or dependency changes were introduced:
     ```bash
     git diff --stat -- package.json package-lock.json android/
     ```
- **Expected Result:**
  - `npx tsc --noEmit` exits `0`.
  - `npm run lint` passes with zero new errors (document any pre-existing unrelated warnings/errors if present).
  - `i18n/en.json` and `i18n/pl.json` both define `notifications.channelName`, `notifications.localTitle`, and `notifications.localBodyDue`.
  - `git diff --stat -- package.json package-lock.json android/` produces empty output (confirming zero changes to `package.json` and `android/`).

---

### `TC-01`: Pure Timing Unit Verification
- **Precondition:** `utils/notificationSchedule.ts` exists with `computeReminderTriggerDate`, `getReminderNotificationId`, and `isReminderNotificationId`.
- **Steps:**
  1. Compile `utils/notificationSchedule.ts` to `/tmp/feat006-test` with `tsc` and execute an inline Node assertion script covering all 10 truth-table rows and ID helper assertions:
     ```bash
     npx tsc utils/notificationSchedule.ts --outDir /tmp/feat006-test --module commonjs --target es2020 --esModuleInterop --strict
     node -e '
       const assert = require("assert");
       const {
         computeReminderTriggerDate,
         getReminderNotificationId,
         isReminderNotificationId,
         ONE_HOUR_MS,
         ONE_DAY_MS,
       } = require("/tmp/feat006-test/notificationSchedule.js");

       const now = new Date("2026-12-19T12:00:00.000Z");
       const MIN = 60 * 1000;
       const isoPlus = (ms) => new Date(now.getTime() + ms).toISOString();

       const cases = [
         ["48h",        isoPlus(48 * ONE_HOUR_MS),              now.getTime() + 24 * ONE_HOUR_MS],
         ["24h 1m",     isoPlus(24 * ONE_HOUR_MS + MIN),        now.getTime() + MIN],
         ["24h exact",  isoPlus(24 * ONE_HOUR_MS),              now.getTime() + 23 * ONE_HOUR_MS],
         ["5h",         isoPlus(5 * ONE_HOUR_MS),               now.getTime() + 4 * ONE_HOUR_MS],
         ["1h 1m",      isoPlus(ONE_HOUR_MS + MIN),             now.getTime() + MIN],
         ["1h exact",   isoPlus(ONE_HOUR_MS),                   now.getTime() + ONE_HOUR_MS],
         ["30m",        isoPlus(30 * MIN),                      now.getTime() + 30 * MIN],
         ["0m",         isoPlus(0),                             null],
         ["-5m (past)", isoPlus(-5 * MIN),                      null],
         ["invalid",    "not-a-date",                           null],
       ];

       for (const [label, dueIso, expectedMs] of cases) {
         const actual = computeReminderTriggerDate(dueIso, now);
         if (expectedMs === null) {
           assert.strictEqual(actual, null, `Expected null for ${label}`);
         } else {
           assert.ok(actual instanceof Date, `Expected Date for ${label}`);
           assert.strictEqual(actual.getTime(), expectedMs, `Mismatch for ${label}`);
         }
         console.log("PASS:", label);
       }

       assert.strictEqual(getReminderNotificationId(42), "reminder-42");
       assert.strictEqual(isReminderNotificationId("reminder-42"), true);
       assert.strictEqual(isReminderNotificationId("other-42"), false);
       console.log("PASS: ID helpers");
     '
     rm -rf /tmp/feat006-test
     ```
- **Expected Result:**
  - All 10 `computeReminderTriggerDate` truth-table cases and all 3 ID helper assertions print `PASS` and exit `0`.

---

## 4. Android Emulator Test Scenarios (`TC-02` – `TC-12`)

### `TC-02`: Notification Channels Check
- **Precondition:**
  - `pixel_34` booted, `app-debug.apk` installed, Metro running (`make start`), `POST_NOTIFICATIONS` granted.
  - Logged into the app on the emulator as `testuser` via `Dev Login (Simulated)`.
- **Steps:**
  1. Wait ~3 seconds after login completes so `registerForPushNotificationsAsync()` and `ensureReminderNotificationChannelAsync()` execute.
  2. Inspect both Android notification channels:
     ```bash
     adb -e shell dumpsys notification --noredact | grep -A 12 "reminders-level-1"
     adb -e shell dumpsys notification --noredact | grep -A 12 "default"
     ```
- **Verification:**
  - Confirm `reminders-level-1` appears in `dumpsys notification`.
  - Confirm `default` channel from `FEAT-002` is still present and unaltered.
- **Expected Result:**
  - `reminders-level-1` exists with `importance=3` (`IMPORTANCE_DEFAULT`), localized name `"Reminder Alerts"` (or `"Alerty przypomnień"` when device locale is Polish), and `lightColor` matching `#1E6DAC` (`-14783060` / `0xff1e6dac`).
  - `default` channel exists with `importance=5` / `IMPORTANCE_MAX` (high) and its original settings preserved.

---

### `TC-03`: Rule `> 24h` (`+48h` due date, severity `Low`)
- **Precondition:** Logged in as `testuser` on `pixel_34`; `test_sender` authenticated and friends with `testuser`.
- **Steps:**
  1. Create an incoming reminder due in **48 hours** with severity `Low`:
     ```bash
     DUE_48H=$(node -e "console.log(new Date(Date.now() + 48*3600*1000).toISOString())")
     EXPECTED_TRIGGER_MS=$(node -e "console.log(new Date('$DUE_48H').getTime() - 24*3600*1000)")
     REM_48H_ID=$(curl -sf -X POST "$API_URL/reminders/" \
       -H "Authorization: Bearer $SENDER_TOKEN" \
       -H "Content-Type: application/json" \
       -d "{\"title\":\"TC03 +48h Low\",\"description\":\"Check 24h offset\",\"due_date\":\"$DUE_48H\",\"severity\":\"Low\",\"recipient_id\":$TESTUSER_ID}" \
       | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(d.id)")
     echo "REM_48H_ID=$REM_48H_ID EXPECTED_TRIGGER_MS=$EXPECTED_TRIGGER_MS"
     ```
  2. In the app on the **Reminders** tab (`Incoming`), pull-to-refresh the list.
  3. Inspect scheduled notifications:
     ```bash
     adb -e shell run-as com.wlodek14a.remindanyonefe cat shared_prefs/expo.modules.notifications.SharedPreferencesNotificationsStore.xml
     adb -e shell dumpsys alarm | grep -i "remindanyone"
     ```
- **Verification:**
  - Locate the entry with key/identifier `reminder-<REM_48H_ID>` in `SharedPreferencesNotificationsStore.xml`.
  - Check trigger timestamp, channel ID, and `data` payload fields.
- **Expected Result:**
  - `reminder-<REM_48H_ID>` is present in `SharedPreferencesNotificationsStore.xml` and backed by an entry in `dumpsys alarm`.
  - Trigger timestamp equals `due_date - 24h` (`EXPECTED_TRIGGER_MS`, within `±2000` ms).
  - `channelId` is `"reminders-level-1"`.
  - `data` contains `"source":"local_reminder"`, `"reminderId":<REM_48H_ID>`, and `"severity":"Low"`.

---

### `TC-04`: Rule `1h < remaining <= 24h` (`+5h` due date, severity `Medium`)
- **Precondition:** Same as `TC-03`.
- **Steps:**
  1. Create an incoming reminder due in **5 hours** with severity `Medium`:
     ```bash
     DUE_5H=$(node -e "console.log(new Date(Date.now() + 5*3600*1000).toISOString())")
     EXPECTED_5H_MS=$(node -e "console.log(new Date('$DUE_5H').getTime() - 3600*1000)")
     REM_5H_ID=$(curl -sf -X POST "$API_URL/reminders/" \
       -H "Authorization: Bearer $SENDER_TOKEN" \
       -H "Content-Type: application/json" \
       -d "{\"title\":\"TC04 +5h Medium\",\"description\":\"Check 1h offset\",\"due_date\":\"$DUE_5H\",\"severity\":\"Medium\",\"recipient_id\":$TESTUSER_ID}" \
       | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(d.id)")
     echo "REM_5H_ID=$REM_5H_ID EXPECTED_5H_MS=$EXPECTED_5H_MS"
     ```
  2. Pull-to-refresh the **Reminders** tab (`Incoming`) in the emulator app.
  3. Inspect `SharedPreferencesNotificationsStore.xml`:
     ```bash
     adb -e shell run-as com.wlodek14a.remindanyonefe cat shared_prefs/expo.modules.notifications.SharedPreferencesNotificationsStore.xml
     ```
- **Verification:**
  - Locate `reminder-<REM_5H_ID>` in `SharedPreferencesNotificationsStore.xml`.
- **Expected Result:**
  - `reminder-<REM_5H_ID>` exists with trigger timestamp equal to `due_date - 1h` (`EXPECTED_5H_MS`, within `±2000` ms), `channelId: "reminders-level-1"`, and `"severity":"Medium"`, proving `Medium` severity uses the same Level 1 baseline rule.

---

### `TC-05`: Rule `<= 1h` (`+90s` due date, severity `High`) — Live Delivery & Infinite-Loop Guard
- **Precondition:** Same as `TC-03`. Keep the app open in the **foreground** on `pixel_34` so `Notifications.addNotificationReceivedListener` is active when the local notification fires.
- **Steps:**
  1. Clear logcat (`adb -e logcat -c`) and create an incoming reminder due in **90 seconds** with severity `High` (also test empty description or explicit description; e.g., omit `description` to verify fallback `Due: <time>` or verify explicit description):
     ```bash
     DUE_90S=$(node -e "console.log(new Date(Date.now() + 90*1000).toISOString())")
     EXPECTED_90S_MS=$(node -e "console.log(new Date('$DUE_90S').getTime())")
     REM_90S_ID=$(curl -sf -X POST "$API_URL/reminders/" \
       -H "Authorization: Bearer $SENDER_TOKEN" \
       -H "Content-Type: application/json" \
       -d "{\"title\":\"TC05 Live Fire\",\"due_date\":\"$DUE_90S\",\"severity\":\"High\",\"recipient_id\":$TESTUSER_ID}" \
       | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(d.id)")
     echo "REM_90S_ID=$REM_90S_ID EXPECTED_90S_MS=$EXPECTED_90S_MS"
     ```
  2. Immediately pull-to-refresh the **Reminders** tab so the reminder syncs before `due_date` elapses.
  3. Inspect `SharedPreferencesNotificationsStore.xml` immediately to confirm `reminder-<REM_90S_ID>` is scheduled at `DUE_90S`:
     ```bash
     adb -e shell run-as com.wlodek14a.remindanyonefe cat shared_prefs/expo.modules.notifications.SharedPreferencesNotificationsStore.xml
     ```
  4. Keep the app in the **foreground** and wait **~100 seconds** until after `DUE_90S` passes.
  5. Inspect the active notification shade, scheduled store, and logs:
     ```bash
     adb -e shell dumpsys notification --noredact | grep -A 25 "com.wlodek14a.remindanyonefe"
     adb -e shell run-as com.wlodek14a.remindanyonefe cat shared_prefs/expo.modules.notifications.SharedPreferencesNotificationsStore.xml
     adb -e logcat -d -s ReactNativeJS:V ExpoNotifications:V
     ```
- **Verification:**
  - Before firing: `reminder-<REM_90S_ID>` is scheduled at `due_date` (`±2000` ms) on channel `reminders-level-1`.
  - After ~100s: inspect `dumpsys notification` for the posted notification title, text, and channel, and inspect `SharedPreferencesNotificationsStore.xml` and `logcat` to verify no re-scheduling occurred.
- **Expected Result:**
  - A local notification actually fires and appears in `dumpsys notification` (and the Android notification shade) on channel `reminders-level-1`.
  - Title matches `Reminder: TC05 Live Fire` (or `Przypomnienie: TC05 Live Fire` in PL), and body matches localized `Due: <locale date-time>` (or `description.trim()` when a non-empty description is supplied).
  - `SharedPreferencesNotificationsStore.xml` and `logcat` show **no duplicate notification** and **no infinite re-scheduling loop** after firing (`handleIncomingPushNotificationAsync` ignores `data.source === "local_reminder"`).

---

### `TC-06`: Past / Expired Reminder (`-5m` due date)
- **Precondition:** Same as `TC-03`.
- **Steps:**
  1. Create an incoming reminder with `due_date` **5 minutes in the past** (if the backend rejects past `due_date` on `POST /reminders/`, alternatively inspect an already-expired reminder such as `REM_90S_ID` from `TC-05` after it has passed):
     ```bash
     DUE_PAST=$(node -e "console.log(new Date(Date.now() - 5*60*1000).toISOString())")
     REM_PAST_ID=$(curl -s -X POST "$API_URL/reminders/" \
       -H "Authorization: Bearer $SENDER_TOKEN" \
       -H "Content-Type: application/json" \
       -d "{\"title\":\"TC06 Past Due\",\"due_date\":\"$DUE_PAST\",\"severity\":\"Low\",\"recipient_id\":$TESTUSER_ID}" \
       | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(d.id ?? '')")
     echo "REM_PAST_ID=$REM_PAST_ID"
     ```
  2. Pull-to-refresh the **Reminders** tab.
  3. Inspect `SharedPreferencesNotificationsStore.xml`:
     ```bash
     adb -e shell run-as com.wlodek14a.remindanyonefe cat shared_prefs/expo.modules.notifications.SharedPreferencesNotificationsStore.xml
     ```
- **Verification:**
  - Search output for `reminder-<REM_PAST_ID>` (and `reminder-<REM_90S_ID>`).
- **Expected Result:**
  - **NO** `reminder-<id>` entry exists in `SharedPreferencesNotificationsStore.xml` for any past/expired reminder (`computeReminderTriggerDate` returns `null`).

---

### `TC-07`: Outgoing Reminders Ignored
- **Precondition:** Logged in as `testuser` on `pixel_34`; `testuser` is friends with `test_sender`.
- **Steps:**
  1. Create an **outgoing** reminder where `testuser` is `creator_id` and `test_sender` is `recipient_id` (either via the app's **New Reminder** screen or via `POST /reminders/` using `TESTUSER_TOKEN`):
     ```bash
     SENDER_ID=$(curl -sf "$API_URL/auth/me" \
       -H "Authorization: Bearer $SENDER_TOKEN" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(d.id)")
     DUE_OUT=$(node -e "console.log(new Date(Date.now() + 3*3600*1000).toISOString())")
     REM_OUT_ID=$(curl -sf -X POST "$API_URL/reminders/" \
       -H "Authorization: Bearer $TESTUSER_TOKEN" \
       -H "Content-Type: application/json" \
       -d "{\"title\":\"TC07 Outgoing\",\"due_date\":\"$DUE_OUT\",\"severity\":\"Low\",\"recipient_id\":$SENDER_ID}" \
       | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(d.id)")
     echo "REM_OUT_ID=$REM_OUT_ID"
     ```
  2. Pull-to-refresh the **Reminders** tab (`Incoming` and `Outgoing`).
  3. Inspect `SharedPreferencesNotificationsStore.xml`:
     ```bash
     adb -e shell run-as com.wlodek14a.remindanyonefe cat shared_prefs/expo.modules.notifications.SharedPreferencesNotificationsStore.xml
     ```
- **Verification:**
  - Confirm `REM_OUT_ID` appears under the **Outgoing** tab in the UI, and search `SharedPreferencesNotificationsStore.xml` for `reminder-<REM_OUT_ID>`.
- **Expected Result:**
  - **NO** `reminder-<REM_OUT_ID>` entry is created in `SharedPreferencesNotificationsStore.xml` on `testuser`'s device because `creator_id === testuser.id` and `recipient_id !== testuser.id`.

---

### `TC-08`: Idempotency & Deduplication
- **Precondition:** At least one active future incoming reminder (e.g., `REM_48H_ID` and `REM_5H_ID`) is scheduled on `pixel_34`.
- **Steps:**
  1. On the **Reminders** tab, pull-to-refresh **3 consecutive times**.
  2. Cycle the app from foreground to background and back to foreground:
     ```bash
     adb -e shell input keyevent KEYCODE_HOME
     sleep 2
     adb -e shell am start -n com.wlodek14a.remindanyonefe/.MainActivity
     ```
  3. Wait ~2 seconds for `AppState` `'active'` sync to finish, then inspect `SharedPreferencesNotificationsStore.xml`:
     ```bash
     adb -e shell run-as com.wlodek14a.remindanyonefe cat shared_prefs/expo.modules.notifications.SharedPreferencesNotificationsStore.xml
     ```
- **Verification:**
  - Count occurrences of each `reminder-<id>` key in `SharedPreferencesNotificationsStore.xml`.
- **Expected Result:**
  - Exactly **one** scheduled entry exists per active future incoming reminder ID (`REM_48H_ID`, `REM_5H_ID`). Zero duplicate entries are created across repeated refreshes or `AppState` resume cycles.

---

### `TC-09`: Cancellation on Complete
- **Precondition:** An active future incoming reminder (e.g., `REM_5H_ID`) is currently present in `SharedPreferencesNotificationsStore.xml`.
- **Steps:**
  1. On the **Reminders** tab (`Incoming`), locate `TC04 +5h Medium` (`REM_5H_ID`) and tap its green checkmark button (`markCompleted`).
  2. Wait ~2 seconds for `PUT /reminders/<REM_5H_ID>`, `cancelReminderNotificationAsync`, and `fetchReminders()` to complete.
  3. Inspect `SharedPreferencesNotificationsStore.xml`:
     ```bash
     adb -e shell run-as com.wlodek14a.remindanyonefe cat shared_prefs/expo.modules.notifications.SharedPreferencesNotificationsStore.xml
     ```
- **Verification:**
  - Verify `reminder-<REM_5H_ID>` is absent while other active future reminders (such as `reminder-<REM_48H_ID>`) remain scheduled.
- **Expected Result:**
  - `reminder-<REM_5H_ID>` is immediately cancelled and removed from `SharedPreferencesNotificationsStore.xml`.

---

### `TC-10`: Reconciliation on Sender Delete & App Resume
- **Precondition:** An active future incoming reminder (create a fresh one `REM_DEL_ID` due in `+10h`, sync once, and verify `reminder-<REM_DEL_ID>` exists in `SharedPreferencesNotificationsStore.xml`).
- **Steps:**
  1. Delete the incoming reminder as `test_sender`:
     ```bash
     curl -sf -X DELETE "$API_URL/reminders/$REM_DEL_ID" \
       -H "Authorization: Bearer $SENDER_TOKEN"
     ```
  2. Send the app to the background, wait 2 seconds, then resume it (or pull-to-refresh):
     ```bash
     adb -e shell input keyevent KEYCODE_HOME
     sleep 2
     adb -e shell am start -n com.wlodek14a.remindanyonefe/.MainActivity
     ```
  3. Wait ~3 seconds for `AppState` `'active'` reconciliation (`syncIncomingReminderNotificationsAsync`), then inspect `SharedPreferencesNotificationsStore.xml`:
     ```bash
     adb -e shell run-as com.wlodek14a.remindanyonefe cat shared_prefs/expo.modules.notifications.SharedPreferencesNotificationsStore.xml
     ```
- **Verification:**
  - Confirm `reminder-<REM_DEL_ID>` is no longer present in `SharedPreferencesNotificationsStore.xml`.
- **Expected Result:**
  - Reconciliation detects that `REM_DEL_ID` is absent from `GET /reminders/` and cancels/removes `reminder-<REM_DEL_ID>` from `SharedPreferencesNotificationsStore.xml`.

---

### `TC-11`: Sign-Out Cleanup
- **Precondition:** At least one future incoming reminder (e.g., `REM_48H_ID`) is scheduled in `SharedPreferencesNotificationsStore.xml`.
- **Steps:**
  1. Verify `reminder-<REM_48H_ID>` is currently in `SharedPreferencesNotificationsStore.xml`.
  2. In the app, navigate to the **Profile** tab and tap **`Sign Out`** (`profile.signOut`).
  3. Wait ~2 seconds until the app navigates back to the Login screen, then inspect `SharedPreferencesNotificationsStore.xml`:
     ```bash
     adb -e shell run-as com.wlodek14a.remindanyonefe cat shared_prefs/expo.modules.notifications.SharedPreferencesNotificationsStore.xml
     ```
- **Verification:**
  - Inspect all entries in `SharedPreferencesNotificationsStore.xml` for any key starting with `reminder-`.
- **Expected Result:**
  - **ALL** `reminder-*` entries are cancelled and removed from `SharedPreferencesNotificationsStore.xml` (while any unrelated non-reminder notifications, if present, remain untouched).

---

### `TC-12`: Permission Denied & Non-Android Safety
- **Precondition:** User is signed out (from `TC-11`) or on the Login screen.
- **Steps:**
  1. Clear logcat and revoke `POST_NOTIFICATIONS` on the emulator:
     ```bash
     adb -e logcat -c
     adb -e shell pm revoke com.wlodek14a.remindanyonefe android.permission.POST_NOTIFICATIONS
     ```
  2. Re-open the app, tap **`Dev Login (Simulated)`**, and pull-to-refresh the **Reminders** tab (with an active future incoming reminder such as `REM_48H_ID` present on the backend).
  3. Inspect `logcat` and `SharedPreferencesNotificationsStore.xml`:
     ```bash
     adb -e logcat -d -s ReactNativeJS:V ExpoNotifications:V
     adb -e shell run-as com.wlodek14a.remindanyonefe cat shared_prefs/expo.modules.notifications.SharedPreferencesNotificationsStore.xml
     ```
  4. Verify Web / non-Android safety:
     - Inspect `services/notifications.ts` and `app/_layout.tsx` to confirm `Platform.OS !== 'android'` early-return guards wrap every scheduling, channel, listener, and cancellation API.
     - Optionally launch Web (`npx expo start --web`) or run `make build-web` (`npx expo export -c`), open the Reminders / Profile screens, refresh reminders, and sign out while checking the browser console for zero `UnavailabilityError` exceptions.
  5. **Restore permission after test:**
     ```bash
     adb -e shell pm grant com.wlodek14a.remindanyonefe android.permission.POST_NOTIFICATIONS
     ```
- **Verification:**
  - Confirm the Android app remains responsive without a redbox or crash, and no unhandled promise rejections appear in `logcat`.
  - Confirm Web runtime produces no `UnavailabilityError`.
- **Expected Result:**
  - With `POST_NOTIFICATIONS` revoked, scheduling is gracefully skipped without crashing or throwing unhandled rejections.
  - Non-Android platforms (`Platform.OS !== 'android'`) cleanly no-op without throwing `UnavailabilityError`.

---

## 5. Result Reporting Template

Executed on `2026-12-20` against `pixel_34` (Android 14 / API 34) + Web static export (`13/13 PASS`):

| TC ID | Requirement Refs | Scenario | Status | Evidence / Notes |
| --- | --- | --- | --- | --- |
| `TC-00` | `REQ-006-05`, `REQ-006-06` | Static Verification (`tsc`, `lint`, i18n parity, no `android/` or `package.json` diff) | `PASS` | `npx tsc --noEmit` exit `0`; `npm run lint` 0 errors (5 pre-existing `exhaustive-deps` warnings); EN/PL `notifications.*` parity OK; empty `git diff --stat -- package.json package-lock.json android/`. |
| `TC-01` | `REQ-006-01`, `REQ-006-02`, `REQ-006-03`, `REQ-006-04`, `REQ-006-08` | Pure Timing Unit Verification (10 truth-table cases + ID helpers) | `PASS` | All 10 `computeReminderTriggerDate` truth-table cases + ID helper assertions passed via `/tmp/feat006-test`. |
| `TC-02` | `REQ-006-05` | Notification Channels Check (`reminders-level-1` + `default`) | `PASS` | `dumpsys notification` confirmed `reminders-level-1` (`mName=Reminder Alerts`, `mImportance=3`, `mLightColor=-14783060` / `#1E6DAC`) and preserved `default` (`mImportance=5`, `mVibration=[0, 250, 250, 250]`, `mLightColor=-14475396`). |
| `TC-03` | `REQ-006-01`, `REQ-006-05`, `REQ-006-06` | Rule `> 24h` (`+48h` due date, severity `Low`) | `PASS` | Reminder `id=7` (`+48h`, `Low`): `notification_request-reminder-7` trigger `1797848243135` (`due_date - 24h`, `diff_ms=0`), channel `reminders-level-1`, `data.source="local_reminder"`, backed by `RTC_WAKEUP` alarm. |
| `TC-04` | `REQ-006-02`, `REQ-006-05`, `REQ-006-06` | Rule `1h < remaining <= 24h` (`+5h` due date, severity `Medium`) | `PASS` | Reminder `id=8` (`+5h`, `Medium`): `notification_request-reminder-8` trigger `1797776243135` (`due_date - 1h`, `diff_ms=0`), channel `reminders-level-1`, `data.source="local_reminder"`. |
| `TC-05` | `REQ-006-03`, `REQ-006-06`, `REQ-006-07` | Rule `<= 1h` (`+90s` due date, severity `High`) — Live Delivery & Infinite-Loop Guard | `PASS` | Reminder `id=9` (`+90s`, `High`): scheduled at exact `due_date` (`1797761933135`, `diff_ms=0`); fired live on `reminders-level-1` at `10:19:30.344Z` (after Android 14 inexact-alarm batch window `+36.8s`), title `Reminder: TC05 Live Fire`, body `Due: 12/20/2026, 11:18:53 AM`; removed from `SharedPreferencesNotificationsStore.xml` afterward with zero reschedule loop/errors. |
| `TC-06` | `REQ-006-04`, `REQ-006-09` | Past / Expired Reminder (`-5m` due date) | `PASS` | Past reminder `id=10` (`-5m`) absent from `SharedPreferencesNotificationsStore.xml`. |
| `TC-07` | `REQ-006-08` | Outgoing Reminders Ignored | `PASS` | Outgoing reminder `id=11` (`+3h`, `creator_id=3`, `recipient_id=5`) absent from `SharedPreferencesNotificationsStore.xml`. |
| `TC-08` | `REQ-006-08` | Idempotency & Deduplication (3x refresh + background/foreground cycle) | `PASS` | After 3x pull-to-refresh + `KEYCODE_HOME` -> `.MainActivity` resume cycle, counts remained `{reminder-7: 1, reminder-8: 1, reminder-9: 1}`. |
| `TC-09` | `REQ-006-09` | Cancellation on Complete (`markCompleted`) | `PASS` | Tapping checkmark on `id=8` (`TC04 +5h Medium`) updated API status to `Completed`, removed `notification_request-reminder-8`, and kept `notification_request-reminder-7`. |
| `TC-10` | `REQ-006-08`, `REQ-006-09` | Reconciliation on Sender Delete & App Resume | `PASS` | Reminder `id=12` (`+10h`) confirmed scheduled, deleted via `DELETE /reminders/12` (`HTTP 200`), and removed on `KEYCODE_HOME` -> resume while `reminder-7` remained. |
| `TC-11` | `REQ-006-10` | Sign-Out Cleanup (`signOut`) | `PASS` | Tapping `Sign Out` on Profile removed `notification_request-reminder-7`; `SharedPreferencesNotificationsStore.xml` became `(empty)` with zero pending app alarms. |
| `TC-12` | `REQ-006-11` | Permission Denied & Non-Android Safety | `PASS` | With `POST_NOTIFICATIONS` revoked (`granted=false`), app launched/logged in/refreshed cleanly with `(empty)` store and zero crashes/unhandled rejections; permission restored (`granted=true`); `npx expo export --platform web --output-dir /tmp/feat006-web-check` exported all 16 static routes cleanly (`WEB_EXPORT=PASS`). |

### Post-Test Cleanup Checklist
- [x] Delete all temporary test reminders created during the run (`id=7..12` deleted via `DELETE /reminders/{id}`, `0` remaining).
- [x] Re-grant `POST_NOTIFICATIONS` on `pixel_34` after `TC-12` (`granted=true` restored via `pm grant`).
- [x] Remove temporary test artifacts in `/tmp` (`/tmp/feat006-test`, `/tmp/feat006-web-check`) and `/sdcard/ui.xml`.
- [x] Record background/terminated-state and Android 14 alarm-timing observations for `FEAT-007` ([`../features/007-android-background-push-notification-scheduling.md`](../features/007-android-background-push-notification-scheduling.md)).

### Real-Device / Android 14 Observation (for FEAT-007 & Higher Tiers)
- Without `SCHEDULE_EXACT_ALARM`, Android 14 (API 34) schedules Expo `DATE` triggers as **inexact `RTC_WAKEUP` alarms** (`window=+36.8s` observed on the `+90s` reminder in `TC-05`; `window=+1h0m0s0ms` observed on the `+5h` and `+48h` reminders in `TC-04` and `TC-03`). `FEAT-007` and any time-critical higher escalation tiers (`Medium` / `High`) that require exact delivery timing should account for Android 14 exact-alarm permissions or foreground-service / alarm-clock mechanisms explicitly.
