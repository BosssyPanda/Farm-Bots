/**
 * Arrow-key movement shared by the radio group and the tab list (WAI-ARIA APG):
 * Right/Down move forward, Left/Up back, both wrap; Home and End jump to the ends.
 */
const FORWARD = new Set(["ArrowRight", "ArrowDown"]);
const BACKWARD = new Set(["ArrowLeft", "ArrowUp"]);

/** The index the key moves to, or null when the key is not a roving key. */
export function rovingTarget(key: string, index: number, count: number): number | null {
  if (count <= 0) return null;
  if (FORWARD.has(key)) return (index + 1) % count;
  if (BACKWARD.has(key)) return (index - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}
