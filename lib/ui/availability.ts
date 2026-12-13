/**
 * Whether an island can be entered (founder ruling 2026-12-12, "Locked, 'coming soon'"; brief-ui-w3b
 * addendum 1): an island stays "coming-soon" on the map, its lessons and challenges locked with
 * it, until its real look is built and the founder has approved it live. Today that is all 9.
 *
 * The value is [world]'s registry field (components/world/islands/registry.ts), validated when the
 * registry loads; progression locks are separate.
 */
import type { IslandAvailability, IslandEntry } from "@/components/world/islands/registry";

export type { IslandAvailability };

type HasAvailability = Pick<IslandEntry, "availability">;

export function islandAvailability(entry: HasAvailability): IslandAvailability {
  return entry.availability;
}

export function isComingSoon(entry: HasAvailability): boolean {
  return entry.availability === "coming-soon";
}
