"use client";
/**
 * The public site's chain at an island's page: the island opens when the save lists it (lib/game/islands.ts); until
 * then the closed page shows what is missing. Until the save is read nothing shows, so a closed island's game never
 * flashes before the page decides.
 */
import type { ReactElement, ReactNode } from "react";
import { useSaveProgress } from "@/lib/ui/saveHooks";
import { isIslandOpen } from "@/lib/game/islands";

export function ChainGate({ islandId, closed, children }: { readonly islandId: string; readonly closed: ReactNode; readonly children: ReactNode }): ReactElement | null {
  const progress = useSaveProgress();
  if (progress === null) return null;
  return <>{isIslandOpen(progress.save, islandId) ? children : closed}</>;
}
