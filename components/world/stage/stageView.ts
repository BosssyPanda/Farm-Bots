/**
 * Which world the persistent stage draws for a route (brief-world-w4 step 0, and its 23:15 addendum: the
 * placeholder islands stay private). "/map" is the World Map (live: the running islands and the flights between them). "/island/<id>" is that island only once it is
 * playable; a coming-soon island is drawn itself, running, beside its coming-soon page ("plain"), as is the island beside /settings. "/dev/island/<id>"
 * (a private route) is any island. Anything else, an id the registry does not know included, draws
 * nothing, so those routes never load the 3D code. Decided from the path and the registry only.
 */
import { BLOCKY_SCENES } from "@/components/world/islands/blockyScenes";
import { getIsland, isIslandId, type IslandId } from "@/components/world/islands/registry";
import { islandAvailability, type OpenIslands } from "@/lib/ui/availability";

/** "blocky": the approved block world (components/world/host); "placeholder": the stand-in primitives. */
export type IslandLook = "blocky" | "placeholder";

export type StageView =
  | { readonly kind: "none" }
  /** `live`: the World Map screen (/map), drawn as the real running island the map stands on and the flights between the 9; without it the map is the old one (under a coming-soon island's page). */
  | { readonly kind: "map"; readonly live?: true }
  /** `plain`: the island lives beside the paper of a plain page (settings, a closed island): no input, no replay, no 2D board (PlainShell). */
  | { readonly kind: "island"; readonly id: IslandId; readonly look: IslandLook; readonly plain?: PlainKind };
/** Which plain page the island stands beside. */
export type PlainKind = "settings" | "closed" | "shop";
/** A view the stage draws. */
export type StageShown = Exclude<StageView, { readonly kind: "none" }>;

export const MAP_ROUTE = "/map";
export const SETTINGS_ROUTE = "/settings";
/** The player's own farm: Home Farm's running world behind the farm page (components/screens/farm). */
export const FARM_ROUTE = "/farm";
/** The shop stands beside Home Farm like Settings (the island beside the paper), and places things on it. */
export const SHOP_ROUTE = "/shop";
/** The Java words page stands beside the island as the settings page does. */
export const WORDS_ROUTE = "/words";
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
const LIVE_MAP_STAGE: StageView = Object.freeze({ kind: "map", live: true });

/** The registry island right after the prefix, or null. */
function islandAfter(pathname: string, prefix: string): IslandId | null {
  if (!pathname.startsWith(prefix)) return null;
  const id = pathname.slice(prefix.length);
  return isIslandId(id) ? id : null;
}

/**
 * The play side's gate (lib/ui/availability.ts): an island with a game screen is playable when the server's `open` list holds
 * it (the server decided that from the deployment, lib/ui/openIslands.ts; the browser never does); the registry's look and
 * availability stay as they are.
 */
export const playableIn =
  (open: OpenIslands) =>
  (id: IslandId): boolean =>
    islandAvailability(getIsland(id), open) === "playable";

/** `settingsIsland`: the island the settings page shows beside the paper (the one the player comes from, else Home Farm). */
export function stageViewFor(pathname: string, playable: (id: IslandId) => boolean, settingsIsland: IslandId = "home-farm"): StageView {
  if (pathname === MAP_ROUTE) return LIVE_MAP_STAGE;
  if (pathname === FARM_ROUTE) return { kind: "island", id: "home-farm", look: lookOf("home-farm", false) };
  // Things are put down on the player's own farm, so the shop always stands beside Home Farm.
  if (pathname === SHOP_ROUTE) return { kind: "island", id: "home-farm", look: lookOf("home-farm", false), plain: "shop" };
  if (pathname === SETTINGS_ROUTE || pathname === WORDS_ROUTE) return { kind: "island", id: settingsIsland, look: lookOf(settingsIsland, false), plain: "settings" };
  const devIsland = islandAfter(pathname, DEV_ISLAND_ROUTE_PREFIX);
  if (devIsland !== null) return { kind: "island", id: devIsland, look: lookOf(devIsland, true) };
  const island = islandAfter(pathname, ISLAND_ROUTE_PREFIX);
  if (island === null) return NO_STAGE;
  return playable(island) ? { kind: "island", id: island, look: lookOf(island, false) } : { kind: "island", id: island, look: lookOf(island, false), plain: "closed" };
}
