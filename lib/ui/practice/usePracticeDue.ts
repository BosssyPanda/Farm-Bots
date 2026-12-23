"use client";
/** What waits in the practice for the player now: today's cards (at most 3, only the ones the screens can play). */
import { useMemo, useState } from "react";
import { dayKey } from "@/lib/game/clock";
import { dueCards, type PracticeCard } from "@/lib/game/practice";
import { useSaveProgress } from "@/lib/ui/saveHooks";
import { practiceContentOf } from "./content";

export interface PracticeDue {
  readonly cards: readonly PracticeCard[];
  readonly today: string;
}

const NONE: readonly PracticeCard[] = Object.freeze([]);

/** The cards due today, without the topics in `exclude` (the lesson the player did just now). Empty until the save is read. */
export function usePracticeDue(exclude: readonly string[] = []): PracticeDue {
  const progress = useSaveProgress();
  const key = exclude.join(",");
  // The day the page was opened on: a page left open past 04:00 is read again when it reloads.
  const [today] = useState(() => {
    const now = Date.now();
    return dayKey(now, -new Date(now).getTimezoneOffset());
  });
  return useMemo(() => {
    if (progress === null) return { cards: NONE, today };
    return { cards: dueCards(progress.save, practiceContentOf(progress.registry), today, { exclude: key === "" ? [] : key.split(",") }), today };
  }, [progress, key, today]);
}
