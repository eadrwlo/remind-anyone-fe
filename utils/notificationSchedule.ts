export const ONE_MINUTE_MS = 60 * 1000;
export const FIVE_MINUTES_MS = 5 * ONE_MINUTE_MS;
export const TEN_MINUTES_MS = 10 * ONE_MINUTE_MS;
export const FIFTEEN_MINUTES_MS = 15 * ONE_MINUTE_MS;
export const THIRTY_MINUTES_MS = 30 * ONE_MINUTE_MS;
export const ONE_HOUR_MS = 60 * ONE_MINUTE_MS;
export const SIX_HOURS_MS = 6 * ONE_HOUR_MS;
export const TWELVE_HOURS_MS = 12 * ONE_HOUR_MS;
export const ONE_DAY_MS = 24 * ONE_HOUR_MS;
export const LOCAL_REMINDER_ID_PREFIX = 'reminder-';

export type ReminderSeverity = 'Low' | 'Medium' | 'High';

export type NotificationSlotKey =
  | '24h'
  | '12h'
  | '6h'
  | '1h'
  | '30m'
  | '15m'
  | '10m'
  | '5m'
  | '1m'
  | '0m'
  | 'overdue5m';

export interface ScheduledSlot {
  slotKey: NotificationSlotKey;
  offsetMs: number;
  triggerDate: Date;
}

export interface SchedulableReminder {
  id: number;
  title: string;
  description?: string;
  due_date: string;
  severity: ReminderSeverity;
  status: 'Created' | 'InProgress' | 'Completed';
  creator_id: number;
  recipient_id: number;
}

type SlotDefinition = Readonly<{
  slotKey: NotificationSlotKey;
  offsetMs: number;
}>;

export const OVERDUE_FIVE_MINUTES_SLOT: SlotDefinition = {
  slotKey: 'overdue5m',
  offsetMs: -FIVE_MINUTES_MS,
};

export const MEDIUM_REMINDER_SLOTS: readonly SlotDefinition[] = [
  { slotKey: '24h', offsetMs: ONE_DAY_MS },
  { slotKey: '6h', offsetMs: SIX_HOURS_MS },
  { slotKey: '1h', offsetMs: ONE_HOUR_MS },
  { slotKey: '15m', offsetMs: FIFTEEN_MINUTES_MS },
  { slotKey: '0m', offsetMs: 0 },
  OVERDUE_FIVE_MINUTES_SLOT,
];

export const HIGH_REMINDER_SLOTS: readonly SlotDefinition[] = [
  { slotKey: '24h', offsetMs: ONE_DAY_MS },
  { slotKey: '12h', offsetMs: TWELVE_HOURS_MS },
  { slotKey: '1h', offsetMs: ONE_HOUR_MS },
  { slotKey: '30m', offsetMs: THIRTY_MINUTES_MS },
  { slotKey: '10m', offsetMs: TEN_MINUTES_MS },
  { slotKey: '5m', offsetMs: FIVE_MINUTES_MS },
  { slotKey: '1m', offsetMs: ONE_MINUTE_MS },
  { slotKey: '0m', offsetMs: 0 },
  OVERDUE_FIVE_MINUTES_SLOT,
];

const MULTI_SLOT_CONFIGS: Readonly<Record<'Medium' | 'High', readonly SlotDefinition[]>> = {
  Medium: MEDIUM_REMINDER_SLOTS,
  High: HIGH_REMINDER_SLOTS,
};

export const LOW_REMINDER_FALLBACK_SLOTS: readonly NotificationSlotKey[] = ['24h', '1h', '0m'];

export interface PriorityLevelGuide {
  severity: ReminderSeverity;
  slotKeys: readonly NotificationSlotKey[];
  isSingleFallback: boolean;
}

/** Returns UI guide metadata for each priority level derived directly from scheduling constants. */
export function getPriorityLevelGuides(): readonly PriorityLevelGuide[] {
  return [
    {
      severity: 'Low',
      slotKeys: LOW_REMINDER_FALLBACK_SLOTS,
      isSingleFallback: true,
    },
    {
      severity: 'Medium',
      slotKeys: MEDIUM_REMINDER_SLOTS.map((s) => s.slotKey),
      isSingleFallback: false,
    },
    {
      severity: 'High',
      slotKeys: HIGH_REMINDER_SLOTS.map((s) => s.slotKey),
      isSingleFallback: false,
    },
  ];
}

