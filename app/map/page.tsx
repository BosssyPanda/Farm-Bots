/**
 * /map (brief-ui-w2 step 5; the stage's live map, 22 Dec 2026: the real running island and the flights between the 9; brief-ui-w3b; brief-ui-w3d; brief-ui-w5-kitprep Update 5): the World Map's
 * labels over [world]'s stage, which the AppShell's world layer mounts. The island list and availability
 * come from [world]'s registry (the islands with a game screen opened by the server's gate, lib/ui/availability.ts and openIslands.ts) and each
 * island's concepts from concepts.json, rendered on the server at build; the counts and the suggested
 * island come from the save in the browser (WorldMapFromSave). The save is the live kit's, kept in browser
 * storage, so the bar shows only the save store's notices: no FIXTURE wording on a player route.
 */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { AppShell } from "@/components/screens/AppShell";
import { BasicsLink } from "@/components/screens/basics/BasicsLink";
import { MAP_COPY } from "@/components/screens/map/copy";
import { PracticeSign } from "@/components/screens/practice/PracticeSign";
import { WorldMapFromSave, type MapIslandFacts } from "@/components/screens/map/WorldMapFromSave";
import { SaveNotices } from "@/components/screens/save/SaveNotices";
import { listIslands } from "@/components/world/islands/registry";
import { islandAvailability } from "@/lib/ui/availability";
import { islandConceptCodes } from "@/lib/ui/concepts";
import { openIslandIds } from "@/lib/ui/openIslands";

export const metadata: Metadata = { title: MAP_COPY.pageTitle };

/** SaveV2 holds no island locks yet (backend has no unlock rule), so no island is locked by progress. */
const PROGRESSION_LOCKED = false;

function mapIslands(): readonly MapIslandFacts[] {
  const open = openIslandIds();
  return listIslands().map((island) => ({
    id: island.id,
    name: island.name,
    hlOnly: island.hlOnly,
    locked: PROGRESSION_LOCKED,
    availability: islandAvailability(island, open),
    codes: islandConceptCodes(island.id),
  }));
}

export default function MapPage(): ReactElement {
  return (
    <AppShell
      current="map"
      world
      barContent={
        <>
          <BasicsLink variant="ghost" size="sm" />
          <PracticeSign />
          <SaveNotices />
        </>
      }
    >
      <h1 className="sr-only">{MAP_COPY.heading}</h1>
      <WorldMapFromSave islands={mapIslands()} />
    </AppShell>
  );
}
