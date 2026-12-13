/**
 * Whether an island can be entered (founder ruling 2026-12-12, "Locked, 'coming soon'"; brief-ui-w3b
 * addendum 1): an island stays "coming-soon" on the map, its lessons and challenges locked with
 * it, until its real look is built and the founder has approved it live.
 *
 * The value is [world]'s registry field (components/world/islands/registry.ts), validated when the
 * registry loads, opened on the play side for the islands whose kit screen runs real code
 * (components/screens/kitIsland/kitIslands.ts; brief-ui-w5-kitprep Update 5 item 3): today Home Farm
 * alone. Progression locks are separate.
 */
import { hasKitScreen } from "@/components/screens/kitIsland/kitIslands";
import type { IslandAvailability, IslandEntry } from "@/components/world/islands/registry";

export type { IslandAvailability };

type HasAvailability = Pick<IslandEntry, "id" | "availability">;

export function islandAvailability(entry: HasAvailability): IslandAvailability {
  return hasKitScreen(entry.id) ? "playable" : entry.availability;
}

export function isComingSoon(entry: HasAvailability): boolean {
  return islandAvailability(entry) === "coming-soon";
}
