/**
 * The daily goal sun's state between the map's DOM sign and its 3D arc (owner's pick "Sun over the island", 23 Dec 2026).
 * The sign (components/screens/map/DailySunSign.tsx) writes what the save says; the 3D part (components/world/mapfly/dailySun.ts)
 * reads it every frame and eases the sun to it. The place the sun had at the last visit is kept in this browser only (not the
 * save): the map opens there, then the sun climbs to today's place. Nothing here is a game rule.
 */
import { create } from "zustand";

export const SUN_SEEN_KEY = "farmbots.sun.seen.v1";

export interface DailySunState {
  /** Where the sun should stand, 0 (left end) to 1 (right end, goal reached). */
  readonly target: number;
  /** Where it stood when the map was last on screen; the map opens there. */
  readonly from: number;
  readonly reached: boolean;
  /** Counts up each time the goal is reached right now (a moment plays). */
  readonly momentId: number;
  /** The 7 lanterns, left to right. */
  readonly lanterns: ReadonlyArray<boolean>;
  /** Counts up each time a lantern lights now (a small tick). */
  readonly tickId: number;
  readonly set: (next: { target: number; reached: boolean; lanterns: ReadonlyArray<boolean> }) => void;
  readonly reachedNow: () => void;
  readonly seen: (fraction: number) => void;
}

export function readSeen(): number | null {
  try {
    const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(SUN_SEEN_KEY);
    const value = raw === null ? Number.NaN : Number(raw);
    return Number.isFinite(value) && value >= 0 && value <= 1 ? value : null;
  } catch {
    return null;
  }
}

export function writeSeen(fraction: number): void {
  try {
    localStorage.setItem(SUN_SEEN_KEY, String(Math.round(fraction * 1000) / 1000));
  } catch {
    // Private mode or a full disk: the sun then opens at today's place, which is only a missed climb.
  }
}

export const useDailySun = create<DailySunState>()((set, get) => ({
  target: 0,
  from: 0,
  reached: false,
  momentId: 0,
  lanterns: [false, false, false, false, false, false, false],
  tickId: 0,
  set: ({ target, reached, lanterns }) => {
    const before = get();
    const lit = (list: ReadonlyArray<boolean>): number => list.filter(Boolean).length;
    set({ target, reached, lanterns, tickId: lit(lanterns) > lit(before.lanterns) && before.lanterns.some(Boolean) ? before.tickId + 1 : before.tickId });
  },
  reachedNow: () => set((state) => ({ momentId: state.momentId + 1 })),
  seen: (fraction) => {
    writeSeen(fraction);
    set({ from: fraction });
  },
}));
