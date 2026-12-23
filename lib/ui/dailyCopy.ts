/**
 * The words of the daily goal and the streak (owner's pick "Sun over the island", 23 Dec 2026). PROPOSALS: the owner sees the list before
 * it reaches the game. Plain, digits, no warning and no word about losing anything. "Rest day saved" is what the rules call a freeze;
 * "day off" is the weekday the player picks.
 */
export const DAILY_COPY = {
  goalLabel: "Daily goal",
  goalDone: "Daily goal done",
  xpOf: (xp: number, goal: number): string => `${xp} of ${goal} XP`,
  streak: (count: number): string => (count === 0 ? "0 days in a row" : count === 1 ? "1 day in a row" : `${count} days in a row`),
  restSaved: (freezes: number): string => (freezes <= 0 ? "" : freezes === 1 ? "1 rest day saved" : `${freezes} rest days saved`),
  startLine: "A day counts at 15 XP",
  moment: (days: number): string => (days === 7 ? "7 days in a row: a full week" : `${days} days in a row`),
  restUsed: "A rest day saved kept your days going",
  comebackOffer: (days: number, xpLeft: number): string => `Comeback: ${xpLeft} more XP today brings back your ${days} days`,
  comebackDone: (days: number): string => `Comeback done: ${days} days in a row are back`,
  lanternsLabel: (lit: number): string => `${lit} of 7 days lit`,
  titleLine: (count: number): string => `${count === 1 ? "1 day" : `${count} days`} in a row. A little XP today keeps it going.`,
  settings: {
    goalTitle: "Daily goal",
    goalHint: "XP you aim for each day. A day counts for your streak at 15 XP.",
    goalUnit: (n: number): string => `${n} XP`,
    offTitle: "Day off",
    offHint: "One weekday that keeps your days going without a rest day saved.",
    offNone: "None",
    offLocked: (days: number): string => `Day off can change again in ${days} ${days === 1 ? "day" : "days"}.`,
    weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const,
    weekdayNames: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const,
  },
} as const;
