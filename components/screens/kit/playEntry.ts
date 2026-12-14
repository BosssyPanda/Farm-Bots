/**
 * Where Play on the title screen goes (founder answer line 165): "first-step" lands on the island page, which opens the
 * lesson at the player's current step (step 1 of the first concept on a first visit); "map" keeps the world map. One
 * setting, which the founder may reverse.
 */
export type PlayEntry = "first-step" | "map";

/** Founder answer line 176 (supersedes line 166): Play opens the world map; an island's first visit opens its intro. */
export const PLAY_ENTRY: PlayEntry = "map";

export function playHref(entry: PlayEntry): string {
  return entry === "first-step" ? "/island/home-farm" : "/map";
}
