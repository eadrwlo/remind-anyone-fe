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

const DUMP_SECTION_BOUNDARY_REGEX =
  /\n\s{0,2}(?:Snoozed notifications:|Notification listeners:|Notification assistants:|Ranking Config:|mRanking|Zen Mode:|ZenMode|Aggregated Stats:|Historical Notifications:|Recent notifications:|Notification History|AppSettings:|mArchive\b|GroupHelper|mConditionProviders)/i;

function trimTrailingDumpSections(chunk: string): string {
  const boundaryMatch = DUMP_SECTION_BOUNDARY_REGEX.exec(chunk);
  return boundaryMatch ? chunk.slice(0, boundaryMatch.index) : chunk;
}

function sliceActiveNotificationList(dump: string): string {
  const listStartMatch = /(?:^|\n)\s{0,2}Notification List:\s*\n/.exec(dump);
  if (!listStartMatch) {
    return dump;
  }
  return trimTrailingDumpSections(
    dump.slice(listStartMatch.index + listStartMatch[0].length),
  );
}

function recordMatchesChannel(chunk: string, channelId: string): boolean {
  const escaped = escapeRegExp(channelId);
  return new RegExp(
    `(?:\\bchannel=${escaped}(?![A-Za-z0-9_-])|\\bmId='${escaped}')`,
  ).test(chunk);
}

function summarizeNotificationRecord(chunk: string): string {
  const header = chunk.split('\n', 1)[0]?.trim() ?? 'NotificationRecord';
  const titleMatch = /android\.title=String\s*\(([^)]*)\)/.exec(chunk);
  const textMatch = /android\.text=String\s*\(([^)]*)\)/.exec(chunk);
  const parts = [header];
  if (titleMatch?.[1]) parts.push(`title="${titleMatch[1]}"`);
  if (textMatch?.[1]) parts.push(`text="${textMatch[1]}"`);
  return parts.join(' ');
}

export function extractPostedNotificationRecords(
  dump: string,
  opts?: {
    packageName?: string;
    channelId?: string;
    textIncludes?: string;
  },
): string[] {
  const activeSection = sliceActiveNotificationList(dump);
  const records = activeSection
    .split(/(?=NotificationRecord\()/)
    .filter((chunk) => chunk.startsWith('NotificationRecord('))
    .map(trimTrailingDumpSections);

  return records.filter((chunk) => {
    if (
      opts?.packageName !== undefined &&
      !new RegExp(
        `\\bpkg=${escapeRegExp(opts.packageName)}(?![A-Za-z0-9_.-])`,
      ).test(chunk)
    ) {
      return false;
    }
    if (
      opts?.channelId !== undefined &&
      !recordMatchesChannel(chunk, opts.channelId)
    ) {
      return false;
    }
    if (opts?.textIncludes !== undefined && !chunk.includes(opts.textIncludes)) {
      return false;
    }
    return true;
  });
}

function findPostedNotificationRecords(
  dump: string,
  opts: {
    titleIncludes: string;
    channelId?: string;
  },
): string[] {
  const matchingRecords = extractPostedNotificationRecords(dump, {
    channelId: opts.channelId,
    textIncludes: opts.titleIncludes,
  });

  const targets =
    matchingRecords.length > 0
      ? matchingRecords
      : !dump.includes('NotificationRecord(') &&
          dump.includes(opts.titleIncludes) &&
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

function getMissingHighStylingFields(
  chunk: string,
  opts: {
    colorHex: string;
    category?: string;
  },
): string[] {
  const colorRegex = new RegExp(
    `color=${escapeRegExp(opts.colorHex)}(?![0-9a-f])`,
    'i',
  );
  const customViewRegex =
    /DecoratedCustomViewStyle|\b(?:contentView|bigContentView)=(?!null\b)\S+/;
  const largeIconRegex =
    /(?:android\.largeIcon|mLargeIcon)\s*=\s*(?!null\b)\S+/;

  const missing: string[] = [];
  if (!colorRegex.test(chunk)) {
    missing.push(`color=${opts.colorHex}`);
  }
  if (!customViewRegex.test(chunk)) {
    missing.push('DecoratedCustomViewStyle/contentView/bigContentView');
  }
  if (!largeIconRegex.test(chunk)) {
    missing.push('android.largeIcon/mLargeIcon');
  }
  if (opts.category !== undefined) {
    const categoryRegex = new RegExp(
      `category=${escapeRegExp(opts.category)}(?![A-Za-z0-9_-])`,
      'i',
    );
    if (!categoryRegex.test(chunk)) {
      missing.push(`category=${opts.category}`);
    }
  }
  return missing;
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

  for (const chunk of targets) {
    const missing = getMissingHighStylingFields(chunk, { colorHex });
    assert.equal(
      missing.length,
      0,
      `Posted notification "${opts.titleIncludes}" (${summarizeNotificationRecord(chunk)}) is missing High styling: ${missing.join(', ')}`,
    );
  }
}

export function assertAllChannelNotificationsStyled(
  dump: string,
  opts: {
    channelId: string;
    packageName?: string;
    category?: string;
    colorHex?: string;
  },
): number {
  const records = extractPostedNotificationRecords(dump, {
    channelId: opts.channelId,
    packageName: opts.packageName,
  });
  assert.ok(
    records.length > 0,
    `Expected at least one active NotificationRecord on channel "${opts.channelId}" in dumpsys notification`,
  );

  const colorHex = (opts.colorHex ?? '0xffff1744').toLowerCase();
  const category = opts.category ?? 'reminder';

  for (const record of records) {
    const missing = getMissingHighStylingFields(record, {
      colorHex,
      category,
    });
    assert.equal(
      missing.length,
      0,
      `Active notification on "${opts.channelId}" (${summarizeNotificationRecord(record)}) is missing Neon Red / category styling: ${missing.join(', ')}`,
    );
  }

  return records.length;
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
    const titleMatch = dump.includes('NotificationRecord(')
      ? extractPostedNotificationRecords(dump, {
          channelId: opts.channelId,
          textIncludes: opts.titleIncludes,
        }).length > 0
      : dump.includes(opts.titleIncludes) &&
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
