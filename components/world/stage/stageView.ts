/**
 * Which world the persistent stage draws for a route (brief-world-w4 step 0, and its 23:15 addendum: the
 * placeholder islands stay private). "/map" is the World Map. "/island/<id>" is that island only once it is
 * playable; a coming-soon island gives the map, which its coming-soon page sits over. "/dev/island/<id>"
 * (a private route) is any island. Anything else, an id the registry does not know included, draws
 * nothing, so those routes never load the 3D code. Decided from the path and the registry only.
 */
import { BLOCKY_SCENES } from "@/components/world/islands/blockyScenes";
import { getIsland, isIslandId, type IslandId } from "@/components/world/islands/registry";
import { islandAvailability } from "@/lib/ui/availability";

/** "blocky": the approved block world (components/world/host); "placeholder": the stand-in primitives. */
export type IslandLook = "blocky" | "placeholder";

export type StageView =
  | { readonly kind: "none" }
  | { readonly kind: "map" }
  | { readonly kind: "island"; readonly id: IslandId; readonly look: IslandLook };
/** A view the stage draws. */
export type StageShown = Exclude<StageView, { readonly kind: "none" }>;

export const MAP_ROUTE = "/map";
export const ISLAND_ROUTE_PREFIX = "/island/";
export const DEV_ISLAND_ROUTE_PREFIX = "/dev/island/";

/**
 * PLAYER-ROUTE GATE (brief-world-w6 item 9): on since step 4 (lead, 2026-12-13, after the reconcile merge).
 * Islands with a block scene (today Home Farm) show the approved block world on /dev/island/<id> and, once
 * playable, on /island/<id>; every other island keeps the stand-in. False puts /island/<id> back on the stand-in.
 */
export const BLOCKY_ON_PLAYER_ROUTES = true;

function lookOf(id: IslandId, devRoute: boolean): IslandLook {
  const approved = BLOCKY_SCENES[id] !== undefined;
  return approved && (devRoute || BLOCKY_ON_PLAYER_ROUTES) ? "blocky" : "placeholder";
}

const NO_STAGE: StageView = Object.freeze({ kind: "none" });
const MAP_STAGE: StageView = Object.freeze({ kind: "map" });

/** The registry island right after the prefix, or null. */
function islandAfter(pathname: string, prefix: string): IslandId | null {
  if (!pathname.startsWith(prefix)) return null;
  const id = pathname.slice(prefix.length);
  return isIslandId(id) ? id : null;
}

/**
 * The play side's gate (lib/ui/availability.ts): an island whose kit screen runs real code (today Home Farm) opens
 * while the registry still says coming-soon; the registry's look and availability stay as they are.
 */
const playableOnPlayerRoutes = (id: IslandId): boolean => islandAvailability(getIsland(id)) === "playable";

/** `playable` defaults to the play side's gate; tests pass their own to reach other cases. */
export function stageViewFor(pathname: string, playable: (id: IslandId) => boolean = playableOnPlayerRoutes): StageView {
  if (pathname === MAP_ROUTE) return MAP_STAGE;
  const devIsland = islandAfter(pathname, DEV_ISLAND_ROUTE_PREFIX);
  if (devIsland !== null) return { kind: "island", id: devIsland, look: lookOf(devIsland, true) };
  const island = islandAfter(pathname, ISLAND_ROUTE_PREFIX);
  if (island === null) return NO_STAGE;
  return playable(island) ? { kind: "island", id: island, look: lookOf(island, false) } : MAP_STAGE;
}
