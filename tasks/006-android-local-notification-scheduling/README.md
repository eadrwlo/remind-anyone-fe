# Atomic Task Cards: `FEAT-006` Android Local Notification Scheduling (Level 1)

## Execution Guide ("Fork-and-Flush")

1. **One card per fresh session:** Pass **ONLY ONE** task card below into a fresh local coding model session (e.g., Qwen3-Coder), along with the target 1–2 file(s) listed in that card's **Allowed files**. Never combine multiple cards or reuse chat history across cards.
2. **Run the gate immediately:** Execute the card's **Verification Gate** command and verify `git diff --name-only` stayed inside **Allowed files**.
3. **Retry cap & escalation:** Max 2 retries with only the compact error output; otherwise escalate to a frontier model.
4. **Checkpoint & flush:** Mark the card `DONE` in the table below, flush the session, and start the next unlocked card.

## References

- **Feature Spec:** [`../../specs/features/006-android-local-notification-scheduling.md`](../../specs/features/006-android-local-notification-scheduling.md)
- **Technical Plan:** [`../../plans/006-android-local-notification-scheduling.md`](../../plans/006-android-local-notification-scheduling.md)
- **Emulator Test Spec:** [`../../specs/tests/006-android-local-notification-scheduling-emulator-tests.md`](../../specs/tests/006-android-local-notification-scheduling-emulator-tests.md)

## Dependency Order

1. **Wave 1 (independent):** `T-01`, `T-02`
2. **Wave 2 (depends on `T-01` + `T-02`):** `T-03`
3. **Wave 3 (independent, depend on `T-03`):** `T-04`, `T-05`, `T-06`
4. **Final Verification:** `TEST-006` (`TC-00` – `TC-12` on AVD `pixel_34`)

## Task Status

| Task | Card | Target File(s) | Depends On | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `T-01` | [`T-01-schedule-helper.md`](./T-01-schedule-helper.md) | `utils/notificationSchedule.ts` | none | `VERIFIED (PASS)` | Verified via `TC-01` (all 10 truth-table cases + ID helpers pass) |
| `T-02` | [`T-02-i18n-keys.md`](./T-02-i18n-keys.md) | `i18n/en.json`, `i18n/pl.json` | none | `VERIFIED (PASS)` | Verified via `TC-00` (EN/PL `notifications.*` key parity OK) |
| `T-03` | [`T-03-notifications-service.md`](./T-03-notifications-service.md) | `services/notifications.ts` | `T-01`, `T-02` | `VERIFIED (PASS)` | Verified via `TC-02` – `TC-12` on `pixel_34` + Web static export |
| `T-04` | [`T-04-root-layout-listeners.md`](./T-04-root-layout-listeners.md) | `app/_layout.tsx` | `T-03` | `VERIFIED (PASS)` | Verified via `TC-05`, `TC-08`, `TC-10`, `TC-12` (`AppState` resume & loop guard) |
| `T-05` | [`T-05-reminders-screen-sync.md`](./T-05-reminders-screen-sync.md) | `app/(tabs)/index.tsx` | `T-03` | `VERIFIED (PASS)` | Verified via `TC-03` – `TC-09` (sync on fetch & cancel on complete) |
| `T-06` | [`T-06-signout-cleanup.md`](./T-06-signout-cleanup.md) | `context/AuthContext.tsx` | `T-03` | `VERIFIED (PASS)` | Verified via `TC-11` (`reminder-*` cleared on `signOut()`) |
