import type { ReminderSeverity, SchedulableReminder } from './notificationSchedule';

export const PUSH_ANNOUNCEMENT_SOURCE = 'push_announcement';

const LOCAL_REMINDER_SOURCE = 'local_reminder';

/** Returns true when a foreground notification should be presented as a banner/alert. */
export function shouldPresentForegroundNotification(
  data: Record<string, unknown> | undefined,
): boolean {
  return data?.source === LOCAL_REMINDER_SOURCE;
}

export type ParsedBackgroundNotification =
  | { kind: 'ignore'; reason: 'empty_payload' | 'notification_response' | 'loop_guard' }
  | { kind: 'delete'; reminderId: number }
  | { kind: 'refresh_only' }
  | {
      kind: 'upsert';
      announce: boolean;
      announceKind?: 'created' | 'nudge';
      reminder: SchedulableReminder;
      creatorUsername?: string;
    }
  | { kind: 'sync_fallback' };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isReminderSeverity(value: unknown): value is ReminderSeverity {
  return value === 'Low' || value === 'Medium' || value === 'High';
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function parseDataString(raw: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function extractDataObject(record: Record<string, unknown>): Record<string, unknown> | null {
  if (typeof record.dataString === 'string') {
    return parseDataString(record.dataString);
  }
  return Object.keys(record).length > 0 ? record : null;
}

function extractCustomData(payload: Record<string, unknown>): Record<string, unknown> | null {
  if (isRecord(payload.data)) {
    const fromData = extractDataObject(payload.data);
    if (fromData) {
      return fromData;
    }
    if (typeof payload.data.dataString === 'string') {
      // Explicit dataString was present but failed JSON parsing or was not an object.
      return null;
    }
  }

  const notification = payload.notification;
  if (isRecord(notification) && isRecord(notification.request)) {
    const content = notification.request.content;
    if (isRecord(content) && isRecord(content.data)) {
      return extractDataObject(content.data);
    }
  }

  return null;
}

export function parseBackgroundNotificationPayload(payload: unknown): ParsedBackgroundNotification {
  if (!isRecord(payload)) {
    return { kind: 'ignore', reason: 'empty_payload' };
  }

  if ('actionIdentifier' in payload) {
    return { kind: 'ignore', reason: 'notification_response' };
  }

  const customData = extractCustomData(payload);
  if (!customData) {
    return { kind: 'sync_fallback' };
  }

  if (
    customData.source === LOCAL_REMINDER_SOURCE ||
    customData.source === PUSH_ANNOUNCEMENT_SOURCE
  ) {
    return { kind: 'ignore', reason: 'loop_guard' };
  }

  const type = customData.type;
  const reminderId = customData.reminderId;

  if (type === 'reminder_deleted') {
    if (isFiniteNumber(reminderId)) {
      return { kind: 'delete', reminderId };
    }
    return { kind: 'sync_fallback' };
  }

  if (type === 'reminder_in_progress' || type === 'reminder_completed') {
    return { kind: 'refresh_only' };
  }

  if (
    isFiniteNumber(reminderId) &&
    typeof customData.title === 'string' &&
    typeof customData.due_date === 'string' &&
    isReminderSeverity(customData.severity)
  ) {
    const status =
      customData.status === 'Completed'
        ? 'Completed'
        : customData.status === 'InProgress'
          ? 'InProgress'
          : 'Created';
    const creatorId = isFiniteNumber(customData.creator_id) ? customData.creator_id : 0;
    const recipientId = isFiniteNumber(customData.recipient_id) ? customData.recipient_id : 0;
    const creatorUsername =
      typeof customData.creatorUsername === 'string' && customData.creatorUsername.trim().length > 0
        ? customData.creatorUsername.trim()
        : undefined;

    const reminder: SchedulableReminder = {
      id: reminderId,
      title: customData.title,
      ...(typeof customData.description === 'string'
        ? { description: customData.description }
        : {}),
      due_date: customData.due_date,
      severity: customData.severity,
      status,
      creator_id: creatorId,
      recipient_id: recipientId,
    };

    const announceKind: 'created' | 'nudge' | undefined =
      type === 'reminder_nudged'
        ? 'nudge'
        : type === 'reminder_created' || type === undefined
          ? 'created'
          : undefined;
    const announce = announceKind !== undefined && customData.hasDisplayNotification !== true;

    return {
      kind: 'upsert',
      announce,
      ...(announceKind ? { announceKind } : {}),
      reminder,
      ...(creatorUsername ? { creatorUsername } : {}),
    };
  }

  return { kind: 'sync_fallback' };
}
