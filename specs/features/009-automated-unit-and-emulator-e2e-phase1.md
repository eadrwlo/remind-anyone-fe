# Feature Spec: Automated Unit Gate & Local Android Emulator E2E Harness (Phase 1)

## Metadata

- **Feature ID:** `FEAT-009`
- **Status:** `Implemented`
- **Owner:** `Frontend / QA`
- **Last Updated:** `2026-12-20`
- **Related Specs:** [`006-android-local-notification-scheduling.md`](./006-android-local-notification-scheduling.md) (`FEAT-006`), [`006-android-local-notification-scheduling-emulator-tests.md`](../tests/006-android-local-notification-scheduling-emulator-tests.md) (`TEST-006`), [`CONSTITUTION.md`](../CONSTITUTION.md)
- **Planned Follow-Ups:** Phase 2 (standalone `assembleE2e` APK + hermetic local SQLite FastAPI backend); Phase 3 (GitHub Actions KVM emulator CI/CD workflow)
- **Technical Plan:** [`plans/009-automated-unit-and-emulator-e2e-phase1.md`](../../plans/009-automated-unit-and-emulator-e2e-phase1.md)
- **Atomic Task Cards:** [`tasks/009-automated-unit-and-emulator-e2e-phase1/README.md`](../../tasks/009-automated-unit-and-emulator-e2e-phase1/README.md)
- **Test Strategy & Traceability:** [`specs/tests/README.md`](../tests/README.md)

---

## Goal & Non-Goals

### Goal
Replace ad-hoc inline shell scripts and manual emulator tapping with a repeatable Phase 1 automated verification harness: stable UI `testID` selectors and E2E LogBox suppression, a zero-emulator `make test-unit` gate powered by Node 24 native `node:test`, and a Maestro + Node 24 TypeScript harness (`make test-e2e-local`) that executes `TEST-006` (`TC-02`–`TC-12`) plus `TC-13` against `pixel_34` with zero new `package.json` dependencies.

### Non-Goals
- No new npm dependencies or changes to `package.json` / `package-lock.json`.
- No Gradle or native project changes under `android/` (standalone `assembleE2e` build flavor is deferred to Phase 2).
- No local FastAPI / SQLite backend bootstrap script (deferred to Phase 2).
- No `.github/workflows/` CI/CD pipeline files (deferred to Phase 3).
- No visual UI, layout, typography, color, or theme changes, and no new `i18n/` translation keys.
- No changes to `FEAT-006` notification scheduling semantics or `FEAT-007` headless background delivery.

---

## Developer / Test Flows

1. **Fast local unit gate (`make test-unit`):** Developer or coding agent runs typecheck (`npx tsc --noEmit`), lint (`npm run lint`), and the checked-in `node:test` unit suite (`utils/__tests__/notificationSchedule.test.ts`) with no emulator, Metro server, or network access required.
2. **One-time Maestro CLI setup (`make install-maestro`):** Developer installs Maestro CLI into `~/.maestro/bin/maestro` without `sudo` (reusing preinstalled Java 21).
3. **Local Android emulator E2E run (`make test-e2e-local`):** With Metro serving (`make start`), developer executes `e2e/tests/006-local-notifications.e2e.ts` via `node --test`, which runs fast-fail prerequisite checks for Maestro CLI and Metro (`8081`), automatically boots `pixel_34` (`QT_QPA_PLATFORM=xcb`, `-gpu swiftshader_indirect`, `-no-snapshot-load`) and waits for boot completion if no Android emulator is running (or reuses an already-running emulator), clears app state (`pm clear`), drives UI interactions via Maestro `id:` flows, asserts Android system state via ADB/XML/logcat, cleans up every created reminder and permission change on exit, and shuts down the emulator in `after()` if the harness started it (leaving pre-existing emulators running).

---

## Behavioral Requirements (EARS)

