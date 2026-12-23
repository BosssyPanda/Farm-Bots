/**
 * The timer half of lib/ui/stuck.ts: listens for key presses, pointer presses and scrolls, looks at the clock once a second and
 * at once when the wrong-run count changes, and calls `onHelp` when the rule says Bossy helps. Nothing here takes the focus.
 */
import { useEffect, useRef, useState } from "react";
import { freshStuck, stuckStep, type StuckEvent, type StuckState } from "./stuck";

export interface StuckInput {
  /** A new key starts the count again (the task's id). */
  readonly taskKey: string;
  /** Counted wrong runs of this task so far. */
  readonly wrongRuns: number;
  /** False while the task is solved, a run is on, or a card, greeting, results paper, step by step, flying sign, menu or Java words paper is open. */
  readonly quiet: boolean;
  /** Bossy helps: open the next hint (or let Show me glow). */
  readonly onHelp: () => void;
  /** Hint opened by the player: pass a new value (any number that changes) each time, so the counts start again. */
  readonly helpTick?: number;
  readonly now?: () => number;
}

/** How often the clock is looked at (milliseconds); a test makes it short and moves `Date.now` instead of waiting 2 minutes. */
export const stuckTiming = { tickMs: 1000 };

/** The tab is shown and the island's menu (its own state, so read from the page) is shut. */
function pageCalm(): boolean {
  if (typeof document === "undefined") return true;
  return document.visibilityState !== "hidden" && document.querySelector('[data-kit-part="menuButton"][aria-expanded="true"]') === null;
}

/**
 * A number that changes each time the player opens a hint (the note opening, or one more hint showing), so the rule starts its counts
 * again for a hint they asked for themselves, as for one Bossy opened.
 */
export function useHelpTick(hintOpen: boolean, shown: number): number {
  const [seen, setSeen] = useState({ tick: 0, open: hintOpen, shown });
  if (seen.shown !== shown || seen.open !== hintOpen) setSeen({ tick: seen.tick + ((hintOpen && !seen.open) || seen.shown !== shown ? 1 : 0), open: hintOpen, shown });
  return seen.tick;
}

export function useStuck({ taskKey, wrongRuns, quiet, onHelp, helpTick = 0, now = Date.now }: StuckInput): void {
  const state = useRef<StuckState | null>(null);
  const keyRef = useRef<string | null>(null);
  const latest = useRef({ wrongRuns, quiet, onHelp, now });
  useEffect(() => {
    latest.current = { wrongRuns, quiet, onHelp, now };
  });
  // One path for every event: a task of a new key, a click-opened hint and the quiet minutes all go through the pure rule.
  const send = useRef((event: StuckEvent): void => {
    const current = state.current;
    if (current === null) return;
    const result = stuckStep(current, event);
    state.current = result.state;
    if (result.help) latest.current.onHelp();
  });
  useEffect(() => {
    keyRef.current = taskKey;
    state.current = freshStuck(latest.current.now(), latest.current.wrongRuns);
  }, [taskKey]);
  const lastHelpTick = useRef(helpTick);
  useEffect(() => {
    if (lastHelpTick.current === helpTick) return;
    lastHelpTick.current = helpTick;
    send.current({ kind: "help", now: latest.current.now(), wrongRuns: latest.current.wrongRuns });
  }, [helpTick]);
  const tick = useRef((): void => {
    const { wrongRuns: runs, quiet: calm, now: clock } = latest.current;
    send.current({ kind: "tick", now: clock(), wrongRuns: runs, quiet: calm && pageCalm() });
  });
  useEffect(() => {
    const act = (): void => send.current({ kind: "act", now: latest.current.now() });
    const events = ["keydown", "pointerdown", "scroll"] as const;
    for (const name of events) window.addEventListener(name, act, { capture: true, passive: true });
    const timer = window.setInterval(() => tick.current(), stuckTiming.tickMs);
    return () => {
      for (const name of events) window.removeEventListener(name, act, { capture: true });
      window.clearInterval(timer);
    };
  }, []);
  // A new count of wrong runs is looked at now, not at the next second.
  useEffect(() => tick.current(), [wrongRuns, quiet]);
}
