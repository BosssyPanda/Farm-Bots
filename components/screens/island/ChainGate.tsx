"use client";
/**
 * The public site's chain at an island's page: the island opens when the save lists it (lib/game/islands.ts); until
 * then the closed page shows what is missing. Until the save is read nothing shows, so a closed island's game never
 * flashes before the page decides.
 */
import { useLayoutEffect, type ReactElement, type ReactNode } from "react";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { usePlainStage } from "@/lib/stores/plainStage";
import { useSaveProgress } from "@/lib/ui/saveHooks";
import { isIslandOpen } from "@/lib/game/islands";

export function ChainGate({ islandId, closed, children }: { readonly islandId: IslandId; readonly closed: ReactNode; readonly children: ReactNode }): ReactElement | null {
  const progress = useSaveProgress();
  const shut = progress !== null && !isIslandOpen(progress.save, islandId);
  // The 3D stage knows the live islands only, so the closed page tells it: no loading picture, the island stands beside the paper.
  useLayoutEffect(() => {
    if (!shut) return undefined;
    usePlainStage.getState().setClosed(islandId);
    return () => usePlainStage.getState().setClosed(null);
  }, [shut, islandId]);
  if (progress === null) return null;
  return <>{shut ? closed : children}</>;
}
