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
}

export type FlyPhase = "in" | "out";

export interface FlyInState {
  /** A results card is celebrating or open: the sign waits for it to close. */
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
