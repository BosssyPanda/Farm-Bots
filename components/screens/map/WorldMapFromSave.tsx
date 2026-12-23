"use client";
/**
 * The World Map over the player's save (brief-ui-w3d step 3): each island's concept count and the
 * suggested island come from pure selectors (lib/ui/saveProgress.ts) over the save store's snapshot,
 * so a run the controller commits shows at once. Until the save is read (the server render and
 * hydration) and while it would not load, no label claims a count or a Next tag; the top bar's save
 * notices say why. WorldMapScreen draws the result.
 */
import { useEffect, type ReactElement } from "react";
import type { IbCode, IslandId } from "@/fixtures/engine/first-pass/types";
import { chainNeed, isIslandOpen } from "@/lib/game/islands";
import { hasSeenNotice, markNoticeShown } from "@/lib/game/notices";
import { useMapView } from "@/lib/stores/mapView";
import { useRunKitGetter } from "@/lib/ui/run/runKitContext";
import { arrivalNotice, chainSentence, chainTag } from "@/lib/ui/chainWords";
import { useSaveProgress, useSaveSnapshot } from "@/lib/ui/saveHooks";
import { farmIsOpen } from "@/lib/game/farmGate";
import { islandCounts, suggestedIsland } from "@/lib/ui/saveProgress";
import { WorldMapScreen, type MapIsland } from "./WorldMapScreen";

/** What the server knows of an island: everything but the save's count. */
/** How long an island that has just opened shows closed before the mist goes. */
const REVEAL_DELAY_MS = 1500;

export interface MapIslandFacts extends Omit<MapIsland, "done" | "total"> {
  /** The island's concepts, in concepts.json order. */
  readonly codes: readonly IbCode[];
}

export interface WorldMapFromSaveProps {
  /** In unlock order: the DOM order is the tab order. */
  readonly islands: readonly MapIslandFacts[];
  /** The public site: an island is closed until the chain opens it (lib/game/islands.ts). */
  readonly chain?: boolean;
}

export function WorldMapFromSave({ islands, chain = false }: WorldMapFromSaveProps): ReactElement {
  const progress = useSaveProgress();
  const ready = useSaveSnapshot() !== null;
  const getKit = useRunKitGetter();
  // The chain opened an island the player has not seen open: it shows closed for a moment, then the mist goes and Bossy cheers there, once.
  const arrivals =
    chain && progress !== null
      ? islands.filter((island, index) => index > 0 && island.availability !== "coming-soon" && isIslandOpen(progress.save, island.id) && !hasSeenNotice(progress.save, arrivalNotice(island.id))).map((island) => island.id)
      : [];
  const arrivalKey = arrivals.join(",");
  useEffect(() => {
    if (arrivalKey === "") return undefined;
    const timer = setTimeout(() => {
      const ids = arrivalKey.split(",");
      for (const id of ids) {
        getKit().saveStore.update((save) => {
          const marked = markNoticeShown(save, arrivalNotice(id), Date.now());
          return marked.ok ? marked.value : save;
        });
      }
      const first = ids[0] as IslandId;
      useMapView.getState().goTo(first);
      useMapView.getState().cheerOn(first);
    }, REVEAL_DELAY_MS);
    return () => clearTimeout(timer);
  }, [arrivalKey, getKit]);
  const names = new Map(islands.map((island) => [island.id as string, island.name]));
  const shown: readonly MapIsland[] = islands.map(({ codes, ...island }) => {
    const arriving = arrivals.includes(island.id);
    const need = chain && progress !== null && island.availability !== "coming-soon" && !isIslandOpen(progress.save, island.id) ? chainNeed(progress.save, progress.registry, island.id) : null;
    return {
      ...island,
      locked: island.locked || need !== null || arriving,
      chainTag: need === null ? null : chainTag(need),
      chainSentence: need === null ? null : chainSentence(need, names.get(need.previous) ?? need.previous),
      done: progress === null ? null : islandCounts(progress.save, progress.registry, codes).done,
      total: codes.length,
      farmOpen: island.id === "home-farm" && progress !== null && farmIsOpen(progress.save),
    };
  });
  const suggested = progress === null ? null : suggestedIsland(progress.save, progress.registry, islands);
  return <WorldMapScreen islands={shown} suggested={suggested} ready={ready} />;
}
