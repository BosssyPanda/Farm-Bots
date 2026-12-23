"use client";
/**
 * The World Map over the player's save (brief-ui-w3d step 3): each island's concept count and the
 * suggested island come from pure selectors (lib/ui/saveProgress.ts) over the save store's snapshot,
 * so a run the controller commits shows at once. Until the save is read (the server render and
 * hydration) and while it would not load, no label claims a count or a Next tag; the top bar's save
 * notices say why. WorldMapScreen draws the result.
 */
import type { ReactElement } from "react";
import type { IbCode } from "@/fixtures/engine/first-pass/types";
import { useSaveProgress, useSaveSnapshot } from "@/lib/ui/saveHooks";
import { farmIsOpen } from "@/lib/game/farmGate";
import { islandCounts, suggestedIsland } from "@/lib/ui/saveProgress";
import { WorldMapScreen, type MapIsland } from "./WorldMapScreen";

/** What the server knows of an island: everything but the save's count. */
export interface MapIslandFacts extends Omit<MapIsland, "done" | "total"> {
  /** The island's concepts, in concepts.json order. */
  readonly codes: readonly IbCode[];
}

export interface WorldMapFromSaveProps {
  /** In unlock order: the DOM order is the tab order. */
  readonly islands: readonly MapIslandFacts[];
}

export function WorldMapFromSave({ islands }: WorldMapFromSaveProps): ReactElement {
  const progress = useSaveProgress();
  const ready = useSaveSnapshot() !== null;
  const shown: readonly MapIsland[] = islands.map(({ codes, ...island }) => ({
    ...island,
    done: progress === null ? null : islandCounts(progress.save, progress.registry, codes).done,
    total: codes.length,
    farmOpen: island.id === "home-farm" && progress !== null && farmIsOpen(progress.save),
  }));
  const suggested = progress === null ? null : suggestedIsland(progress.save, progress.registry, islands);
  return <WorldMapScreen islands={shown} suggested={suggested} ready={ready} />;
}
