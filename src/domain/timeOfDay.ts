/**
 * Pure time-of-day helpers for the reminder time picker (ticket 57).
 *
 * A time of day is a `{ hour, minute }` pair in 24-hour time; its stored form
 * (the settings store's `reminderTime`) is the "HH:MM" string that
 * `formatTime` writes and `parseTime` reads. The wheel geometry helpers turn a
 * scrolling list's content offset into the index of the value resting in the
 * centre band, and back.
 */

export type TimeOfDay = { hour: number; minute: number };

/** Every hour of a 24-hour day, zero-padded: the hour wheel's values. */
export const HOURS: readonly string[] = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));

/** Every minute of an hour, zero-padded: the minute wheel's values. */
export const MINUTES: readonly string[] = Array.from({ length: 60 }, (_, m) => String(m).padStart(2, '0'));

/** The time the picker opens on when the stored time is not a valid one. */
export const DEFAULT_REMINDER_TIME: TimeOfDay = { hour: 20, minute: 0 };

function isWholeNumberInRange(value: number, max: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= max;
}

/** "HH:MM" for a real 24-hour time, or null when either part is out of range. */
export function formatTime(hour: number, minute: number): string | null {
  if (!isWholeNumberInRange(hour, 23) || !isWholeNumberInRange(minute, 59)) return null;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** Parses "H:MM"/"HH:MM" into a 24-hour time, or null when it is not a real time. */
export function parseTime(value: string): TimeOfDay | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

/**
 * The index of the value resting in a wheel's centre band for a content
 * `offset`, rounded to the nearest item. `count` clamps the result into the
 * list, so an overshoot or a rubber-band past either end reads as the first
 * or the last value.
 */
export function wheelIndex(offset: number, itemHeight: number, count: number): number {
  if (itemHeight <= 0) return 0;
  const index = Math.round(offset / itemHeight);
  return Math.min(Math.max(index, 0), count - 1);
}

/** The content offset that puts `index` in a wheel's centre band. */
export function wheelOffset(index: number, itemHeight: number): number {
  return index * itemHeight;
}
