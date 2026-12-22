/**
 * The title's last picture, held on screen over the next page (the founder-approved "Play flows into the game without a cut").
 * TitleScreen takes a copy of its canvas when the flight ends; the root layout's TitleHoldLayer shows it; the world's first real
 * frame releases it (the picture fades out in 0.3 s). Safety: it is released after 5 s whatever happens (then the page shows what it shows).
 */
import { create } from "zustand";

export const HOLD_LIMIT_MS = 5000;

export interface TitleHoldState {
  /** The held copy of the title's canvas; null when nothing is held. */
  readonly image: HTMLCanvasElement | null;
  /** Holds this picture (null: nothing to hold). Replaces any earlier one. */
  readonly hold: (image: HTMLCanvasElement | null) => void;
  /** The world drew its first frame, the player left, or the time ran out. Does nothing when nothing is held. */
  readonly release: () => void;
}

let timer: ReturnType<typeof setTimeout> | null = null;

export const useTitleHold = create<TitleHoldState>()((set, get) => ({
  image: null,
  hold: (image) => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    set({ image });
    if (image !== null) timer = setTimeout(() => get().release(), HOLD_LIMIT_MS);
  },
  release: () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    if (get().image !== null) set({ image: null });
  },
}));
