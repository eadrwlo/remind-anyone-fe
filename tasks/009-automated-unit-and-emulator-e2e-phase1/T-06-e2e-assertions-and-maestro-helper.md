## Task T-06: Create Android notification assertion & Maestro runner helpers
- **Depends on:** `T-05`
- **Allowed files (edit ONLY these):**
  - `e2e/helpers/assertions.ts`
  - `e2e/helpers/maestro.ts`
- **Read-only reference files:**
  - `e2e/helpers/adb.ts` (for `getPostedNotificationsDump`)
  - `specs/features/009-automated-unit-and-emulator-e2e-phase1.md` (API & Data Contract)
- **Requirement refs:** `REQ-009-05`, `REQ-009-06`, `REQ-009-09`

### Goal
Create `e2e/helpers/assertions.ts` to decode `expo-notifications` `~0.32.16` base64 Java-serialized `SharedPreferencesNotificationsStore.xml` entries, verify notification channels, and poll live posted notifications for Android 14 inexact alarms (`3s` interval / `180s` timeout). Create `e2e/helpers/maestro.ts` to resolve and invoke Maestro YAML flows.

### Pre-Verified Signatures & Imports
`e2e/helpers/assertions.ts`:
```ts
import assert from 'node:assert/strict';
import { getPostedNotificationsDump } from './adb.ts';

export interface DecodedScheduledReminder {
  identifier: string;   // e.g. "reminder-7"
  channelId: string;    // "reminders-level-1"
  triggerMs: number;    // 8-byte BE int64 immediately after UTF-8 "reminders-level-1"
  data: { severity: 'Low' | 'Medium' | 'High'; source: string; reminderId: number; [k: string]: unknown };
}

export function decodeScheduledNotificationBase64(identifier: string, base64Payload: string): DecodedScheduledReminder;
export function parseScheduledReminderEntries(xml: string): DecodedScheduledReminder[];
export function assertChannelConfig(dump: string, channelId: string, expected: { importance: number; nameIncludes?: string; lightColor?: number }): void;
export async function pollForPostedNotification(opts: {
  titleIncludes: string;
  channelId?: string;
  intervalMs?: number; // default 3000
  timeoutMs?: number;  // default 180000
  readDump?: () => string; // default getPostedNotificationsDump
}): Promise<string>;
```
`e2e/helpers/maestro.ts`:
```ts
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function resolveMaestroBinary(): string | null; // check PATH via `which maestro`, then `${os.homedir()}/.maestro/bin/maestro`
export function assertMaestroInstalled(): string; // throws actionable error mentioning `make install-maestro`
export function runMaestroFlow(flowPath: string, env?: Record<string, string>): void; // execFileSync(bin, ['test', ...envArgs, flowPath]) with ['-e', 'K=V']
```

### Contract / Edge Cases
- **Binary XML format (`expo-notifications` `~0.32.16`):**
  - XML entries match `<string name="notification_request-(reminder-\d+)">([^<]+)</string>`.
  - Decode base64 (stripping whitespace) to `Buffer`. Find UTF-8 `"reminders-level-1"` (`CHANNEL_MARKER`). Read `Number(buf.readBigInt64BE(markerIdx + markerBuf.length))` as `triggerMs`.
  - Locate `"source":"local_reminder"` in UTF-8 string, scan outward to the enclosing `{...}` JSON object, and `JSON.parse` it into `data`. Throw descriptive errors if marker or JSON payload is missing.
- **Polling:** `pollForPostedNotification` checks every `3000ms` up to `180000ms` to tolerate Android 14 inexact alarm batching (`+36.8s` observed on `+90s` reminders).
- **Relative imports:** Use `.ts` extension on `./adb.ts` for Node 24 type-stripping.

### Do NOT
- Do not modify files outside **Allowed files**.
- Do not add npm dependencies or use TS enums / parameter properties.

### Verification Gate (must pass before finishing)
- Command:
  ```bash
  npx tsc --noEmit && node --input-type=module -e '
    import assert from "node:assert/strict";
    import { decodeScheduledNotificationBase64 } from "./e2e/helpers/assertions.ts";
    const ts = 1797848243135n;
    const triggerBuf = Buffer.alloc(8);
    triggerBuf.writeBigInt64BE(ts, 0);
    const json = JSON.stringify({ severity: "Low", source: "local_reminder", reminderId: 7 });
    const raw = Buffer.concat([Buffer.from("HDR"), Buffer.from("reminders-level-1"), triggerBuf, Buffer.from("MID"), Buffer.from(json), Buffer.from("END")]);
    const got = decodeScheduledNotificationBase64("reminder-7", raw.toString("base64"));
    assert.equal(got.channelId, "reminders-level-1");
    assert.equal(got.triggerMs, Number(ts));
    assert.equal(got.data.reminderId, 7);
    assert.equal(got.data.source, "local_reminder");
    assert.equal(got.data.severity, "Low");
    console.log("PASS decoder self-test");
  '
  ```
- Expected: exit code 0, prints `PASS decoder self-test`.
- Return: created files and gate result (≤10 lines).
