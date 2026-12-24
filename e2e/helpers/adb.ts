import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

export const APP_PACKAGE = 'com.wlodek14a.remindanyonefe';
export const MAIN_ACTIVITY = `${APP_PACKAGE}/.MainActivity`;
export const STORE_XML_PATH =
  'shared_prefs/expo.modules.notifications.SharedPreferencesNotificationsStore.xml';

function adbArgs(args: string[]): string[] {
  const serial = process.env.ANDROID_SERIAL?.trim();
  return serial ? ['-s', serial, ...args] : ['-e', ...args];
}

function runAdb(args: string[]): string {
  return execFileSync('adb', adbArgs(args), {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isEmulatorReady(): boolean {
  try {
    const state = runAdb(['get-state']);
    if (state !== 'device') {
      return false;
    }

    const bootCompleted = runAdb(['shell', 'getprop', 'sys.boot_completed']);
    return bootCompleted === '1';
  } catch {
    return false;
  }
}

export function resolveEmulatorBinary(): string {
  const candidates: string[] = [];
  if (process.env.ANDROID_HOME) {
    candidates.push(path.join(process.env.ANDROID_HOME, 'emulator', 'emulator'));
  }
  if (process.env.ANDROID_SDK_ROOT) {
    candidates.push(
      path.join(process.env.ANDROID_SDK_ROOT, 'emulator', 'emulator'),
    );
  }
  candidates.push(
    path.join(os.homedir(), 'android-sdk', 'emulator', 'emulator'),
  );

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  try {
    const whichResult = execFileSync('which', ['emulator'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (whichResult && existsSync(whichResult)) {
      return whichResult;
    }
  } catch {
    // Emulator binary may not be on PATH.
  }

  throw new Error(
    'Android emulator binary not found. Checked ANDROID_HOME/emulator/emulator, ANDROID_SDK_ROOT/emulator/emulator, ~/android-sdk/emulator/emulator, and PATH ("which emulator").',
  );
}

export function pmClear(): void {
  runAdb(['shell', 'pm', 'clear', APP_PACKAGE]);
}

export interface EmulatorHandle {
  startedByHarness: boolean;
  stop: () => Promise<void>;
}

function isPackageManagerReady(): boolean {
  try {
    const output = runAdb(['shell', 'pm', 'path', APP_PACKAGE]);
    return output.length > 0;
  } catch {
    return false;
  }
}

export async function ensureEmulatorReady(opts?: {
  avdName?: string;
  timeoutMs?: number;
}): Promise<EmulatorHandle> {
  const avdName = opts?.avdName ?? process.env.E2E_AVD ?? 'pixel_34';
  const timeoutMs = opts?.timeoutMs ?? 180_000;

  if (isEmulatorReady()) {
    return {
      startedByHarness: false,
      stop: async () => {},
    };
  }

  const emulatorBinary = resolveEmulatorBinary();
  const child: ChildProcess = spawn(
    emulatorBinary,
    ['-avd', avdName, '-gpu', 'swiftshader_indirect', '-no-snapshot-load'],
    {
      env: { ...process.env, QT_QPA_PLATFORM: 'xcb' },
      stdio: 'ignore',
      detached: true,
    },
  );
  child.unref();

  let childExited = false;
  let exitDetail = '';
  let spawnError: Error | undefined;

  child.once('exit', (code, signal) => {
    childExited = true;
    exitDetail = `code=${code ?? 'null'}, signal=${signal ?? 'null'}`;
  });

  child.once('error', (error) => {
    childExited = true;
    spawnError = error;
  });

  let stopPromise: Promise<void> | undefined;
  const stop = (): Promise<void> => {
    if (!stopPromise) {
      stopPromise = (async () => {
        try {
          runAdb(['emu', 'kill']);
        } catch {
          // Best-effort graceful emulator shutdown.
        }

        const stopDeadline = Date.now() + 15_000;
        while (Date.now() < stopDeadline) {
          if (!isEmulatorReady() && (childExited || child.exitCode !== null)) {
            return;
          }
          await sleep(500);
        }

        if (!childExited && child.exitCode === null) {
          if (child.pid !== undefined) {
            try {
              process.kill(-child.pid, 'SIGTERM');
            } catch {
              // Process group may already be gone; fall back to child.kill.
            }
          }
          try {
            child.kill('SIGTERM');
          } catch {
            // Process may already be terminated.
          }
        }
      })();
    }
    return stopPromise;
  };

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (spawnError) {
      await stop();
      throw new Error(
        `Failed to start Android emulator "${avdName}" (${emulatorBinary}): ${spawnError.message}`,
      );
    }
    if (childExited) {
      await stop();
      throw new Error(
        `Android emulator "${avdName}" exited early during startup (${exitDetail}).`,
      );
    }
    if (isEmulatorReady() && isPackageManagerReady()) {
      return {
        startedByHarness: true,
        stop,
      };
    }
    await sleep(2000);
  }

  await stop();
  throw new Error(
    `Timed out after ${timeoutMs}ms waiting for Android emulator "${avdName}" to boot and initialize PackageManager for ${APP_PACKAGE}.`,
  );
}

export function assertEmulatorReady(): void {
  try {
    const state = runAdb(['get-state']);
    if (state !== 'device') {
      throw new Error(`ADB reported emulator state "${state}"`);
    }

    const bootCompleted = runAdb(['shell', 'getprop', 'sys.boot_completed']);
    if (bootCompleted !== '1') {
      throw new Error('Android boot is not complete');
    }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Android emulator is not ready (${detail}). Start or boot it with "make emulator" before running E2E tests.`,
    );
  }
}

export function assertMetroReachable(
  port = 8081,
  host = '127.0.0.1',
): Promise<void> {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });

    const finish = (error?: Error): void => {
      socket.removeAllListeners();
      socket.destroy();
      if (error) {
        reject(
          new Error(
            `Metro is unreachable at ${host}:${port} (${error.message}). Start it with "make start" before running E2E tests.`,
          ),
        );
      } else {
        resolve();
      }
    };

    socket.setTimeout(2500);
    socket.once('connect', () => finish());
    socket.once('timeout', () => finish(new Error('connection timed out')));
    socket.once('error', (error) => finish(error));
  });
}

export function reversePort(port: number): void {
  runAdb(['reverse', `tcp:${port}`, `tcp:${port}`]);
}

export function pmGrant(permission: string): void {
  runAdb(['shell', 'pm', 'grant', APP_PACKAGE, permission]);
}

export function pmRevoke(permission: string): void {
  runAdb(['shell', 'pm', 'revoke', APP_PACKAGE, permission]);
}

export function getNotificationChannelsDump(): string {
  return runAdb(['shell', 'dumpsys', 'notification', '--noredact']);
}

export function getPostedNotificationsDump(): string {
  return runAdb(['shell', 'dumpsys', 'notification', '--noredact']);
}

export function getScheduledStoreXml(): string {
  try {
    return runAdb([
      'shell',
      'run-as',
      APP_PACKAGE,
      'cat',
      STORE_XML_PATH,
    ]);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    if (
      detail.includes('No such file or directory') ||
      detail.includes('does not exist') ||
      detail.includes('ENOENT')
    ) {
      return '';
    }
    return '';
  }
}

export function clearScheduledStore(): void {
  try {
    runAdb([
      'shell',
      'run-as',
      APP_PACKAGE,
      'sh',
      '-c',
      `rm -f "${STORE_XML_PATH}"`,
    ]);
  } catch {
    // The store may not exist yet; clearing it is intentionally best-effort.
  }
}

export function getAlarmsDump(): string {
  return runAdb(['shell', 'dumpsys', 'alarm']);
}

export function clearLogcat(): void {
  execFileSync('adb', adbArgs(['logcat', '-c']), {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

export function getLogcat(): string {
  return runAdb([
    'logcat',
    '-d',
    '-s',
    'ReactNativeJS:V',
    'ExpoNotifications:V',
  ]);
}

export function sendAppToBackground(): void {
  runAdb(['shell', 'input', 'keyevent', 'KEYCODE_HOME']);
}

export function launchApp(): void {
  runAdb(['shell', 'am', 'start', '-n', MAIN_ACTIVITY]);
}

export function getForegroundWindowDump(): string {
  return runAdb(['shell', 'dumpsys', 'window']);
}

export function isAppInForeground(): boolean {
  const dump = getForegroundWindowDump();
  const focusLines = dump
    .split('\n')
    .filter((line) => /mCurrentFocus|mFocusedApp/.test(line));
  if (focusLines.length > 0) {
    return focusLines.some((line) => line.includes(APP_PACKAGE));
  }
  const activityDump = runAdb(['shell', 'dumpsys', 'activity', 'activities']);
  return activityDump
    .split('\n')
    .filter((line) => /mResumedActivity|topResumedActivity/.test(line))
    .some((line) => line.includes(APP_PACKAGE));
}
