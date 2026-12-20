# Test Strategy & Traceability Index

This directory tracks durable test specifications and their mapping to automated executable suites in `remind-anyone-fe`.

- **Related Specs:** [`FEAT-006`](../features/006-android-local-notification-scheduling.md), [`FEAT-009`](../features/009-automated-unit-and-emulator-e2e-phase1.md)
- **Technical Plan:** [`plans/009-automated-unit-and-emulator-e2e-phase1.md`](../../plans/009-automated-unit-and-emulator-e2e-phase1.md)
- **Last Updated:** `2026-12-20`

---

## 1. Three-Tier Test Pyramid

| Tier | Scope & Runtime | Gate / Command | Execution Frequency |
| --- | --- | --- | --- |
| **Tier 1: Static & Unit Gate** | TypeScript strict check (`tsc`), ESLint (`expo lint`), and pure Node 24 `node:test` suites (timing truth tables, ID helpers, EN/PL i18n parity). Zero emulator, Metro, or network dependency. | `make test-unit` | Every task card & PR |
| **Tier 2: Android Emulator E2E** | Maestro UI flows (`e2e/flows/*.yaml`) orchestrated by Node 24 TypeScript (`e2e/tests/*.e2e.ts`) against AVD `pixel_34` (API 34). Verifies real UI interactions, `dumpsys notification`, `dumpsys alarm`, `SharedPreferencesNotificationsStore.xml`, and `logcat`. | `make test-e2e-local` | Feature verification & pre-release |
| **Tier 3: Physical-Device Smoke** | Real Android hardware checks for OEM battery optimization, real FCM push receipt, exact-alarm UX (`FEAT-007`), and interactive light/dark/style visual QA. | Manual checklist | Major releases / native upgrades |

---

## 2. `TEST-006` Traceability Matrix (`TC-00` – `TC-12`)

Links [`006-android-local-notification-scheduling-emulator-tests.md`](./006-android-local-notification-scheduling-emulator-tests.md) (`TEST-006`) 1:1 to executable files introduced by `FEAT-009`:

| TC ID | Tier | Scenario | Automated File / Command |
| --- | --- | --- | --- |
| `TC-00` | Tier 1 | Static verification (`tsc`, `lint`, EN/PL `notifications.*` parity, clean `android/` & `package.json`) | `make test-unit` (`utils/__tests__/notificationSchedule.test.ts` checks i18n parity) |
| `TC-01` | Tier 1 | Pure timing unit verification (10 `computeReminderTriggerDate` truth-table rows + ID helpers) | `utils/__tests__/notificationSchedule.test.ts` (`node --test`) |
| `TC-02` | Tier 2 | Notification channels (`reminders-level-1` created + `default` preserved) | `e2e/tests/006-local-notifications.e2e.ts` |
| `TC-03` | Tier 2 | Rule `> 24h` (`+48h`, `Low`) scheduled at `due_date - 24h` | `e2e/tests/006-local-notifications.e2e.ts` |
| `TC-04` | Tier 2 | Rule `1h < remaining <= 24h` (`+5h`, `Medium`) scheduled at `due_date - 1h` | `e2e/tests/006-local-notifications.e2e.ts` |
| `TC-05` | Tier 2 | Rule `<= 1h` (`+90s`, `High`) live delivery (polled `3s`/`180s`) + infinite-loop guard | `e2e/tests/006-local-notifications.e2e.ts` |
| `TC-06` | Tier 2 | Past / expired reminder (`-5m`) not scheduled | `e2e/tests/006-local-notifications.e2e.ts` |
| `TC-07` | Tier 2 | Outgoing reminder ignored on creator device | `e2e/tests/006-local-notifications.e2e.ts` |
| `TC-08` | Tier 2 | Idempotency & deduplication (3x refresh + background/foreground cycle) | `e2e/tests/006-local-notifications.e2e.ts` |
| `TC-09` | Tier 2 | Cancellation on complete (`complete-reminder.yaml`) | `e2e/tests/006-local-notifications.e2e.ts` |
| `TC-10` | Tier 2 | Reconciliation on sender `DELETE` & app resume | `e2e/tests/006-local-notifications.e2e.ts` |
| `TC-11` | Tier 2 | Sign-out cleanup (`sign-out.yaml` clears all `reminder-*`) | `e2e/tests/006-local-notifications.e2e.ts` |
| `TC-12` | Tier 2 | `POST_NOTIFICATIONS` revoked safety + permission restore | `e2e/tests/006-local-notifications.e2e.ts` |

*(Web console / static export checks for `TC-12` remain documented in `TEST-006` and can be run via `make build-web`.)*

---

## 3. Quickstart Commands (Phase 1)

### Tier 1 — Unit & Static Gate (No Emulator)
```bash
make test-unit
```
Runs `npx tsc --noEmit`, `npm run lint`, and `node --test utils/__tests__/notificationSchedule.test.ts`.

### Tier 2 — One-Time Tooling Setup
```bash
make install-maestro
```
Installs Maestro CLI to `~/.maestro/bin/maestro` without `sudo` (uses preinstalled OpenJDK 21).

### Tier 2 — Local Android Emulator E2E (`pixel_34`)
1. Boot the emulator (Terminal 1):
   ```bash
   make emulator
   ```
2. Start Metro with E2E mode enabled (Terminal 2):
   ```bash
   EXPO_PUBLIC_E2E=true make start
   ```
3. Run the automated E2E suite (Terminal 3):
   ```bash
   make test-e2e-local
   ```
   *(Override backend target via `API_URL=http://localhost:8000 make test-e2e-local` when available.)*

---

## 4. Roadmap (Phase 2 & Phase 3)

- **Phase 2 — Hermetic Local Backend & Standalone E2E APK:**
  - Introduce a standalone Gradle `e2e` build variant (`assembleE2e`) with bundled JS so Metro is no longer required during E2E runs.
  - Pair with a hermetic local SQLite-backed FastAPI server (`remind-anyone-be-fastapi`) so tests never touch shared Cloud Run data.
- **Phase 3 — GitHub Actions CI/CD:**
  - Run `make test-unit` on every pull request.
  - Run Tier 2 E2E suites on a KVM-accelerated GitHub Actions Linux Android emulator runner using the standalone `assembleE2e` APK and hermetic backend.
