/*
 * The game's clock helpers: the day (universe brief v2 section 5.7): a day starts at local 04:00, so a day key is the local
 * calendar date of (now minus 4 hours), "YYYY-MM-DD". Reducers never read the clock: callers pass `now` (epoch
 * ms) and `offsetMinutes` (the device's UTC offset at `now`, east positive, from -720 to +840). The offset is
 * passed per call, so a traveller's change of time zone between two days just works.
 */

import { DAY_BOUNDARY_HOURS, UTC_OFFSET_MAX_MINUTES, UTC_OFFSET_MIN_MINUTES } from "@/content/economy/params";

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;

/** Refuses a clock a caller got wrong: a reducer cannot guess a day from a non-finite time or an impossible offset. */
export function assertClock(now: number, offsetMinutes: number): void {
  if (!Number.isFinite(now) || !Number.isSafeInteger(Math.floor(now)) || now < 0) {
    throw new RangeError(`now must be epoch milliseconds, not ${String(now)}`);
  }
  if (!Number.isInteger(offsetMinutes) || offsetMinutes < UTC_OFFSET_MIN_MINUTES || offsetMinutes > UTC_OFFSET_MAX_MINUTES) {
    throw new RangeError(`offsetMinutes must be a whole number from ${UTC_OFFSET_MIN_MINUTES} to ${UTC_OFFSET_MAX_MINUTES}, not ${String(offsetMinutes)}`);
  }
}

/** The day key of an instant at a UTC offset. */
export function dayKey(now: number, offsetMinutes: number): string {
  assertClock(now, offsetMinutes);
  const shifted = new Date(now + offsetMinutes * MS_PER_MINUTE - DAY_BOUNDARY_HOURS * MS_PER_HOUR);
  const pad = (value: number, width: number): string => String(value).padStart(width, "0");
  return `${pad(shifted.getUTCFullYear(), 4)}-${pad(shifted.getUTCMonth() + 1, 2)}-${pad(shifted.getUTCDate(), 2)}`;
}

/** Whole days since 1970-01-01 of a day key. */
export function dayNumber(key: string): number {
  const [year, month, day] = key.split("-").map(Number);
  return Math.round(Date.UTC(year, month - 1, day) / MS_PER_DAY);
}

/** The day key `days` after (or before, when negative) another. */
export function addDays(key: string, days: number): string {
  const date = new Date((dayNumber(key) + days) * MS_PER_DAY);
  return `${String(date.getUTCFullYear()).padStart(4, "0")}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

/** Days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return dayNumber(to) - dayNumber(from);
}

/** The weekday of a day key: 0 is Sunday, 6 is Saturday. */
export function weekdayOf(key: string): number {
  return (((dayNumber(key) + 4) % 7) + 7) % 7;
}
