/**
 * GATE (brief-ui-w5-kitprep item 4; Update 5 item 3): the islands whose page shows the Foreman's kit over the
 * world in place of the old island screen, on the live kit at /island/<id> and on the FIXTURE kit at
 * /dev/island/<id>. An island has the game screen as soon as it has a 3D world in the game: this list is the
 * islands registered in components/world/islands/blockyScenes.ts (tests/ui/kitIslandIds.test.ts holds the two equal,
 * so no island is forgotten). Having the screen is not being open to players: that is decided on the server
 * (lib/ui/availability.ts, lib/ui/openIslands.ts).
 */
import type { IslandId } from "@/fixtures/engine/first-pass/types";

export const KIT_ISLAND_IDS: readonly IslandId[] = ["home-farm", "market-town", "harbor-warehouse", "hedge-maze", "observatory", "windmill-works", "clockwork-workshop", "archive-tower", "signal-lighthouse"];

export function hasKitScreen(id: IslandId): boolean {
  return KIT_ISLAND_IDS.includes(id);
}
