"use client";
/**
 * A practice that the player leaves (the Map, Settings, any link) ends there: the run goes, the answers stay (each is in the save already).
 * Going to the island of the next question is not leaving: `handOver()` is called first, and the screen on the next page takes the run on.
 */
import { useEffect } from "react";
import { usePracticeStore } from "@/lib/stores/practice";

let mounted = 0;
let handingOver = false;

/** The practice goes on to another island's page: the screen that unmounts must not end it. */
export function handOver(): void {
  handingOver = true;
}

export function useEndOnLeave(): void {
  useEffect(() => {
    mounted += 1;
    handingOver = false;
    return () => {
      mounted -= 1;
      // The development double mount runs this cleanup and mounts again at once: only a screen that stays gone ends the run.
      setTimeout(() => {
        if (mounted === 0 && !handingOver) usePracticeStore.getState().end();
      }, 0);
    };
  }, []);
}
