import assert from 'node:assert/strict';
import { getPostedNotificationsDump } from './adb.ts';

export interface DecodedScheduledReminder {
  identifier: string;
  channelId: string;
  triggerMs: number;
  rawText: string;
  rawBase64: string;
  data: {
    severity: 'Low' | 'Medium' | 'High';
    source: string;
    reminderId: number;
    slotKey?: string;
    [k: string]: unknown;
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function decodeScheduledNotificationBase64(
  identifier: string,
  base64Payload: string,
): DecodedScheduledReminder {
  const normalizedBase64 = base64Payload.replace(/\s/g, '');
  const buf = Buffer.from(normalizedBase64, 'base64');
  const text = buf.toString('utf8');
  const channelMatch = /reminders-level-[123](?:-v2)?/.exec(text);

  if (!channelMatch) {
    throw new Error(
      `Scheduled notification "${identifier}" is missing a reminders-level-[1-3](-v2) channel marker`,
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
    slotKey?: string;
    [k: string]: unknown;
  };

  return {
    identifier,
    channelId,
    triggerMs,
    rawText: text,
    rawBase64: normalizedBase64,
    data: payload,
  };
}

export function assertScheduledEntryHasColor(
  entry: DecodedScheduledReminder,
  hexColor: string,
  argbInt32: number,
): void {
  const buf = Buffer.from(entry.rawBase64, 'base64');
  const int32Buf = Buffer.alloc(4);
  int32Buf.writeInt32BE(argbInt32, 0);

  const hasBinaryColor = buf.includes(int32Buf);
  const hasStringColor =
    entry.rawText.toUpperCase().includes(hexColor.toUpperCase()) ||
    entry.rawText.includes(String(argbInt32));

  assert.ok(
    hasBinaryColor || hasStringColor,
    `Scheduled notification "${entry.identifier}" does not contain serialized color ${hexColor} (${argbInt32})`,
  );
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
    importance: number | number[];
    nameIncludes?: string;
    lightColor?: number;
    vibrationPattern?: number[];
    vibrationContains?: number[];
  },
): void {
  const channelRegex = new RegExp(
    `${escapeRegExp(channelId)}(?![A-Za-z0-9_-])`,
  );
  const channelMatch = channelRegex.exec(dump);
  assert.ok(
    channelMatch,
    `Notification channel "${channelId}" was not found in dumpsys notification`,
  );

  const channelIndex = channelMatch.index;
  const nextChannelIndex = dump.indexOf(
    'NotificationChannel',
    channelIndex + channelId.length,
  );
  const blockEnd =
    nextChannelIndex === -1 ? dump.length : nextChannelIndex;
  const block = dump.slice(channelIndex, blockEnd);

  const importanceMatch =
    /(?:mImportance|importance)\s*[:=]\s*(\d+)/i.exec(block);
  assert.ok(
    importanceMatch,
    `Notification channel "${channelId}" has no importance value`,
  );
  const allowedImportances = Array.isArray(expected.importance)
    ? expected.importance
    : [expected.importance];
  assert.ok(
    allowedImportances.includes(Number(importanceMatch[1])),
    `Notification channel "${channelId}" importance expected ${allowedImportances.join(' or ')}, got ${importanceMatch[1]}`,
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

  if (
    expected.vibrationPattern !== undefined ||
    expected.vibrationContains !== undefined
  ) {
    const vibrationMatch =
      /(?:mVibration|vibrationPattern)\s*[:=]\s*\[([^\]]+)\]/i.exec(block);
    assert.ok(
      vibrationMatch,
      `Notification channel "${channelId}" has no vibration pattern`,
    );
    const actualPattern = vibrationMatch[1]
      .split(',')
      .map((part) => Number(part.trim()))
      .filter((n) => !Number.isNaN(n));

    if (expected.vibrationPattern !== undefined) {
      assert.deepEqual(
        actualPattern,
        expected.vibrationPattern,
        `Notification channel "${channelId}" vibration expected [${expected.vibrationPattern.join(', ')}], got [${actualPattern.join(', ')}]`,
      );
    }

    if (expected.vibrationContains !== undefined) {
      const needle = expected.vibrationContains.join(',');
      const haystack = actualPattern.join(',');
      assert.ok(
        haystack.includes(needle),
        `Notification channel "${channelId}" vibration [${actualPattern.join(', ')}] does not contain [${expected.vibrationContains.join(', ')}]`,
      );
    }
  }
}

export function assertChannelAbsent(dump: string, channelId: string): void {
  const channelRegex = new RegExp(
    `${escapeRegExp(channelId)}(?![A-Za-z0-9_-])`,
  );
  assert.doesNotMatch(
    dump,
    channelRegex,
    `Expected obsolete notification channel "${channelId}" to be absent`,
  );
}

function findPostedNotificationRecords(
  dump: string,
  opts: {
    titleIncludes: string;
    channelId?: string;
  },
): string[] {
  const recordChunks = dump.split(/(?=NotificationRecord\()/);
  const matchingRecords = recordChunks.filter(
    (chunk) =>
      chunk.startsWith('NotificationRecord(') &&
      chunk.includes(opts.titleIncludes) &&
      (opts.channelId === undefined || chunk.includes(opts.channelId)),
  );

  const targets =
    matchingRecords.length > 0
      ? matchingRecords
      : dump.includes(opts.titleIncludes) &&
          (opts.channelId === undefined || dump.includes(opts.channelId))
        ? [dump]
        : [];

  assert.ok(
    targets.length > 0,
    `Posted notification containing "${opts.titleIncludes}"${opts.channelId ? ` on channel "${opts.channelId}"` : ''} was not found in dumpsys notification`,
  );

  return targets;
}

export function assertPostedNotificationCategory(
  dump: string,
  opts: {
    titleIncludes: string;
    channelId?: string;
    category: string;
  },
): void {
  const targets = findPostedNotificationRecords(dump, opts);

  const categoryRegex = new RegExp(
    `category=${escapeRegExp(opts.category)}(?![A-Za-z0-9_-])`,
    'i',
  );
  assert.ok(
    targets.some((chunk) => categoryRegex.test(chunk)),
    `Posted notification "${opts.titleIncludes}" did not include category=${opts.category}`,
  );
}

export function assertPostedHighNotificationStyling(
  dump: string,
  opts: {
    titleIncludes: string;
    channelId?: string;
    colorHex?: string;
  },
): void {
  const targets = findPostedNotificationRecords(dump, opts);
  const colorHex = (opts.colorHex ?? '0xffff1744').toLowerCase();
  const colorRegex = new RegExp(
    `color=${escapeRegExp(colorHex)}(?![0-9a-f])`,
    'i',
  );
  const customViewRegex =
    /DecoratedCustomViewStyle|\b(?:contentView|bigContentView)=(?!null\b)\S+/;
  const largeIconRegex =
    /(?:android\.largeIcon|mLargeIcon)\s*=\s*(?!null\b)\S+/;

  const matchingStyled = targets.filter(
    (chunk) =>
      colorRegex.test(chunk) &&
      customViewRegex.test(chunk) &&
      largeIconRegex.test(chunk),
  );

  if (matchingStyled.length === 0) {
    assert.ok(
      targets.some((chunk) => colorRegex.test(chunk)),
      `Posted notification "${opts.titleIncludes}" did not include color=${colorHex}`,
    );
    assert.ok(
      targets.some((chunk) => customViewRegex.test(chunk)),
      `Posted notification "${opts.titleIncludes}" did not include DecoratedCustomViewStyle, contentView=, or bigContentView=`,
    );
    assert.ok(
      targets.some((chunk) => largeIconRegex.test(chunk)),
      `Posted notification "${opts.titleIncludes}" did not include android.largeIcon or mLargeIcon`,
    );
    assert.fail(
      `Posted notification "${opts.titleIncludes}" did not satisfy all High styling checks on a single NotificationRecord`,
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
