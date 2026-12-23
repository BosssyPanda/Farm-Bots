/**
 * A server-run step's reply as the clipboard shows it (pure, no stores): a pass is only the Right line, a wrong run the
 * "Not yet" line runNote gives, a refused edit one of the two approved sentences, and busy, offline and server errors the
 * sentences the challenge screen already shows. The screen keeps only the newest.
 */
import { allTestsMatch, atMostLines, KIT_COPY } from "@/components/screens/kit/copy";
import { runNote, type NoteFile } from "@/lib/client/runNote";
import type { StepRunResult } from "@/lib/client/stepSession";
import type { ResultLine } from "./LessonSheet";

/** The engine's refusal codes (engine/src/farmbots/step/Splice.java). */
const ONE_TOKEN = "step-one-token";
const TOO_LONG = "step-too-long";
const LIMIT = /more than (\d+) lines?/;

export interface StepResultView {
  readonly lines: readonly ResultLine[];
  /** The 1-based line a compile error marks in the player's program; null for none. */
  readonly markedLine: number | null;
  readonly passed: boolean;
}

/** A reply the step screen cannot show (no verdict where the engine always writes one): the screen throws it, never hides it. */
export class StepReplyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StepReplyError";
  }
}

type Done = Extract<StepRunResult, { readonly kind: "done" }>;

/** `files`: the code that ran; `start`: the code the step opened with. */
export function stepResultView(done: Done, files?: readonly NoteFile[], start?: readonly NoteFile[]): StepResultView {
  const { response } = done;
  if (done.passed) {
    const total = response.verdict?.cases.total;
    if (total === undefined) throw new StepReplyError("a passing step run carries no case total");
    const xp = done.reward === null ? 0 : done.reward.xp;
    return { lines: [{ kind: "ok", text: allTestsMatch(total), xp }], markedLine: null, passed: true };
  }
  const first = response.diagnostics[0];
  if (response.status === "gate_error" && first !== undefined) {
    if (first.code === ONE_TOKEN) return { lines: [{ kind: "bad", text: KIT_COPY.oneToken }], markedLine: null, passed: false };
    if (first.code === TOO_LONG) {
      const limit = LIMIT.exec(first.message);
      if (limit !== null) return { lines: [{ kind: "bad", text: atMostLines(Number(limit[1])) }], markedLine: null, passed: false };
    }
  }
  const note = runNote(response, { files, start });
  if (note.kind !== "not-yet") throw new StepReplyError(`a step run answered "${response.status}" with no verdict to show`);
  return { lines: [{ kind: "bad", text: note.line }], markedLine: note.reason === "compile-error" ? note.codeLine : null, passed: false };
}
