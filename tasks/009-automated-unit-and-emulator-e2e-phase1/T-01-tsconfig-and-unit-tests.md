## Task T-01: Enable `.ts` imports in `tsconfig.json` and add `node:test` unit suite
- **Depends on:** none
- **Allowed files (edit ONLY these):**
  - `tsconfig.json`
  - `utils/__tests__/notificationSchedule.test.ts`
- **Read-only reference files:**
  - `utils/notificationSchedule.ts` (lines 1–42)
  - `i18n/en.json`, `i18n/pl.json` (`notifications` key)
- **Requirement refs:** `REQ-009-03`, `REQ-009-04`, `TC-00`, `TC-01`

### Goal
Add `"allowImportingTsExtensions": true` to `tsconfig.json` (compatible with `"noEmit": true` from `expo/tsconfig.base`) and create a checked-in Node 24 `node:test` suite verifying all 10 `computeReminderTriggerDate` truth-table rows, ID helper functions, and EN/PL `notifications.*` key parity.

### Pre-Verified Signatures & Imports
`tsconfig.json` lines 2–9:
```json
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "allowImportingTsExtensions": true,
    "paths": { "@/*": ["./*"] }
  },
```
In `utils/__tests__/notificationSchedule.test.ts` (Node `v24.12.0` type-stripping):
```ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  ONE_HOUR_MS,
  computeReminderTriggerDate,
  getReminderNotificationId,
  isReminderNotificationId,
} from '../notificationSchedule.ts';
```

### Contract / Edge Cases
- **Truth table (`now = new Date('2026-12-19T12:00:00.000Z')`, `MIN = 60_000`):**
  - `48h` → `now + 24h`; `24h 1m` → `now + 1m`; `24h` exact → `now + 23h`
  - `5h` → `now + 4h`; `1h 1m` → `now + 1m`; `1h` exact → `now + 1h`; `30m` → `now + 30m`
  - `0m` → `null`; `-5m` → `null`; `'not-a-date'` → `null`
- **ID helpers:** `getReminderNotificationId(42) === 'reminder-42'`, `isReminderNotificationId('reminder-42') === true`, `isReminderNotificationId('other-42') === false`.
- **EN/PL parity:** Read `i18n/en.json` and `i18n/pl.json` via `readFileSync(new URL('../../i18n/en.json', import.meta.url), 'utf8')` and assert non-empty strings for `notifications.channelName`, `notifications.localTitle`, `notifications.localBodyDue`.

### Do NOT
- Do not modify files outside **Allowed files**.
- Do not add npm packages, Jest, Vitest, or JSON import assertions (use `readFileSync`).
- Do not omit `.ts` on relative runtime imports.

### Verification Gate (must pass before finishing)
- Command: `npx tsc --noEmit && node --test utils/__tests__/notificationSchedule.test.ts`
- Expected: exit code 0; all unit tests pass.
- Return: changed files and gate result (≤10 lines).
