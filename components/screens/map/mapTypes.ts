import type { IslandId } from "@/fixtures/engine/first-pass/types";
import type { IslandAvailability } from "@/lib/ui/availability";

/** One island as the map's signs need it (WorldMapFromSave adds the save's count). */
export interface MapIsland {
  readonly id: IslandId;
  readonly name: string;
  readonly hlOnly: boolean;
  readonly locked: boolean;
  /** Locked by the chain: the short tag on the sign and the full sentence for readers; null otherwise (and while the save is not read). */
  readonly chainTag?: string | null;
  readonly chainSentence?: string | null;
  /** [world]'s registry: "coming-soon" islands can be visited on the map but not entered. */
  readonly availability: IslandAvailability;
  /** Concepts done, from the save; null while it is not read or would not load. */
  readonly done: number | null;
  readonly total: number;
  /** Home Farm only: the player's own farm is open (First Sprout passed), so its sign shows "My farm". Absent or false elsewhere. */
  readonly farmOpen?: boolean;
}

/** Closed: locked by progress or "coming soon". Its sign shows the lock and no Play plank. */
export const isClosed = (island: MapIsland): boolean => island.locked || island.availability === "coming-soon";
