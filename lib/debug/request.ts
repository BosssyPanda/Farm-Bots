/*
 * Step by step: the debug run request. It is the normal run request with mode "debug" for the code that ran last
 * (same objective id, wrapper, files and save), sent to the run API. It does NOT go through the RunController: a debug
 * run commits nothing to the save (no XP, no passes, no counters) and never moves the session.
 * The reply is the normal envelope plus `trace` ($S/orders/runner-border.md). When there is no usable trace the player
 * gets the kit's normal note for that reply (lib/client/runNote.ts), never a guess.
 */
import { runNote } from "@/lib/client/runNote";
import { RUN_ENDPOINT } from "@/lib/client/runController";
import { parseRunReply, type RunResponseV2, type RunSubmissionV2 } from "@/lib/runner/contract";
import { parseTrace, type DebugTrace } from "./trace";

/** DRAFT words: the server could not be reached; the same sentence the run uses for a lost connection. */
export const NO_CONNECTION_LINE = "The game could not reach the server. Check your connection and try again.";
/** DRAFT words: the server answered but sent no steps. */
export const NO_STEPS_LINE = "Step by step could not follow this run. Press Run, then try again.";

/** `reply` is the whole reply when the contract accepts it (the frames and the start the field is built from), else null: the steps still show. */
export type DebugOutcome = { readonly ok: true; readonly trace: DebugTrace; readonly reply: RunResponseV2 | null } | { readonly ok: false; readonly line: string };

export type DebugTransport = (url: string, init: { method: "POST"; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<Response>;

/** The submission a debug run sends: the run's own, with the mode changed. */
export function debugSubmission(last: RunSubmissionV2): RunSubmissionV2 {
  return { ...last, mode: "debug" };
}

export async function requestDebugTrace(last: RunSubmissionV2, transport: DebugTransport, signal?: AbortSignal): Promise<DebugOutcome> {
  const submission = debugSubmission(last);
  let status: number;
  let text: string;
  try {
    const reply = await transport(RUN_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(submission), signal });
    status = reply.status;
    text = await reply.text();
  } catch {
    return { ok: false, line: NO_CONNECTION_LINE };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    raw = null;
  }
  const trace = typeof raw === "object" && raw !== null ? parseTrace((raw as { trace?: unknown }).trace) : null;
  const parsed = parseRunReply(status, text, submission);
  if (trace !== null) return { ok: true, trace, reply: parsed.ok ? parsed.value : null };
  if (!parsed.ok) return { ok: false, line: NO_STEPS_LINE };
  const note = runNote(parsed.value, { explainHiddenTests: false, files: submission.files });
  return { ok: false, line: note.kind === "not-yet" ? note.line : NO_STEPS_LINE };
}
