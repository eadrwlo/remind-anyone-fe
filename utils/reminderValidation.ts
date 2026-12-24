/**
 * Checks whether a reminder due date is strictly in the future relative to `now`.
 */
export function isDueDateInFuture(dueDate: Date, now: Date = new Date()): boolean {
  return !Number.isNaN(dueDate.getTime()) && !Number.isNaN(now.getTime()) && dueDate.getTime() > now.getTime();
}
