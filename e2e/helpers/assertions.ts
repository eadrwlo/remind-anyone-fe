import assert from 'node:assert/strict';
import { getPostedNotificationsDump } from './adb.ts';

export interface DecodedScheduledReminder {
  identifier: string;
  channelId: string;
  triggerMs: number;
  data: {
    severity: 'Low' | 'Medium' | 'High';
    source: string;
    reminderId: number;
    [k: string]: unknown;
  };
}

export function decodeScheduledNotificationBase64(
  identifier: string,
  base64Payload: string,
): DecodedScheduledReminder {
  const buf = Buffer.from(base64Payload.replace(/\s/g, ''), 'base64');
  const text = buf.toString('utf8');
  const channelMatch = /reminders-level-[123]/.exec(text);

  if (!channelMatch) {
    throw new Error(
      `Scheduled notification "${identifier}" is missing a reminders-level-[1-3] channel marker`,
    );
  }

  const channelId = channelMatch[0];
  const markerBuf = Buffer.from(channelId, 'utf8');
  const markerIdx = buf.indexOf(markerBuf);
  const triggerOffset = markerIdx + markerBuf.length;
  if (triggerOffset + 8 > buf.length) {
    throw new Error(
      `Scheduled notification "${identifier}" is missing its 8-byte trigger timestamp`,
    );
  }

  const triggerMs = Number(buf.readBigInt64BE(triggerOffset));
  const sourceMatch = /"source"\s*:\s*"local_reminder"/.exec(text);
  if (!sourceMatch) {
    throw new Error(
      `Scheduled notification "${identifier}" is missing local_reminder JSON payload`,
    );
  }

  let data: unknown;
  for (let start = sourceMatch.index; start >= 0; start -= 1) {
    if (text[start] !== '{') continue;

    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let end = start; end < text.length; end += 1) {
      const char = text[end];
      if (inString) {
        if (escaped) escaped = false;
        else if (char === '\\') escaped = true;
        else if (char === '"') inString = false;
        continue;
      }
      if (char === '"') inString = true;
      else if (char === '{') depth += 1;
      else if (char === '}') {
        depth -= 1;
        if (depth === 0) {
          try {
            data = JSON.parse(text.slice(start, end + 1));
          } catch {
            data = undefined;
          }
          break;
        }
      }
    }
    if (data !== undefined) break;
  }

  if (
    !data ||
    typeof data !== 'object' ||
    !('source' in data) ||
    (data as { source?: unknown }).source !== 'local_reminder'
  ) {
    throw new Error(
      `Scheduled notification "${identifier}" is missing local_reminder JSON payload`,
    );
  }

  const payload = data as {
    severity: 'Low' | 'Medium' | 'High';
    source: string;
    reminderId: number;
    [k: string]: unknown;
  };

  return {
    identifier,
    channelId,
    triggerMs,
    data: payload,
  };
}

export function parseScheduledReminderEntries(
  xml: string,
): DecodedScheduledReminder[] {
  const entryPattern =
    /<string\s+name="notification_request-(reminder-\d+(?:-[A-Za-z0-9]+)?)">([^<]+)<\/string>/g;
  const reminders: DecodedScheduledReminder[] = [];
  let match: RegExpExecArray | null;

  while ((match = entryPattern.exec(xml)) !== null) {
    reminders.push(decodeScheduledNotificationBase64(match[1], match[2]));
  }

  return reminders;
}

export function assertChannelConfig(
  dump: string,
  channelId: string,
  expected: {
    importance: number;
    nameIncludes?: string;
    lightColor?: number;
  },
): void {
  const channelIndex = dump.indexOf(channelId);
  assert.notEqual(
    channelIndex,
    -1,
    `Notification channel "${channelId}" was not found in dumpsys notification`,
  );

  const nextChannelIndex = dump.indexOf('NotificationChannel', channelIndex + 1);
  const blockEnd =
    nextChannelIndex === -1 ? dump.length : nextChannelIndex;
  const block = dump.slice(channelIndex, blockEnd);

  const importanceMatch =
    /(?:mImportance|importance)\s*[:=]\s*(\d+)/i.exec(block);
  assert.ok(
    importanceMatch,
    `Notification channel "${channelId}" has no importance value`,
  );
  assert.equal(
    Number(importanceMatch[1]),
    expected.importance,
    `Notification channel "${channelId}" importance expected ${expected.importance}, got ${importanceMatch[1]}`,
  );

  if (expected.nameIncludes !== undefined) {
    assert.ok(
      block.toLowerCase().includes(expected.nameIncludes.toLowerCase()),
      `Notification channel "${channelId}" name does not include "${expected.nameIncludes}"`,
    );
  }

  if (expected.lightColor !== undefined) {
    const lightMatch =
      /(?:mLightColor|lightColor)\s*[:=]\s*(-?\d+)/i.exec(block);
    assert.ok(
      lightMatch,
      `Notification channel "${channelId}" has no light color value`,
    );
    assert.equal(
      Number(lightMatch[1]),
      expected.lightColor,
      `Notification channel "${channelId}" light color expected ${expected.lightColor}, got ${lightMatch[1]}`,
    );
  }
}

export async function pollForPostedNotification(opts: {
  titleIncludes: string;
  channelId?: string;
  intervalMs?: number;
  timeoutMs?: number;
  readDump?: () => string;
}): Promise<string> {
  const intervalMs = opts.intervalMs ?? 3000;
  const timeoutMs = opts.timeoutMs ?? 180000;
  const readDump = opts.readDump ?? getPostedNotificationsDump;
  const startedAt = Date.now();

  for (;;) {
    const dump = readDump();
    const titleMatch =
      dump.includes(opts.titleIncludes) &&
      (opts.channelId === undefined || dump.includes(opts.channelId));
    if (titleMatch) return dump;

    const elapsed = Date.now() - startedAt;
    if (elapsed >= timeoutMs) {
      const channelText =
        opts.channelId === undefined ? '' : ` in channel "${opts.channelId}"`;
      throw new Error(
        `Timed out after ${timeoutMs}ms waiting for posted notification title containing "${opts.titleIncludes}"${channelText}`,
      );
    }

    await new Promise<void>((resolve) =>
      setTimeout(resolve, Math.min(intervalMs, timeoutMs - elapsed)),
    );
  }
}
