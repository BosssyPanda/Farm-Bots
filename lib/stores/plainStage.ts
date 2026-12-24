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
  /**
   * The island whose page is open but closed for this player: the chain has not opened it yet (components/screens/island/ChainGate.tsx).
   * The server's list holds every live island, so only the page can say it. The stage then stands beside the paper, with no loading picture.
   */
  readonly closed: IslandId | null;
  readonly setIsland: (island: IslandId | null) => void;
  readonly setClosed: (island: IslandId | null) => void;
  readonly setReady: (ready: boolean) => void;
}

export const usePlainStage = create<PlainStageState>()((set) => ({
  island: null,
  ready: false,
  closed: null,
  setIsland: (island) => set({ island }),
  setClosed: (closed) => set({ closed }),
  setReady: (ready) => set({ ready }),
}));
