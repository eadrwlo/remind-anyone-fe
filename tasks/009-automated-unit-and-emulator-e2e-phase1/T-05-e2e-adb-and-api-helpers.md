## Task T-05: Create Node 24 E2E ADB and REST API helpers
- **Depends on:** none
- **Allowed files (edit ONLY these):**
  - `e2e/helpers/adb.ts`
  - `e2e/helpers/api.ts`
- **Read-only reference files:**
  - `specs/tests/006-android-local-notification-scheduling-emulator-tests.md` (§2.4–§2.5)
- **Requirement refs:** `REQ-009-06`, `REQ-009-08`, `REQ-009-09`

### Goal
Create pure Node 24 TypeScript helpers (built-in `node:child_process`, `node:net`, and global `fetch`) for Android emulator ADB control/inspection and backend REST API test-data management with automatic created-reminder tracking and cleanup.

### Pre-Verified Signatures & Imports
`e2e/helpers/adb.ts`:
```ts
import { execFileSync } from 'node:child_process';
import net from 'node:net';

export const APP_PACKAGE = 'com.wlodek14a.remindanyonefe';
export const MAIN_ACTIVITY = `${APP_PACKAGE}/.MainActivity`;
export const STORE_XML_PATH = 'shared_prefs/expo.modules.notifications.SharedPreferencesNotificationsStore.xml';

export function assertEmulatorReady(): void; // checks adb -e get-state === 'device' & sys.boot_completed === '1'; actionable error mentioning `make emulator`
export function assertMetroReachable(port?: number, host?: string): Promise<void>; // TCP probe (default 8081, 127.0.0.1); actionable error mentioning `make start`
export function reversePort(port: number): void;
export function pmGrant(permission: string): void;
export function pmRevoke(permission: string): void;
export function getNotificationChannelsDump(): string;
export function getPostedNotificationsDump(): string;
export function getScheduledStoreXml(): string; // returns '' if file does not exist yet
export function getAlarmsDump(): string;
export function clearLogcat(): void;
export function getLogcat(): string; // logcat -d -s ReactNativeJS:V ExpoNotifications:V
export function sendAppToBackground(): void; // input keyevent KEYCODE_HOME
export function launchApp(): void; // am start -n MAIN_ACTIVITY
```
`e2e/helpers/api.ts`:
```ts
export const DEFAULT_API_URL = 'https://remindanyone-109055600533.us-central1.run.app';
export interface E2eReminder {
  id: number; title: string; description?: string; due_date: string;
  severity: 'Low' | 'Medium' | 'High'; status: 'Created' | 'Completed';
  creator_id: number; recipient_id: number;
}
export interface CreateReminderInput {
  title: string; description?: string; due_date: string;
  severity: 'Low' | 'Medium' | 'High'; recipient_id: number;
}
export function createE2eApiClient(baseUrl?: string): {
  baseUrl: string;
  createdReminderIds: Set<number>;
  loginTestUser(): Promise<string>; // POST /auth/login { id_token: 'test-token' }
  loginSender(): Promise<string>;   // POST /auth/token form username=test_sender&password=dev
  getMe(token: string): Promise<{ id: number; username: string }>;
  ensureFriendship(senderToken: string, friendIdentifier?: string): Promise<void>; // POST /friends/ (ignore already-friends 4xx)
  listReminders(token: string): Promise<E2eReminder[]>;
  createReminder(token: string, input: CreateReminderInput): Promise<E2eReminder>; // records id in createdReminderIds
  deleteReminder(token: string, id: number): Promise<void>; // ignores 404, removes id from set
  cleanupCreatedReminders(token: string): Promise<void>; // best-effort delete for every tracked id; logs failures without throwing
};
```

### Contract / Edge Cases
- **Fast-fail messages:** Missing/unbooted emulator error mentions `make emulator`; unreachable Metro error mentions `make start`.
- **No shell injection:** Always use `execFileSync('adb', ['-e', ...])` — never string-interpolated `execSync`.
- **Empty store safety:** `getScheduledStoreXml()` handles `No such file or directory` gracefully by returning `''`.
- **Base URL:** `baseUrl ?? process.env.API_URL ?? process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API_URL`.

### Do NOT
- Do not modify files outside **Allowed files**.
- Do not install npm packages or import React Native / Expo modules.
- Do not use TS enums or parameter properties (Node 24 type-stripping).

### Verification Gate (must pass before finishing)
- Command: `npx tsc --noEmit`
- Expected: exit code 0, zero errors.
- Return: created files and gate result (≤10 lines).
