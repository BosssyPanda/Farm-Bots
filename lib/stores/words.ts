/** Whether the Java words paper is open over the island's clipboard (order java-words); nothing is saved. */
import { create } from "zustand";

export interface WordsState {
  readonly open: boolean;
  readonly setOpen: (open: boolean) => void;
  readonly toggle: () => void;
}

export const useWords = create<WordsState>()((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
  toggle: () => set((state) => ({ open: !state.open })),
}));
