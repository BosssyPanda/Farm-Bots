/**
 * The living island beside the paper on the plain pages (settings, a closed island): which island the settings page shows
 * (the one the player comes from, ?island=) and whether that island's first frame is drawn, so the still picture gives way to it.
 * Nothing is saved.
 */
import { create } from "zustand";
import type { IslandId } from "@/fixtures/engine/first-pass/types";

export interface PlainStageState {
  /** The island the settings page was asked to show (?island=); null: the one the map stood on, else Home Farm. */
  readonly island: IslandId | null;
  /** The running island has drawn its first frame behind the paper. */
  readonly ready: boolean;
  readonly setIsland: (island: IslandId | null) => void;
  readonly setReady: (ready: boolean) => void;
}

export const usePlainStage = create<PlainStageState>()((set) => ({
  island: null,
  ready: false,
  setIsland: (island) => set({ island }),
  setReady: (ready) => set({ ready }),
}));