- **`REQ-009-01`:** WHEN rendering the Welcome, Login, Tab Bar, Reminders, and Profile screens, the app SHALL expose every stable `testID` defined in the Selector Contract Table below and concise `accessibilityLabel`s on icon-only action buttons (checkmark, delete, create FAB) with zero visual, layout, or theme changes.
- **`REQ-009-02`:** IF `process.env.EXPO_PUBLIC_E2E === 'true'`, WHEN the app initializes and renders `LoginScreen`, the app SHALL call `LogBox.ignoreAllLogs(true)` in `app/_layout.tsx` to prevent overlay banners from intercepting E2E taps, AND SHALL render the `login-dev` button alongside `__DEV__` builds (`__DEV__ || process.env.EXPO_PUBLIC_E2E === 'true'`).
- **`REQ-009-03`:** WHEN executing the unit test suite (`utils/__tests__/notificationSchedule.test.ts`), the suite SHALL run directly under Node 24 `node --test` and verify all 10 `computeReminderTriggerDate` truth-table rows (`FEAT-006`), all deterministic ID helper assertions (`getReminderNotificationId`, `isReminderNotificationId`), and EN/PL `notifications.*` key parity (`channelName`, `localTitle`, `localBodyDue`).
- **`REQ-009-04`:** WHEN running `make test-unit`, the target SHALL execute `npx tsc --noEmit`, `npm run lint`, and `node --test utils/__tests__/notificationSchedule.test.ts` with zero emulator, ADB, Metro, or network dependencies.
- **`REQ-009-05`:** WHEN executing any Maestro YAML flow under `e2e/flows/*.yaml`, the flow SHALL target `appId: com.wlodek14a.remindanyonefe` and locate interactive elements strictly by `id:` (`testID`) selectors — zero raw pixel coordinate taps or swipes.
- **`REQ-009-06`:** WHEN the Node 24 E2E helpers (`e2e/helpers/`) execute, they SHALL authenticate and manage tracked test reminders via the backend REST API, inspect Android `dumpsys notification`, `dumpsys alarm`, `SharedPreferencesNotificationsStore.xml` (decoding base64 Java-serialized `reminders-level-1` + 8-byte big-endian int64 trigger timestamps and embedded UTF-8 JSON `data`), and `logcat`, and poll live posted notifications every `3s` up to a `180s` timeout to accommodate Android 14 inexact alarm batching.
- **`REQ-009-07`:** WHEN running `e2e/tests/006-local-notifications.e2e.ts`, the suite SHALL automate `TC-02` through `TC-13` (with `TC-02`–`TC-12` mapped 1:1 to [`TEST-006`](../tests/006-android-local-notification-scheduling-emulator-tests.md)), covering notification channels, `+48h`/`+5h`/`+90s` rules, live delivery and loop guard, past and outgoing exclusion, idempotency, completion/deletion/sign-out cleanup, `POST_NOTIFICATIONS` denial safety, and `TC-13` verifying that when the app is backgrounded, a newly created incoming reminder does not schedule a local notification and does not bring the app to the foreground (documenting `FEAT-006` interim behavior prior to `FEAT-007` headless background push).
- **`REQ-009-08`:** WHEN any E2E test completes or fails mid-run, deterministic teardown (`try/finally` and `after` hook) SHALL delete every reminder ID created during the run and restore `android.permission.POST_NOTIFICATIONS` to `granted`.
- **`REQ-009-09`:** IF Maestro CLI is absent (`PATH` and `~/.maestro/bin/maestro`) or Metro is unreachable on port `8081` when `e2e/tests/006-local-notifications.e2e.ts` starts, the harness SHALL fail fast before booting an emulator or creating backend data with an actionable remediation message naming `make install-maestro` or `make start`. IF no Android emulator is running and ready after those fast-fail checks pass, the Node harness SHALL automatically boot `pixel_34` (configurable via `E2E_AVD`, with `QT_QPA_PLATFORM=xcb`, `-gpu swiftshader_indirect`, `-no-snapshot-load`), wait for boot completion and PackageManager readiness, clear app state (`pm clear`), run the tests, and shut down the emulator in `after()` (and on interruption) ONLY if the harness started it — reusing an already-running emulator without killing it.

### Selector Contract Table

| `testID` | Screen / Component | Element Role / Purpose | Notes |
| --- | --- | --- | --- |
| `welcome-get-started` | `app/(auth)/welcome.tsx` | Primary CTA (`AppButton`) navigating to Login | Spread via `TouchableOpacityProps` |
| `login-google` | `app/(auth)/login.tsx` | Google Sign-In CTA (`AppButton`) | Spread via `TouchableOpacityProps` |
| `login-dev` | `app/(auth)/login.tsx` | Dev/E2E login button (`signIn('test-token')`) | Rendered when `__DEV__ \|\| EXPO_PUBLIC_E2E === 'true'` |
| `tab-reminders` | `app/(tabs)/_layout.tsx` | Bottom tab button for `index` (Reminders) | Uses `tabBarButtonTestID` (`@react-navigation/bottom-tabs` v7) |
| `tab-friends` | `app/(tabs)/_layout.tsx` | Bottom tab button for `friends` | Uses `tabBarButtonTestID` |
| `tab-profile` | `app/(tabs)/_layout.tsx` | Bottom tab button for `profile` | Uses `tabBarButtonTestID` |
| `reminders-tab-incoming` | `app/(tabs)/index.tsx` | Segment pill switching to `received` reminders | `TouchableOpacity` |
| `reminders-tab-outgoing` | `app/(tabs)/index.tsx` | Segment pill switching to `sent` reminders | `TouchableOpacity` |
| `reminders-list` | `app/(tabs)/index.tsx` | `FlatList` displaying filtered reminders | Supports pull-to-refresh flow |
| `reminder-card-${id}` | `app/(tabs)/index.tsx` | Reminder card container (`View`) | Dynamic ID per reminder |
| `reminder-complete-${id}` | `app/(tabs)/index.tsx` | Icon-only checkmark button (`markCompleted`) | Add `accessibilityLabel` + `accessibilityRole="button"` |
| `reminder-delete-${id}` | `app/(tabs)/index.tsx` | Icon-only trash button (`deleteReminder`) | Add `accessibilityLabel` + `accessibilityRole="button"` |
| `reminders-fab-create` | `app/(tabs)/index.tsx` | Icon-only floating `+` button (`/reminders/create`) | `accessibilityLabel={t('createReminder.title')}` |
| `profile-sign-out` | `app/(tabs)/profile.tsx` | Sign Out CTA (`AppButton`) | Spread via `TouchableOpacityProps` |