export function getReminderNotificationId(reminderId: number): string {
  return `${LOCAL_REMINDER_ID_PREFIX}${reminderId}`;
}

export function getReminderSlotNotificationId(
  reminderId: number,
  slotKey: NotificationSlotKey,
): string {
  return `${LOCAL_REMINDER_ID_PREFIX}${reminderId}-${slotKey}`;
}

export function isReminderNotificationId(identifier: string): boolean {
  return identifier.startsWith(LOCAL_REMINDER_ID_PREFIX);
}

/** Matches both legacy `reminder-${id}` and multi-slot `reminder-${id}-*` without prefix collisions. */
export function isReminderNotificationForId(identifier: string, reminderId: number): boolean {
  const baseId = getReminderNotificationId(reminderId);
  return identifier === baseId || identifier.startsWith(`${baseId}-`);
}

function resolveLowReminderSlot(dueMs: number, remainingMs: number): ScheduledSlot {
  if (remainingMs > ONE_DAY_MS) {
    return { slotKey: '24h', offsetMs: ONE_DAY_MS, triggerDate: new Date(dueMs - ONE_DAY_MS) };
  }
  if (remainingMs > ONE_HOUR_MS) {
    return { slotKey: '1h', offsetMs: ONE_HOUR_MS, triggerDate: new Date(dueMs - ONE_HOUR_MS) };
  }
  return { slotKey: '0m', offsetMs: 0, triggerDate: new Date(dueMs) };
}

export function computeReminderTriggerDate(dueDateIso: string, now?: Date): Date | null {
  const dueMs = new Date(dueDateIso).getTime();
  const nowMs = (now ?? new Date()).getTime();
  if (Number.isNaN(dueMs) || Number.isNaN(nowMs)) {
    return null;
  }

  const remainingMs = dueMs - nowMs;
  if (remainingMs <= 0) {
    return null;
  }
  return resolveLowReminderSlot(dueMs, remainingMs).triggerDate;
}

/** Computes chronologically ordered future notification slots for the given reminder severity. */
export function computeReminderTriggerDates(
  dueDateIso: string,
  severity: ReminderSeverity,
  now?: Date,
): ScheduledSlot[] {
  const dueMs = new Date(dueDateIso).getTime();
  const nowMs = (now ?? new Date()).getTime();
  if (Number.isNaN(dueMs) || Number.isNaN(nowMs)) {
    return [];
  }

  if (dueMs + FIVE_MINUTES_MS <= nowMs) {
    return [];
  }

  const overdueSlot: ScheduledSlot = {
    slotKey: 'overdue5m',
    offsetMs: -FIVE_MINUTES_MS,
    triggerDate: new Date(dueMs + FIVE_MINUTES_MS),
  };

  if (severity === 'Low') {
    if (dueMs > nowMs) {
      return [resolveLowReminderSlot(dueMs, dueMs - nowMs), overdueSlot];
    }
    return [overdueSlot];
  }

  const slotDefs = MULTI_SLOT_CONFIGS[severity];
  if (!slotDefs) {
    return dueMs > nowMs ? [resolveLowReminderSlot(dueMs, dueMs - nowMs), overdueSlot] : [overdueSlot];
  }

  return slotDefs
    .filter((slot) => dueMs - slot.offsetMs > nowMs)
    .map((slot) => ({
      slotKey: slot.slotKey,
      offsetMs: slot.offsetMs,
      triggerDate: new Date(dueMs - slot.offsetMs),
    }));
}

/** Computes future notification slots for a reminder unless it has already been completed. */
export function computeSchedulableReminderSlots(
  reminder: Pick<SchedulableReminder, 'due_date' | 'severity' | 'status'>,
  now?: Date,
): ScheduledSlot[] {
  if (reminder.status === 'Completed') {
    return [];
  }
  return computeReminderTriggerDates(reminder.due_date, reminder.severity, now);
}
