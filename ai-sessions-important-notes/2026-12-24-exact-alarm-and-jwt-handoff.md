# Session Handoff — 2026-12-24: Exact Alarm Live Check & 30-Min JWT Expiry Bug

## 1. Live Exact-Alarm Test to Verify on Reconnected Phone

- **Device:** Samsung Galaxy A56 (`SM_A566B`, serial `RZGL30HCWLX`)
- **Installed App:** `com.wlodek14a.remindanyonefe` **`1.0.11` (`versionCode=15`)**, UID `u0a496`
- **Permissions verified at `13:48`:**
  - `POST_NOTIFICATIONS`: `granted=true`
  - `SCHEDULE_EXACT_ALARM`: `allow` (`appops`)
- **Active Test Reminder:** **`Jeheh`** sent by `patryk.kochelski` (High severity, due **`2026-12-24 14:50:00`** local `Europe/Warsaw`).
- **Scheduled Exact Alarms (`window=0`, `exactAllowReason=permission`) observed at `13:48`:**
  1. `2026-12-24 13:50:00.000` (`-1h`)
  2. `2026-12-24 14:40:00.000` (`-10m`)
  3. `2026-12-24 14:45:00.000` (`-5m`)
  4. `2026-12-24 14:49:00.000` (`-1m`)
  5. `2026-12-24 14:50:00.000` (`0m` due)

*(Note: A second High reminder `Coś` from `patryk.kochelski` due `2026-12-25 14:50:00` also has 7 exact alarms starting `2026-12-24 14:50:00`.)*

### Commands to Check Actual Delivery Times When Reconnected

```bash
# 1. Check exact AlarmManager delivery history (compare origWhen vs rtc)
adb -d shell dumpsys alarm | grep -iE "u0a496:|NOTIFICATION_EVENT|1798116600000|1798119600000|1798119900000|1798120140000|1798120200000"

# 2. Check active notifications in the shade and their posted timestamps
adb -d shell dumpsys notification --noredact | awk '/NotificationRecord.*com\.wlodek14a\.remindanyonefe/,/mRuleChannelReason/' | grep -E "NotificationRecord|android\.title=|android\.text=|mId=|when=|tag="
```

**What to look for:**
- Did slots `14:40`, `14:45`, `14:49`, `14:50` fire on time (`rtc ≈ origWhen`), or did Android Deep Doze's ~9-minute `setExactAndAllowWhileIdle` throttle / Samsung One UI bunch `14:45` + `14:49` + `14:50` together?
- If bunched or delayed under Doze, activate **`FEAT-013` Track 1** (Battery → Unrestricted shortcut) or **Track 2** (`AlarmManager.setAlarmClock()`).

---

## 2. Open Bug Discovered — 30-Minute JWT Expiry (`401 Unauthorized`)

- **Symptom:** Cloud Run logs showed `GET /reminders/ HTTP/1.1 401 Unauthorized` repeatedly from the phone (`5.173.218.35`) ~48 minutes after sign-in, causing the Reminders tab to silently fail to refresh new reminders (even though headless FCM pushes still scheduled local alarms).
- **Root Cause:**
  1. **Backend:** `/home/user/repos/others/remind-anyone-be-fastapi/app/core/config.py` sets `ACCESS_TOKEN_EXPIRE_MINUTES: int = 30`.
  2. **Frontend:** `services/api.ts` has no `401` response interceptor to clear the expired token and trigger re-authentication.
- **Proposed Fix (Next Session):**
  - Increase backend JWT expiry (e.g., 30 days for mobile sessions or implement refresh tokens) in `remind-anyone-be-fastapi/app/core/config.py`.
  - Add an Axios `401` response interceptor in `services/api.ts` (wired to `AuthContext.signOut`) so expired sessions never fail silently.

---

## 3. Completed Today & Ready Next Steps

- **Completed & Shipped:**
  - Backend `Friendship.created_at` & `Reminder.created_at` UTC timezone fix (`18ec0ce`), slim Cloud Run deploy (`4m12s` → `1m22s`), and Google profile picture automatic sync (`REQ-010-14`, `8a25964`, deployed on Cloud Run revision `remindanyone-00005-22d`).
  - Frontend `FEAT-011` Approach 2 (`SCHEDULE_EXACT_ALARM`, first-startup `ExactAlarmPromptModal`, Kotlin `ExactAlarmModule` + Expo config plugin, Profile live `Enabled`/`Disabled` badge, `make test-e2e-exact-alarm` 3/3 passing), published to Google Play Internal Testing as **`1.0.11` (`versionCode=15`)** (`91f8f97`).
- **Ready to Pick Up Next:**
  - **`FEAT-012` (High-Priority Notification Escalation):** [`specs/features/012-high-priority-notification-escalation.md`](../specs/features/012-high-priority-notification-escalation.md), [`plans/012-high-priority-notification-escalation.md`](../plans/012-high-priority-notification-escalation.md), and 4 Android demo videos in `docs/demos/012-high-priority-notification-escalation/` (awaiting choice of Option A, B, or C).
  - **`FEAT-013` (Future Reliability & Alarm Enhancements):** [`specs/features/013-notification-reliability-and-alarm-future.md`](../specs/features/013-notification-reliability-and-alarm-future.md).