---

## API & Data Contract

- **Backend Endpoints Reused (no new backend routes):**
  - `POST /auth/login` (`{ id_token: "test-token" }`) → `testuser` bearer token.
  - `POST /auth/token` (`username=test_sender&password=dev`, form-encoded) → `test_sender` bearer token.
  - `GET /auth/me` → resolves user IDs (`testuser`, `test_sender`).
  - `POST /friends/` → ensures friendship (`test_sender` ↔ `testuser`, idempotent).
  - `GET /reminders/`, `POST /reminders/`, `DELETE /reminders/:id` → creates, inspects, and tears down test reminders.
- **Android Device Store Contract (`expo-notifications` `~0.32.16`):**
  - `shared_prefs/expo.modules.notifications.SharedPreferencesNotificationsStore.xml` stores each scheduled entry under `<string name="notification_request-reminder-<id>">` as base64-encoded Java serialization bytes.
  - The 8-byte big-endian int64 trigger epoch (`triggerMs`) immediately follows UTF-8 `"reminders-level-1"`, and the custom payload JSON (`{"severity":...,"source":"local_reminder","reminderId":...}`) appears inline as UTF-8 JSON.
- **Environment Variables:** `API_URL` (optional; defaults to `EXPO_PUBLIC_API_URL` or Cloud Run prod URL), `EXPO_PUBLIC_E2E` (`'true'` enables LogBox suppression and `login-dev`), `REMINDER_ID` (passed to Maestro `complete-reminder.yaml`).

---

## UI, Platform (Web vs Android) & Privacy Impact

- **UI / Styling:** Zero visual changes; preserves the 3-card shuffled deck on Welcome, light/dark & style switchers, logo sizing, and `#1E6DAC` brand cobalt accent per [`STYLE-RULES.md`](../../STYLE-RULES.md).
- **Platform:** `testID` props are harmless on Web/iOS and used natively by Android UIAutomator / Maestro. `LogBox.ignoreAllLogs(true)` is gated behind `EXPO_PUBLIC_E2E === 'true'`. `e2e/` and `utils/__tests__/` execute exclusively under Node 24 CLI and are excluded from app runtime bundles.
- **Localization (`i18n`):** No new translation keys added; existing `notifications.*` EN/PL parity is enforced automatically by the unit suite.
- **Privacy / GDPR:** No new permissions, no contacts access (`READ_CONTACTS`), no production data changes, and no updates to `public/privacy/` or `public/delete-account/`. E2E runs track and delete all created test reminders via `DELETE /reminders/:id`.

---

## Verification Checklist

- [x] All 14 `testID` values in the Selector Contract Table are wired across the 6 UI files with zero visual regressions.
- [x] `EXPO_PUBLIC_E2E === 'true'` suppresses LogBox and renders `login-dev` alongside `__DEV__`.
- [x] `make test-unit` passes (`npx tsc --noEmit`, `npm run lint`, and `node --test utils/__tests__/notificationSchedule.test.ts` — all 10 truth-table rows, ID helpers, and EN/PL `notifications.*` parity).
- [x] `e2e/flows/*.yaml` use `id:` selectors only (zero coordinate taps).
- [x] `e2e/helpers/assertions.ts` passes synthetic base64 Java-serialization decoder self-test.
- [x] `e2e/tests/006-local-notifications.e2e.ts` automates `TC-02`–`TC-13` (including `TC-13` verifying that when the app is backgrounded, a newly created incoming reminder does not schedule a local notification and does not bring the app to the foreground) with `try/finally` + `after` cleanup and fast prerequisite failures.
- [x] Zero diff on `package.json`, `package-lock.json`, `android/`, and `i18n/`.
- [x] No secrets or untracked credentials committed.
