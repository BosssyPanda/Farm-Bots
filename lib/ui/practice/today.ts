/** Today's day key (the day turns at 04:00 local), read at each use: a page left open past 04:00 must not go on with yesterday. */
import { dayKey } from "@/lib/game/clock";

export function todayKey(now: number = Date.now()): string {
  return dayKey(now, -new Date(now).getTimezoneOffset());
}
