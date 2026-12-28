const FIVE_MINUTES_MS = 5 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const DAY_MINUTES = 24 * 60;

export type RelativeDueUnit = 'minutes' | 'hours' | 'days';

export interface DueDateDisplay {
  dateLabel: string;
  timeLabel: string;
  relativeUnit: RelativeDueUnit | null;
  relativeCount: number;
}

export function computeDefaultDueDate(now: Date, offsetHours = 1): Date {
  const offsetTime = now.getTime() + offsetHours * 60 * MINUTE_MS;
  const roundLocalTimeUp = (date: Date): Date => {
    // Keep the offset as elapsed time (so DST transitions are handled by Date),
    // then round the resulting local clock time. Epoch multiples can produce a
    // non-five-minute local value in zones with fractional-hour offsets.
    const minuteWithinBlock = date.getMinutes() % 5;
    const hasSubMinute = date.getSeconds() !== 0 || date.getMilliseconds() !== 0;
    const minutesToAdd =
      minuteWithinBlock === 0 && !hasSubMinute ? 0 : 5 - minuteWithinBlock;
    date.setMinutes(date.getMinutes() + minutesToAdd, 0, 0);
    return date;
  };

  const dueDate = roundLocalTimeUp(new Date(offsetTime));
  if (dueDate.getTime() <= now.getTime()) {
    return roundLocalTimeUp(new Date(now.getTime() + 1));
  }
  return dueDate;
}

export function mergeDatePreservingTime(currentDate: Date, pickedDate: Date): Date {
  const result = new Date(currentDate);
  result.setFullYear(pickedDate.getFullYear(), pickedDate.getMonth(), pickedDate.getDate());
  result.setSeconds(0, 0);
  return result;
}

export function mergeTimePreservingDate(currentDate: Date, pickedTime: Date): Date {
  const result = new Date(currentDate);
  result.setHours(pickedTime.getHours(), pickedTime.getMinutes(), 0, 0);
  return result;
}

export function applyOffsetMinutes(
  currentDate: Date,
  deltaMinutes: number,
  now: Date,
): Date | null {
  if (
    Number.isNaN(currentDate.getTime()) ||
    Number.isNaN(now.getTime()) ||
    !Number.isFinite(deltaMinutes)
  ) {
    return null;
  }

  const base =
    currentDate.getTime() > now.getTime()
      ? currentDate
      : deltaMinutes > 0
        ? now
        : currentDate;
  const result = new Date(base.getTime() + deltaMinutes * MINUTE_MS);
  result.setSeconds(0, 0);

  if (deltaMinutes < 0 && result.getTime() <= now.getTime()) {
    return null;
  }

  return result;
}

export function formatDueDateDisplay(
  date: Date,
  now: Date,
  locale: string,
  todayLabel: string,
  tomorrowLabel: string,
): DueDateDisplay {
  const dateLocale = locale === 'en' ? 'en-GB' : locale;
  const dateFormatter = new Intl.DateTimeFormat(dateLocale, { day: 'numeric', month: 'short' });
  const datePart = dateFormatter.format(date);
  const sameDate = (left: Date, right: Date) =>
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate();

  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const dateLabel = sameDate(date, now)
    ? `${todayLabel}, ${datePart}`
    : sameDate(date, tomorrow)
      ? `${tomorrowLabel}, ${datePart}`
      : datePart;

  const deltaMinutes = Math.ceil((date.getTime() - now.getTime()) / MINUTE_MS);
  let relativeUnit: RelativeDueUnit | null = null;
  let relativeCount = 0;
  if (deltaMinutes > 0) {
    if (deltaMinutes < 60) {
      relativeUnit = 'minutes';
      relativeCount = deltaMinutes;
    } else if (deltaMinutes < DAY_MINUTES) {
      relativeUnit = 'hours';
      relativeCount = Math.round(deltaMinutes / 60);
    } else {
      relativeUnit = 'days';
      relativeCount = Math.round(deltaMinutes / DAY_MINUTES);
    }
  }

  return {
    dateLabel,
    timeLabel: `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`,
    relativeUnit,
    relativeCount,
  };
}
