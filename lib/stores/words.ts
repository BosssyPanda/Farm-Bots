/** Whether the Java words paper is open over the island's clipboard (order java-words); nothing is saved. */
import { create } from "zustand";

export interface WordsState {
  /** The page has the paper (WordsHost is on it): the sign for it stands beside Reset view. */
  readonly here: boolean;
  readonly setHere: (here: boolean) => void;
  readonly open: boolean;
  readonly setOpen: (open: boolean) => void;
  readonly toggle: () => void;
}

export const useWords = create<WordsState>()((set) => ({
  here: false,
  setHere: (here) => set({ here }),
  open: false,
  setOpen: (open) => set({ open }),
  toggle: () => set((state) => ({ open: !state.open })),
}));
