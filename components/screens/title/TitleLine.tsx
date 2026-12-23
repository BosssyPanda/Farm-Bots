"use client";
/**
 * One quiet line on the title page when the streak is 1 day or more and today does not count yet (owner's pick "Sun over the island",
 * 23 Dec 2026). It reads the saved text straight from browser storage, so the title page does not load the game's save store; a save it
 * cannot read shows nothing.
 */
import { useSyncExternalStore, type ReactElement } from "react";
import { SAVE_KEY, type Save } from "@/lib/save/types";
import { DAILY_COPY } from "@/lib/ui/dailyCopy";
import { dailyReadout, streakWaits } from "@/lib/ui/dailyReadout";
import { wallNow, wallOffset } from "@/lib/ui/wallClock";
import styles from "./title.module.css";

const subscribe = (listener: () => void): (() => void) => {
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
};
const read = (): string | null => {
  try {
    return localStorage.getItem(SAVE_KEY);
  } catch {
    return null;
  }
};
const never = (): null => null;

/** The line's words, or null: nothing to say (no streak, today counts already, or the save does not read). */
export function titleLineFor(text: string | null, now: number, offsetMinutes: number): string | null {
  if (text === null) return null;
  try {
    const save = JSON.parse(text) as Save;
    if (typeof save.streak?.count !== "number" || typeof save.daily?.goal !== "number") return null;
    const readout = dailyReadout(save, now, offsetMinutes);
    return streakWaits(readout) ? DAILY_COPY.titleLine(readout.count) : null;
  } catch {
    return null;
  }
}

export function TitleLine(): ReactElement | null {
  const text = useSyncExternalStore(subscribe, read, never);
  const line = titleLineFor(text, wallNow(), wallOffset());
  if (line === null) return null;
  return (
    <p className={styles.streakLine} data-title-streak role="status">
      {line}
    </p>
  );
}
