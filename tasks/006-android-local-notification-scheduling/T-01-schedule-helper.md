## Task T-01: Verify pure Level 1 schedule helper
- **Depends on:** none
- **Allowed files (edit ONLY these):**
  - `utils/notificationSchedule.ts`
- **Read-only reference files:**
  - `specs/features/006-android-local-notification-scheduling.md` (Level 1 Timing Truth Table)
- **Requirement refs:** `REQ-006-01`..`REQ-006-04`, `TC-01`

### Goal
Ensure `utils/notificationSchedule.ts` exists as a pure TypeScript module (zero React Native or Expo imports) exporting the Level 1 constants, `SchedulableReminder` interface, deterministic ID helpers, and `computeReminderTriggerDate`. The file already exists on disk — run the verification gate first and only edit if a check fails.

### Pre-Verified Signatures & Imports
```ts
// Zero imports allowed (pure TypeScript)
export const ONE_HOUR_MS = 60 * 60 * 1000;
export const ONE_DAY_MS = 24 * ONE_HOUR_MS;
export const LOCAL_REMINDER_ID_PREFIX = 'reminder-';

export interface SchedulableReminder {
  id: number;
  title: string;
  description?: string;
  due_date: string;
  severity: 'Low' | 'Medium' | 'High';
  status: 'Created' | 'Completed';
  creator_id: number;
  recipient_id: number;
}

export function getReminderNotificationId(reminderId: number): string;
export function isReminderNotificationId(identifier: string): boolean;
export function computeReminderTriggerDate(dueDateIso: string, now?: Date): Date | null;
```

### Contract / Edge Cases
- **Truth table (`remaining = due_date - now`):**
  - `48h` → `due_date - 24h` (`+24h` from `now`)
  - `24h 1m` → `due_date - 24h` (`+1m` from `now`)
  - `24h` exact → `due_date - 1h` (`+23h` from `now`)
  - `5h` → `due_date - 1h` (`+4h` from `now`)
  - `1h 1m` → `due_date - 1h` (`+1m` from `now`)
  - `1h` exact → `due_date` (`+1h` from `now`)
  - `30m` → `due_date` (`+30m` from `now`)
  - `0m` → `null`
  - `-5m` → `null`
  - `"not-a-date"` → `null`
- **ID helpers:** `getReminderNotificationId(42) === 'reminder-42'`, `isReminderNotificationId('reminder-42') === true`, `isReminderNotificationId('other-42') === false`.

### Do NOT
- Do not modify files outside **Allowed files**.
- Do not add any `expo-*` or `react-native` imports.
- Do not rewrite the file if it already passes the gate unchanged.

### Verification Gate (must pass before finishing)
- Command:
  ```bash
  npx tsc utils/notificationSchedule.ts --outDir /tmp/t01-gate --module commonjs --target es2020 --esModuleInterop --strict && node -e '
    const assert = require("assert");
    const {
      computeReminderTriggerDate, getReminderNotificationId,
      isReminderNotificationId, ONE_HOUR_MS,
    } = require("/tmp/t01-gate/notificationSchedule.js");
    const now = new Date("2026-12-19T12:00:00.000Z");
    const MIN = 60 * 1000;
    const isoPlus = (ms) => new Date(now.getTime() + ms).toISOString();
    const cases = [
      ["48h",       isoPlus(48 * ONE_HOUR_MS),       now.getTime() + 24 * ONE_HOUR_MS],
      ["24h 1m",    isoPlus(24 * ONE_HOUR_MS + MIN), now.getTime() + MIN],
      ["24h exact", isoPlus(24 * ONE_HOUR_MS),       now.getTime() + 23 * ONE_HOUR_MS],
      ["5h",        isoPlus(5 * ONE_HOUR_MS),        now.getTime() + 4 * ONE_HOUR_MS],
      ["1h 1m",     isoPlus(ONE_HOUR_MS + MIN),      now.getTime() + MIN],
      ["1h exact",  isoPlus(ONE_HOUR_MS),            now.getTime() + ONE_HOUR_MS],
      ["30m",       isoPlus(30 * MIN),               now.getTime() + 30 * MIN],
      ["0m",        isoPlus(0),                      null],
      ["-5m",       isoPlus(-5 * MIN),               null],
      ["invalid",   "not-a-date",                    null],
    ];
    for (const [label, due, exp] of cases) {
      const got = computeReminderTriggerDate(due, now);
      if (exp === null) assert.strictEqual(got, null, label);
      else assert.strictEqual(got.getTime(), exp, label);
      console.log("PASS:", label);
    }
    assert.strictEqual(getReminderNotificationId(42), "reminder-42");
    assert.strictEqual(isReminderNotificationId("reminder-42"), true);
    assert.strictEqual(isReminderNotificationId("other-42"), false);
    console.log("PASS: ID helpers");
  ' && rm -rf /tmp/t01-gate && npx tsc --noEmit
  ```
- Expected: exit code 0, all 10 truth-table cases + ID helpers print `PASS`.
- Return: short summary of changed files (or "unchanged, verified") and gate result (≤10 lines).
