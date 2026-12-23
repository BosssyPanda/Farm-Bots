/**
 * "Bossy flies in" (order fly-in): what the sign says while it is up, and where it is in its flight. Nothing is saved here (the
 * save's notices say what was shown, lib/game/flyInPending.ts). The gate on the island page writes `resultsBusy`; the presenter writes
 * `sign`; the 3D layer in the stage reads both and says when the flight out is over.
 */
import { create } from "zustand";

export interface FlySign {
  readonly headline: string;
  readonly detail: string;
  readonly also: ReadonlyArray<string>;
  /** What the large thing is: the real model on the field stands in a light (a crop id, a machine id), or null (the farm, a field, a title). */
  readonly model: { readonly kind: "crop" | "machine"; readonly id: string } | null;
  /** The news is about the player's farm (the farm itself, a crop, a machine, a bigger field): the sign comes with the way there. Not for a title alone. */
  readonly toFarm?: boolean;
}

export type FlyPhase = "in" | "out";

export interface FlyInState {
  /** A run is on, Bossy acts it out, or its results card is up: the sign waits for the end of it. */
  readonly resultsBusy: boolean;
  readonly sign: FlySign | null;
  readonly phase: FlyPhase;
  readonly setResultsBusy: (busy: boolean) => void;
  readonly show: (sign: FlySign) => void;
  /** The player closed the sign: Bossy flies off to the right. */
  readonly leave: () => void;
  /** The flight out is over. */
  readonly clear: () => void;
}

export const useFlyIn = create<FlyInState>()((set) => ({
  resultsBusy: false,
  sign: null,
  phase: "in",
  setResultsBusy: (resultsBusy) => set({ resultsBusy }),
  show: (sign) => set({ sign, phase: "in" }),
  leave: () => set({ phase: "out" }),
  clear: () => set({ sign: null, phase: "in" }),
}));

/** For the picture tools (development and measuring builds): shows a sign without a save, `__fly({ headline, detail, also, model })`. */
if (typeof window !== "undefined" && (process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_MAP_HANDS === "1")) {
  (window as unknown as { __fly?: (sign: FlySign) => void; __flyLeave?: () => void }).__fly = (sign) => useFlyIn.getState().show(sign);
  (window as unknown as { __flyLeave?: () => void }).__flyLeave = () => useFlyIn.getState().leave();
}
