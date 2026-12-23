/**
 * The practice the player is in (lib/game/practice.ts has the rules): up to 3 cards in a row on the lesson step screens. `from` says
 * where the player came from: the card after a lesson (they are on an island, and go back to what they were doing) or the map's sign
 * (they go back to the map). Leaving in the middle keeps what is done: every answer is already in the save.
 */
import { create } from "zustand";
import type { PracticeCard } from "@/lib/game/practice";

export interface PracticeRun {
  /** Tells one practice from the next. */
  readonly id: number;
  readonly cards: readonly PracticeCard[];
  /** The card on the screen. */
  readonly index: number;
  readonly from: "lesson" | "map";
  /** The last card was answered right and the closing line is up. */
  readonly closing: boolean;
  /** "Go for gold": the topic whose 2 questions these are (lib/game/gold.ts); omitted in an ordinary practice. */
  readonly gold?: string;
}

export interface PracticeState {
  readonly run: PracticeRun | null;
  readonly start: (cards: readonly PracticeCard[], from: PracticeRun["from"], gold?: string) => void;
  /** To the next card, or to the closing line after the last. */
  readonly next: () => void;
  /** Ends the practice (after the closing line, or when the player leaves). */
  readonly end: () => void;
}

let runs = 0;

export const usePracticeStore = create<PracticeState>()((set, get) => ({
  run: null,
  start: (cards, from, gold) => {
    if (cards.length > 0) {
      runs += 1;
      set({ run: { id: runs, cards, index: 0, from, closing: false, ...(gold === undefined ? {} : { gold }) } });
    }
  },
  next: () => {
    const { run } = get();
    if (run === null) return;
    if (run.index + 1 < run.cards.length) set({ run: { ...run, index: run.index + 1 } });
    else set({ run: { ...run, closing: true } });
  },
  end: () => set({ run: null }),
}));
