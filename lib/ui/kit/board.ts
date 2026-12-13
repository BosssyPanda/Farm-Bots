/**
 * The results board for method challenges (founder answers 2026-12-13, line 128 "Results board now" and the
 * correction on line 129): one visible test of the player's method, from the run reply's visible call
 * (run.call): the call written as Java, what the method returned, and what was expected (backend's
 * `expected`: the visible case's one right value, null when there is no single right value). Two looks are on
 * trial behind ?board= ("stage" or "sheet"); with no switch there is no board. Plain data and pure rules.
 */
import type { PlayerFile } from "@/fixtures/engine/first-pass/types";
import { runNote } from "@/lib/client/runNote";
import type { RunDone } from "@/lib/ui/runTypes";
import type { KitChallenge } from "./challenge";

/** The query parameter that turns a board look on: /island/home-farm?challenge=split-the-harvest&board=stage. */
export const BOARD_PARAM = "board";
export const BOARD_VARIANTS = ["stage", "sheet"] as const;
/** "stage": a plank board standing on the island's stage. "sheet": a paper sheet clipped under the goal ticket. */
export type BoardVariant = (typeof BOARD_VARIANTS)[number];

/** Before a result (or while a run waits for its reply), after a pass, after any other result with a call. */
export type BoardState = "ready" | "passed" | "not-yet";

export interface KitBoard {
  readonly state: BoardState;
  /**
   * The call as Java: after a run, the visible call exactly as run.call writes it ("fullBaskets(401, 1)"; an
   * engine object shows by its type name); before one, the starter's first method with its parameter names.
   */
  readonly call: string;
  /** The returned literal as run.call has it; null before a run, and when the method returned nothing. */
  readonly returned: string | null;
  /** The one right value as a literal (run.call's expected); null before a run and when there is none. */
  readonly expected: string | null;
}

export interface MethodParam {
  readonly type: string;
  readonly name: string;
}

/** A public method a starter declares: the hidden tests call it. */
export interface StarterMethod {
  readonly returns: string;
  readonly name: string;
  readonly params: readonly MethodParam[];
}

/** A method challenge's starter declares no public method, so the board has no method to show. */
export class BoardStarterError extends Error {
  constructor(objectiveId: string) {
    super(`method challenge "${objectiveId}" has a starter with no public method for the results board to show`);
    this.name = "BoardStarterError";
  }
}

/** The ?board= switch: exactly "stage" or "sheet" turns a look on; anything else, a repeat or none is off (null). */
export function boardVariantOf(query: Readonly<Record<string, string | string[] | undefined>> | undefined): BoardVariant | null {
  const value = query?.[BOARD_PARAM];
  return BOARD_VARIANTS.find((variant) => variant === value) ?? null;
}

/** A public method declaration at the start of a line: return type, name, parameter list (never a class). */
const METHOD_DECLARATION = /^[ \t]*public[ \t]+(?!class\b)([\w.<>[\], ]+?)[ \t]+(\w+)[ \t]*\(([^)]*)\)/gm;

function paramsOf(list: string): readonly MethodParam[] {
  return list
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map((part) => {
      const at = part.lastIndexOf(" ");
      return { type: part.slice(0, at).trim(), name: part.slice(at + 1) };
    });
}

function methodOf(match: RegExpMatchArray): StarterMethod {
  const [, returns = "", name = "", params = ""] = match;
  return { returns: returns.trim(), name, params: paramsOf(params) };
}

/** The public methods the starter's editable files declare, in order. */
export function starterMethods(starter: readonly PlayerFile[]): readonly StarterMethod[] {
  return starter.filter((file) => file.readOnly !== true).flatMap((file) => [...file.content.matchAll(METHOD_DECLARATION)].map(methodOf));
}

const signatureCall = (method: StarterMethod): string => `${method.name}(${method.params.map((param) => param.name).join(", ")})`;

/**
 * The board for the open challenge: none for a drone challenge (its island acts the run out). Otherwise the
 * visible call of the latest reply for this challenge, passed or not yet by its run note; before a run, while a
 * new run waits for its reply, and after a reply with no call (a compile error), the starter's first method with
 * no values ("ready").
 */
export function kitBoard(challenge: Pick<KitChallenge, "id" | "wrapper" | "starter">, lastRun: RunDone | null, waiting: boolean): KitBoard | null {
  if (challenge.wrapper !== "none") return null;
  const first = starterMethods(challenge.starter)[0];
  if (first === undefined) throw new BoardStarterError(challenge.id);
  const done = !waiting && lastRun !== null && lastRun.submission.objectiveId === challenge.id ? lastRun : null;
  const call = done?.response.run?.call ?? null;
  if (done === null || call === null) return { state: "ready", call: signatureCall(first), returned: null, expected: null };
  return {
    state: runNote(done.response).kind === "passed" ? "passed" : "not-yet",
    call: `${call.method}(${call.args.join(", ")})`,
    returned: call.returned,
    expected: call.expected,
  };
}
