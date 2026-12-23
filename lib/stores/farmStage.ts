/**
 * The hand-off between the player's own farm page (components/screens/farm) and the running Home Farm world: the page puts a
 * port here, the world (components/world/host/FarmInWorld.tsx) mounts the 3D farm behind the typed border
 * (components/world/blocky/farm/farm.d.mts) and plays what the page sends; coins that fly come back the same way. Plain data both
 * ways, so neither side imports the other. Never persisted.
 */
import { create } from "zustand";
import type { FarmCoinFlight, FarmField, FarmOpened, FarmStep } from "@/components/world/blocky/farm/farm.mjs";

export type FarmCommand =
  | { readonly kind: "step"; readonly step: FarmStep }
  | { readonly kind: "settle"; readonly field: FarmField }
  /** Bossy (the island's own) stands on this tile: at once, or walking there in `seconds` at normal speed (the world divides it by the speed). */
  | { readonly kind: "stand"; readonly x: number; readonly y: number; readonly seconds: number }
  | { readonly kind: "speed"; readonly speed: 1 | 4 | 10 };

export interface FarmPort {
  readonly field: FarmField;
  readonly opened: FarmOpened;
  readonly reduced: boolean;
  /** What the world calls when a crop's coins fly: the page counts its coin sign up. */
  readonly coins: (flight: FarmCoinFlight) => void;
  /** What the world calls when a harvested crop has landed in the cart: the page counts its crop sign up. */
  readonly landed: () => void;
  /** The world listens here for commands; returns the stop. */
  readonly listen: (listener: (command: FarmCommand) => void) => () => void;
  /** The world tells the page it is mounted (true) or gone (false). */
  readonly mounted: (mounted: boolean) => void;
  /** The crop standing on this tile now (an id such as WHEAT), or null. The world asks when the player points at the field. */
  readonly cropAt: (x: number, y: number) => string | null;
  /** True while a click on the field may open a page (not while Bossy works). */
  readonly canPick: () => boolean;
  /** A click (not a drag) on a crop or an open machine: its id. */
  readonly pick: (id: string) => void;
  /** The pointer is over a crop or a machine (its id and the window position), or over nothing (null). */
  readonly hover: (over: { readonly id: string; readonly x: number; readonly y: number } | null) => void;
}

interface FarmStageStore {
  readonly port: FarmPort | null;
}

export const useFarmStage = create<FarmStageStore>()(() => ({ port: null }));

export function setFarmPort(port: FarmPort | null): void {
  useFarmStage.setState({ port });
}

/** A tiny command line from the page to the world: commands sent before the world listens wait for it. */
export function createFarmLine(): { readonly send: (command: FarmCommand) => void; readonly listen: FarmPort["listen"] } {
  let listener: ((command: FarmCommand) => void) | null = null;
  const waiting: FarmCommand[] = [];
  return {
    send(command) {
      if (listener === null) waiting.push(command);
      else listener(command);
    },
    listen(next) {
      listener = next;
      for (const command of waiting.splice(0)) next(command);
      return () => {
        if (listener === next) listener = null;
      };
    },
  };
}
