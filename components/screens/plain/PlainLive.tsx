"use client";
/** Tells the world stage which island the settings page shows beside the paper (the one the player comes from, ?island=). */
import { useEffect, type ReactElement } from "react";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { usePlainStage } from "@/lib/stores/plainStage";

export function PlainLive({ island }: { readonly island?: IslandId | null }): ReactElement | null {
  const given = island ?? null;
  useEffect(() => {
    usePlainStage.getState().setIsland(given);
    return () => usePlainStage.getState().setIsland(null);
  }, [given]);
  return null;
}
