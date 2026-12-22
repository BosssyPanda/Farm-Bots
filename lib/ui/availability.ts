/**
 * Whether an island can be entered (founder ruling 2026-12-12, "Locked, 'coming soon'"; brief-ui-w3b
 * addendum 1): an island stays "coming-soon" on the map, its lessons and challenges locked with
 * it, until its real look is built and the founder has approved it live.
 *
 * Two different things. HAVING the game screen is components/screens/kitIsland/kitIslands.ts (an island with a
 * 3D world in the game). BEING OPEN to players is decided here, on the server, and handed down as data (`open`):
 * on the production deployment (VERCEL_ENV exactly "production", the rule of lib/runner/availability.ts) an
 * island whose island.json says live false stays coming soon, exactly as before; in development and in previews
 * every island with a game screen opens, so the founder can play it in a private copy. The browser never decides
 * this: it has no VERCEL_ENV. Progression locks are separate.
 */
import { hasKitScreen } from "@/components/screens/kitIsland/kitIslands";
import type { IslandAvailability, IslandEntry } from "@/components/world/islands/registry";
import type { IslandId } from "@/fixtures/engine/first-pass/types";

export type { IslandAvailability };

type HasAvailability = Pick<IslandEntry, "id" | "availability">;

/** The ids of the islands with a game screen that a player may enter on this deployment (lib/ui/openIslands.ts). */
export type OpenIslands = readonly IslandId[];

/** The deployment facts the decision reads. */
export interface ReleaseFacts {
  /** VERCEL_ENV is exactly "production". */
  readonly production: boolean;
  /** The island's `live` flag in content/islands/<id>/island.json; undefined for an island the catalog does not know. */
  readonly live: (id: IslandId) => boolean | undefined;
}

/** The islands with a game screen that are open here: all of them, but on production only those whose island.json says live. */
export function openKitIslands(kitIslands: readonly IslandId[], facts: ReleaseFacts): OpenIslands {
  return kitIslands.filter((id) => {
    const live = facts.live(id);
    if (live === undefined) throw new RangeError(`island "${id}" has a game screen but is not in the generated registry`);
    return !facts.production || live;
  });
}

/** An island with a game screen is playable when `open` holds it; any other island keeps the registry's own value. */
export function islandAvailability(entry: HasAvailability, open: OpenIslands): IslandAvailability {
  if (!hasKitScreen(entry.id)) return entry.availability;
  return open.includes(entry.id) ? "playable" : "coming-soon";
}

export function isComingSoon(entry: HasAvailability, open: OpenIslands): boolean {
  return islandAvailability(entry, open) === "coming-soon";
}
