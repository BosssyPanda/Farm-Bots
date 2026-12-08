/**
 * Session store (AGENTS.md 6.4): where the player is in the edit, run, replay loop.
 * It only records the phase; the run bar and the runner client (M2, later wave)
 * drive it. No network calls live here.
 *
 *   editing -> submitting -> playing -> result -> editing
 *   Stop: submitting | playing -> editing. Failures: submitting | playing -> error.
 */
import { create } from "zustand";

export const SESSION_PHASES = ["editing", "submitting", "playing", "result", "error"] as const;
export type SessionPhase = (typeof SESSION_PHASES)[number];

const TRANSITIONS: Readonly<Record<SessionPhase, readonly SessionPhase[]>> = {
  editing: ["submitting"],
  // A runner can answer without frames (compile error, failed hidden case): straight to result.
  submitting: ["playing", "result", "error", "editing"],
  playing: ["result", "error", "editing"],
  result: ["editing", "submitting"],
  error: ["editing", "submitting"],
};

export interface SessionState {
  readonly sessionPhase: SessionPhase;
  /** Set only in the error phase. */
  readonly errorMessage: string | null;
}

const INITIAL_SESSION: SessionState = { sessionPhase: "editing", errorMessage: null };

export class SessionTransitionError extends Error {
  constructor(
    readonly from: SessionPhase,
    readonly to: SessionPhase,
  ) {
    super(`session cannot go ${from} -> ${to}`);
    this.name = "SessionTransitionError";
  }
}

export const useSessionStore = create<SessionState>()(() => INITIAL_SESSION);

export function canTransition(from: SessionPhase, to: SessionPhase): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Moves to `to`; throws SessionTransitionError on a move the loop does not allow. */
export function transitionSession(to: SessionPhase, errorMessage?: string): void {
  const from = useSessionStore.getState().sessionPhase;
  if (!canTransition(from, to)) throw new SessionTransitionError(from, to);
  if (to === "error") {
    const message = errorMessage?.trim();
    if (!message) throw new Error("the error phase needs a message for the player");
    useSessionStore.setState({ sessionPhase: to, errorMessage: message });
    return;
  }
  if (errorMessage !== undefined) throw new Error(`only the error phase takes a message, not ${to}`);
  useSessionStore.setState({ sessionPhase: to, errorMessage: null });
}

export function resetSession(): void {
  useSessionStore.setState(INITIAL_SESSION, true);
}

export const selectSessionPhase = (state: SessionState): SessionPhase => state.sessionPhase;
export const selectSessionError = (state: SessionState): string | null => state.errorMessage;
export const selectIsBusy = (state: SessionState): boolean =>
  state.sessionPhase === "submitting" || state.sessionPhase === "playing";
