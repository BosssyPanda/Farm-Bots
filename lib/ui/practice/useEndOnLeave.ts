"use client";
/** A practice that the player leaves (the Map, Settings, any link) ends there: the run goes, the answers stay (each is in the save already). */
import { useEffect, useRef } from "react";
import { usePracticeStore } from "@/lib/stores/practice";

export function useEndOnLeave(): void {
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      // The development double mount runs this cleanup and mounts again at once: only a screen that stays gone ends the run.
      setTimeout(() => {
        if (!alive.current) usePracticeStore.getState().end();
      }, 0);
    };
  }, []);
}
