"use client";
/**
 * Next challenge on the results sheet (founder rulings 2026-12-13, lines 120 and 123): after a pass, the island's
 * next challenge opens in place. The result ends (the loop's dismissResult); the run is cleared, so [world]'s
 * stage sets the island back to ready (clearRun: stage key "none", no last reply); the next challenge opens with
 * its starter or this session's edits (useOpenChallenge's open, which points the address bar at it); and the
 * focus moves to the goal sign, which carries the new goal in its name. Nothing remounts and nothing new animates.
 */
import { useCallback, useEffect, useRef, type RefObject } from "react";
import { clearRun } from "@/lib/stores/session";
import { pageLoop } from "@/lib/ui/loop";
import type { RunKit } from "@/lib/ui/run/runKit";
import type { KitChallenge } from "@/lib/ui/kit/challenge";
import type { OpenChallenge } from "./useOpenChallenge";

/** The goal sign: the kit's ObjectiveTicket (components/screens/kit/Signs.tsx). */
const GOAL_SIGN = '[data-kit-part="objective"]';

/** Next challenge's action for the results sheet; null on the island's last challenge, which has no Next. */
export function useNextChallenge(opened: OpenChallenge, getKit: () => RunKit, root: RefObject<HTMLElement | null>, handoff: ((next: KitChallenge) => boolean) | null = null): (() => void) | null {
  const { challenge, next, open } = opened;
  const nextId = next?.id ?? null;
  /** The challenge whose goal sign takes the focus once it shows; set only by Next. */
  const focusOn = useRef<string | null>(null);
  const onNext = useCallback((): void => {
    if (nextId === null) throw new Error("Next challenge was pressed on the island's last challenge");
    pageLoop(getKit).dismissResult();
    clearRun();
    // The next challenge's concept may have a lesson to do first: the root takes the screen over instead.
    if (next !== null && handoff !== null && handoff(next)) return;
    focusOn.current = nextId;
    open(nextId);
  }, [getKit, handoff, next, nextId, open]);
  useEffect(() => {
    if (focusOn.current !== challenge.id) return;
    focusOn.current = null;
    const sign = root.current?.querySelector<HTMLElement>(GOAL_SIGN) ?? null;
    if (sign === null) throw new Error("the island kit screen has no goal sign to focus");
    sign.focus();
  }, [challenge.id, root]);
  return nextId === null ? null : onNext;
}
