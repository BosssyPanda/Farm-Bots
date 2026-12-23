/** The crate's words. The two lines are the founder's (pick "Every 10 lessons", 23 Dec 2026); "Open the crate" and "Later" are PROPOSALS. */
export const CRATE_COPY = {
  landed: "A crate landed on your farm.",
  inside: (name: string): string => `Inside: ${name}`,
  open: "Open the crate",
  /** The button the coordinator named; it opens the shop's placing view. */
  put: "Put it on your farm",
  later: "Later",
} as const;

/** "wind-chime" -> "Wind Chime". */
export function decorationName(id: string): string {
  return id
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
