import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function resolveMaestroBinary(): string | null {
  try {
    const whichResult = execFileSync('which', ['maestro'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (whichResult && existsSync(whichResult)) return whichResult;
  } catch {
    // Maestro may only be installed in the default user-local location.
  }

  const localBinary = path.join(
    os.homedir(),
    '.maestro',
    'bin',
    'maestro',
  );
  return existsSync(localBinary) ? localBinary : null;
}

export function assertMaestroInstalled(): string {
  const binary = resolveMaestroBinary();
  if (!binary) {
    throw new Error(
      'Maestro is not installed. Install it with "make install-maestro" before running E2E tests.',
    );
  }
  return binary;
}

function resolveTargetDevice(): string | null {
  const explicitDevice =
    process.env.MAESTRO_DEVICE?.trim() || process.env.ANDROID_SERIAL?.trim();
  if (explicitDevice) return explicitDevice;

  try {
    const serial = execFileSync('adb', ['-e', 'get-serialno'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (serial && serial !== 'unknown') return serial;
  } catch {
    // Fall back to Maestro's default device selection when no emulator serial is available.
  }

  return null;
}

export function runMaestroFlow(
  flowPath: string,
  env?: Record<string, string>,
): void {
  const binary = assertMaestroInstalled();
  const deviceId = resolveTargetDevice();
  const deviceArgs = deviceId ? ['--device', deviceId] : [];
  const envArgs: string[] = [];
  if (env) {
    for (const [key, value] of Object.entries(env)) {
      envArgs.push('-e', `${key}=${value}`);
    }
  }

  execFileSync(binary, ['test', ...deviceArgs, ...envArgs, flowPath], {
    stdio: 'inherit',
  });
}
