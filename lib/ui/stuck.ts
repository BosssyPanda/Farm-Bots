/**
 * When Bossy helps by himself (owner pick "2 wrong runs or 2 quiet minutes", 2026-12-23): the next hint opens after 2 counted wrong
 * runs since the last help, or after 120 quiet seconds. Pure rule with the clock handed in; lib/ui/useStuck.ts runs it on a timer.
 *
 * Quiet = no key press, pointer press or scroll for 120 s while the tab is visible, the task is not solved, no run is on and no
 * card, greeting, results paper, step by step, flying sign, menu or Java words paper is open. While anything of that is so, the
 * quiet clock keeps starting again, and so does it after any act or any help (a hint the player opened with a click counts as help).
 */

/** Counted wrong runs since the last help that open the next hint. */
export const STUCK_WRONG_RUNS = 2;
/** Quiet milliseconds that open the next hint. */
export const STUCK_QUIET_MS = 120_000;

export interface StuckState {
  /** The task's wrong-run count at the last help (or when the task opened). */
  readonly wrongBase: number;
  /** When the quiet minutes began (epoch ms); moves on with every act and every moment the page is not quiet. */
  readonly quietSince: number;
}

export type StuckEvent =
  /** A key press, pointer press or scroll on the page. */
  | { readonly kind: "act"; readonly now: number }
  /** A hint opened, by the player or by Bossy: the count of wrong runs and the quiet clock start again. */
  | { readonly kind: "help"; readonly now: number; readonly wrongRuns: number }
  /** The clock moved on; `quiet` is false while a run is on, the task is solved, the tab is hidden or a card, paper or menu is open: nothing counts then. */
  | { readonly kind: "tick"; readonly now: number; readonly wrongRuns: number; readonly quiet: boolean };

export function freshStuck(now: number, wrongRuns: number): StuckState {
  return { wrongBase: wrongRuns, quietSince: now };
}

/** The state after the event, and whether Bossy helps now. A help starts both counts again, as a click on Hint does. */
export function stuckStep(state: StuckState, event: StuckEvent): { readonly state: StuckState; readonly help: boolean } {
  if (event.kind === "act") return { state: { ...state, quietSince: event.now }, help: false };
  if (event.kind === "help") return { state: freshStuck(event.now, event.wrongRuns), help: false };
  // A count that went down (a pass, a new save) is the new base.
  const base = Math.min(state.wrongBase, event.wrongRuns);
  const quietSince = event.quiet ? state.quietSince : event.now;
  const wrong = event.quiet && event.wrongRuns - base >= STUCK_WRONG_RUNS;
  const waited = event.quiet && event.now - quietSince >= STUCK_QUIET_MS;
  if (wrong || waited) return { state: freshStuck(event.now, event.wrongRuns), help: true };
  return { state: { wrongBase: base, quietSince }, help: false };
}
