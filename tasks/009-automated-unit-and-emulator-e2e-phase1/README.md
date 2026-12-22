# Atomic Task Cards: `FEAT-009` Automated Unit Gate & Local Android Emulator E2E Harness (Phase 1)

## Execution Guide ("Fork-and-Flush")

1. **One card per fresh session:** Hand **ONLY ONE** task card below into a fresh coding session along with its **Allowed files** (strictly ≤2 files per card). Do not carry chat history or compiler logs across cards.
2. **Run the gate immediately:** Execute the card's **Verification Gate** command and confirm `git status --short` / `git diff --name-only` stayed strictly inside **Allowed files**.
3. **Retry cap & escalation:** Allow at most **2 retries** using only the compact error output; escalate to a frontier model on repeated failure.
4. **Checkpoint & flush:** Mark the card `DONE` in the table below, flush the session, and launch the next unlocked card.

## References

- **Feature Spec:** [`../../specs/features/009-automated-unit-and-emulator-e2e-phase1.md`](../../specs/features/009-automated-unit-and-emulator-e2e-phase1.md) (`FEAT-009`)
- **Technical Plan:** [`../../plans/009-automated-unit-and-emulator-e2e-phase1.md`](../../plans/009-automated-unit-and-emulator-e2e-phase1.md)
- **Test Strategy & Traceability:** [`../../specs/tests/README.md`](../../specs/tests/README.md)
- **Test Spec (`TEST-006`):** [`../../specs/tests/006-android-local-notification-scheduling-emulator-tests.md`](../../specs/tests/006-android-local-notification-scheduling-emulator-tests.md)

## Wave Execution Order

1. **Wave 1 (parallel, no deps):** `T-01`, `T-02`, `T-03`, `T-04`, `T-05`
2. **Wave 2 (parallel):** `T-06` (after `T-05`), `T-07a` (after `T-02`, `T-03`, `T-04`), `T-07b` (after `T-04`)
3. **Wave 3 (final integration):** `T-08` (after `T-01`–`T-07b`)

## Task Status

| Task | Card | Allowed Files (≤2) | Depends On | Wave | Status |
| --- | --- | --- | --- | --- | --- |
| `T-01` | [`T-01-tsconfig-and-unit-tests.md`](./T-01-tsconfig-and-unit-tests.md) | `tsconfig.json`, `utils/__tests__/notificationSchedule.test.ts` | none | 1 | `PENDING` |
| `T-02` | [`T-02-auth-and-logbox-testids.md`](./T-02-auth-and-logbox-testids.md) | `app/_layout.tsx`, `app/(auth)/welcome.tsx` | none | 1 | `PENDING` |
| `T-03` | [`T-03-login-and-tabs-testids.md`](./T-03-login-and-tabs-testids.md) | `app/(auth)/login.tsx`, `app/(tabs)/_layout.tsx` | none | 1 | `PENDING` |
| `T-04` | [`T-04-reminders-and-profile-testids.md`](./T-04-reminders-and-profile-testids.md) | `app/(tabs)/index.tsx`, `app/(tabs)/profile.tsx` | none | 1 | `PENDING` |
| `T-05` | [`T-05-e2e-adb-and-api-helpers.md`](./T-05-e2e-adb-and-api-helpers.md) | `e2e/helpers/adb.ts`, `e2e/helpers/api.ts` | none | 1 | `PENDING` |
| `T-06` | [`T-06-e2e-assertions-and-maestro-helper.md`](./T-06-e2e-assertions-and-maestro-helper.md) | `e2e/helpers/assertions.ts`, `e2e/helpers/maestro.ts` | `T-05` | 2 | `PENDING` |
| `T-07a` | [`T-07a-maestro-auth-flows.md`](./T-07a-maestro-auth-flows.md) | `e2e/flows/login-dev.yaml`, `e2e/flows/sign-out.yaml` | `T-02`, `T-03`, `T-04` | 2 | `PENDING` |
| `T-07b` | [`T-07b-maestro-reminder-flows.md`](./T-07b-maestro-reminder-flows.md) | `e2e/flows/refresh-reminders.yaml`, `e2e/flows/complete-reminder.yaml` | `T-04` | 2 | `PENDING` |
| `T-08` | [`T-08-e2e-suite-and-makefile.md`](./T-08-e2e-suite-and-makefile.md) | `e2e/tests/006-local-notifications.e2e.ts`, `Makefile` | `T-01`–`T-07b` | 3 | `PENDING` |
