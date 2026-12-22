## Task T-08: Implement `006-local-notifications.e2e.ts` suite and `Makefile` targets
- **Depends on:** `T-01`, `T-02`, `T-03`, `T-04`, `T-05`, `T-06`, `T-07a`, `T-07b`
- **Allowed files (edit ONLY these):**
  - `e2e/tests/006-local-notifications.e2e.ts`
  - `Makefile`
- **Read-only reference files:**
  - `e2e/helpers/adb.ts`, `e2e/helpers/api.ts`, `e2e/helpers/assertions.ts`, `e2e/helpers/maestro.ts`
  - `specs/tests/006-android-local-notification-scheduling-emulator-tests.md` (`TC-02`–`TC-12`)
- **Requirement refs:** `REQ-009-04`, `REQ-009-07`, `REQ-009-08`, `REQ-009-09`

### Goal
Create the Node 24 `node:test` E2E suite automating `TC-02` through `TC-12` against `pixel_34`, and append `.PHONY` targets `test-unit`, `install-maestro`, and `test-e2e-local` to `Makefile`.

### Pre-Verified Anchors & Imports
In `e2e/tests/006-local-notifications.e2e.ts` (relative `.ts` imports for Node 24 type-stripping):
```ts
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import {
  APP_PACKAGE, assertEmulatorReady, assertMetroReachable, clearLogcat,
  getAlarmsDump, getLogcat, getNotificationChannelsDump, getScheduledStoreXml,
  launchApp, pmGrant, pmRevoke, reversePort, sendAppToBackground,
} from '../helpers/adb.ts';
import { createE2eApiClient } from '../helpers/api.ts';
import {
  assertChannelConfig, parseScheduledReminderEntries, pollForPostedNotification,
} from '../helpers/assertions.ts';
import { assertMaestroInstalled, runMaestroFlow } from '../helpers/maestro.ts';
```
Append at bottom of `Makefile` (after line 88 `deploy`):
```makefile
# === Testing & E2E ===
.PHONY: test-unit install-maestro test-e2e-local

# Tier 1: static checks and pure Node unit tests (no emulator required)
test-unit:
	npx tsc --noEmit
	npm run lint
	node --test utils/__tests__/notificationSchedule.test.ts

# One-time Maestro CLI install (no sudo; uses preinstalled Java 21)
install-maestro:
	curl -Ls "https://get.maestro.mobile.dev" | bash

# Tier 2: Android emulator E2E suite (requires pixel_34 + EXPO_PUBLIC_E2E=true make start)
test-e2e-local:
	node --test e2e/tests/006-local-notifications.e2e.ts
```

### Contract / Edge Cases
- **`before()` fail-fast checks:** Call `assertMaestroInstalled()`, `assertEmulatorReady()`, `await assertMetroReachable(8081)`, `reversePort(8081)`, `pmGrant('android.permission.POST_NOTIFICATIONS')`, authenticate `testuser` & `test_sender`, ensure friendship, and run `e2e/flows/login-dev.yaml`.
- **Sequential scenarios (`concurrency: 1`):**
  - `TC-02`: channel `reminders-level-1` (`importance: 3`, `lightColor: -14783060`) + `default` preserved (`importance: 5`).
  - `TC-03`: `+48h` `Low` → `triggerMs` ≈ `due - 24h` (`±2000ms`), `channelId === 'reminders-level-1'`, `data.source === 'local_reminder'`, alarm present.
  - `TC-04`: `+5h` `Medium` → `triggerMs` ≈ `due - 1h` (`±2000ms`), `data.severity === 'Medium'`.
  - `TC-05`: `clearLogcat()`, `+90s` `High` → verify scheduled at `due_date` (`±2000ms`), then `pollForPostedNotification({ titleIncludes: 'TC05 Live Fire', channelId: 'reminders-level-1', intervalMs: 3000, timeoutMs: 180000 })`, assert no duplicate entry or loop in store/logcat.
  - `TC-06`: past `-5m` reminder (or skip creation assertion if backend rejects past `due_date`) absent from store.
  - `TC-07`: outgoing `+3h` reminder created by `testuser` absent from store.
  - `TC-08`: 3x `refresh-reminders.yaml` + `sendAppToBackground()`/`launchApp()` → exactly 1 entry per active incoming ID.
  - `TC-09`: `complete-reminder.yaml` with `{ REMINDER_ID }` cancels that entry while keeping `+48h`.
  - `TC-10`: create `+10h`, sync, confirm present, `deleteReminder`, background/resume → entry removed.
  - `TC-11`: `sign-out.yaml` removes ALL `reminder-*` entries from store.
  - `TC-12`: `try/finally` around `pmRevoke('android.permission.POST_NOTIFICATIONS')`, login/refresh → empty store, zero crashes; `finally` always restores `pmGrant('android.permission.POST_NOTIFICATIONS')`.
- **`after()` teardown:** Always call `pmGrant('android.permission.POST_NOTIFICATIONS')` and `await api.cleanupCreatedReminders(senderToken)` (and clean any outgoing reminder ID created by `testuser`).

### Do NOT
- Do not modify files outside **Allowed files**.
- Do not change existing `Makefile` targets.
- Do not omit `try/finally` permission restoration or reminder cleanup.

### Verification Gate (must pass before finishing)
- Command: `make test-unit`
- Expected: exit code 0; `tsc`, `lint`, and `node --test utils/__tests__/notificationSchedule.test.ts` pass.
- Return: changed files and gate result (≤10 lines).
