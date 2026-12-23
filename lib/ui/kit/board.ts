/**
 * The results board for method challenges (founder answers 2026-12-13: line 128 "Results board now" and line 129's
 * correction; line 146 "Wooden signboard (rec)", a wooden sign on two posts at the bottom left; line 147 approves its
 * three labels): one visible test of the player's method, from the run reply's visible call (run.call), the call
 * written as Java, what the method returned and what was expected (backend's `expected`: the visible case's one right
 * value, null when there is no single right value). Every method challenge has it, its method line from the
 * challenge's visibleCall (backend ed6c7bf; the challenge reader holds it set exactly on method challenges); a challenge
 * where Bossy acts has none, its island acts the run out. Plain data and pure rules:
 *
 *   before any result    the method line                                                   no rows   no stamp
 *   a run is out         the board as it was before the run; values show the dash                    no stamp
 *   passed, not yet      the reply's call   Returned, Expected                                       PASSED, NOT YET
 *   no call (a compile   the last call this challenge's replies carried, else the method line  no rows NOT YET
 *     error: nothing ran)
 *   returned null        the reply's call   Returned: nothing returned (it threw, or ran out of time inside it)
 *   expected null        the reply's call   the Expected row is left off, its height kept           by the verdict
 *
 * The stamp speaks for the shown test alone: with both values known, PASSED when Returned equals Expected, else NOT YET
 * (hidden tests that failed do not show here; the clipboard says them). Without a value to compare it follows the run's verdict.
 */
import { plainNumbers } from "@/lib/client/plainNumbers";
import { runNote } from "@/lib/client/runNote";
import type { ChallengeVisibleCall } from "@/lib/ui/challenges";
import type { RunDone, VisibleCall } from "@/lib/ui/runTypes";
import type { KitChallenge } from "./challenge";

/**
 * "ready": before any result for this challenge (and while its first run is out: the board stays as it is).
 * "running": a run is out after a result. "passed" and "not-yet": the latest reply's outcome.
 */
export type BoardState = "ready" | "running" | "passed" | "not-yet";

/** A row's value: a Java literal from run.call; nothing returned; or pending, the dash while a run is out. */
export type BoardValue =
  | { readonly kind: "literal"; readonly text: string }
  | { readonly kind: "nothing" }
  | { readonly kind: "pending" };

export interface BoardRows {
  readonly returned: BoardValue;
  /** Null when the call has no single right value: the row is left off and its height kept. */
  readonly expected: BoardValue | null;
  /** The run did not pass and the method returned a value other than the expected one (drawn in the tag's red). */
  readonly wrong: boolean;
}

export interface KitBoard {
  readonly state: BoardState;
  /**
   * The call as Java, exactly as run.call writes it ("fullBaskets(401, 1)"; an engine object shows by its type name);
   * before any call, the method line: the visible call's method with its parameter names ("fullBaskets(crops, basketSize)").
   */
  readonly call: string;
  /** Null: no rows, before any result and after a reply with no call (nothing ran), and while a run is out from those. */
  readonly rows: BoardRows | null;
}

/** What the board reads from the session. */
export interface BoardInputs {
  /** The session's latest reply, for whichever challenge; null before the first. */
  readonly lastRun: RunDone | null;
  /** The latest visible call this challenge's replies carried; null before one did. */
  readonly lastCall: VisibleCall | null;
  /** A run is out: its reply has not come back yet. */
  readonly running: boolean;
}

/** The method line: the visible call's method and its parameter names, as Java. */
const methodLine = (call: ChallengeVisibleCall): string => `${call.method}(${call.params.join(", ")})`;
const javaCall = (call: VisibleCall): string => plainNumbers(`${call.method}(${call.args.join(", ")})`);
const literal = (text: string): BoardValue => ({ kind: "literal", text: plainNumbers(text) });
const NOTHING: BoardValue = { kind: "nothing" };
const PENDING: BoardValue = { kind: "pending" };

function rowsOf(call: VisibleCall, passed: boolean): BoardRows {
  return {
    returned: call.returned === null ? NOTHING : literal(call.returned),
    expected: call.expected === null ? null : literal(call.expected),
    wrong: !passed && call.returned !== null && call.expected !== null && call.returned !== call.expected,
  };
}

/** The board a finished reply leaves: its call and values, or with no call the last one this challenge had. */
function resultBoard(done: RunDone, lastCall: VisibleCall | null, method: string): KitBoard {
  const verdict = runNote(done.response).kind === "passed" ? "passed" : "not-yet";
  const call = done.response.run?.call ?? null;
  if (call === null) return { state: verdict, call: lastCall === null ? method : javaCall(lastCall), rows: null };
  // The stamp speaks for the shown test alone: with both values known, Returned equal to Expected is PASSED (the clipboard keeps the hidden tests' verdict).
  const state: BoardState = call.returned !== null && call.expected !== null ? (call.returned === call.expected ? "passed" : "not-yet") : verdict;
  return { state, call: javaCall(call), rows: rowsOf(call, state === "passed") };
}

/** While a run is out: the board as it was, with no stamp; the values it showed become the dash. */
function runningBoard(board: KitBoard): KitBoard {
  if (board.state === "ready") return board;
  const rows = board.rows === null ? null : { returned: PENDING, expected: board.rows.expected === null ? null : PENDING, wrong: false };
  return { state: "running", call: board.call, rows };
}

/** The board for the open challenge, or null where Bossy acts (no visible call). */
export function kitBoard(challenge: Pick<KitChallenge, "id" | "visibleCall">, inputs: BoardInputs): KitBoard | null {
  if (challenge.visibleCall === null) return null;
  const method = methodLine(challenge.visibleCall);
  const { lastRun } = inputs;
  const done = lastRun !== null && lastRun.submission.objectiveId === challenge.id ? lastRun : null;
  const board: KitBoard = done === null ? { state: "ready", call: method, rows: null } : resultBoard(done, inputs.lastCall, method);
  return inputs.running ? runningBoard(board) : board;
}
