/**
 * Which world the persistent stage draws for a route (brief-world-w4 step 0, and its 23:15 addendum: the
 * placeholder islands stay private). "/map" is the World Map. "/island/<id>" is that island only once it is
 * playable; a coming-soon island gives the map, which its coming-soon page sits over. "/dev/island/<id>"
 * (a private route) is any island. Anything else, an id the registry does not know included, draws
 * nothing, so those routes never load the 3D code. Decided from the path and the registry only.
 */
import { BLOCKY_SCENES } from "@/components/world/islands/blockyScenes";
import { isIslandId, isPlayable, type IslandId } from "@/components/world/islands/registry";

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
 * STEP 3 GATE (brief-world-w6 item 9; lead, 2026-12-13): the approved block world shows on the private
 * /dev/island/<id> route only, for islands with a block look. /island/<id> keeps the placeholder world until
 * the lead's step 3, which removes this constant and its one use in lookOf.
 */
export const BLOCKY_ON_PLAYER_ROUTES = false;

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

/** `playable` defaults to the registry's availability; tests pass their own to reach the playable case. */
export function stageViewFor(pathname: string, playable: (id: IslandId) => boolean = isPlayable): StageView {
  if (pathname === MAP_ROUTE) return MAP_STAGE;
  const devIsland = islandAfter(pathname, DEV_ISLAND_ROUTE_PREFIX);
  if (devIsland !== null) return { kind: "island", id: devIsland, look: lookOf(devIsland, true) };
  const island = islandAfter(pathname, ISLAND_ROUTE_PREFIX);
  if (island === null) return NO_STAGE;
  return playable(island) ? { kind: "island", id: island, look: lookOf(island, false) } : MAP_STAGE;
}
