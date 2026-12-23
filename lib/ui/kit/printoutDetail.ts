/**
 * The printout strip's detail block, as data: the first failed check's message, Java's messages for a compile
 * error, or the exception that ended a crashed run (brief-kit-notpassed.md, the strip's body order). No words
 * here: the heading "Java's message" and the place format are copy. The detail is left out when the note
 * above the strip already is that message (a structure check, a refused rule).
 */
import { plainCrash } from "@/lib/client/crashWords";
import { plainNumbers } from "@/lib/client/plainNumbers";
import type { RunResponseV2 } from "@/lib/ui/runTypes";
import type { RunNote } from "./runNote";

export interface JavaMessage {
  /** 1-based; 0 when the message has no place. */
  readonly line: number;
  /** 1-based; 0 when the message has no column. */
  readonly col: number;
  readonly message: string;
}

export type KitPrintoutDetail =
  | { readonly kind: "check"; readonly message: string }
  | { readonly kind: "java"; readonly messages: readonly JavaMessage[] }
  | { readonly kind: "crash"; readonly type: string; readonly message: string };

function failedCheck(response: RunResponseV2, note: RunNote): KitPrintoutDetail | null {
  const failing = response.verdict?.checks.find((check) => !check.passed);
  if (failing === undefined || failing.passed) return null;
  const message = plainNumbers(plainCrash(failing.message));
  if (note.kind === "not-yet" && note.line === message) return null;
  return { kind: "check", message };
}

export function printoutDetail(response: RunResponseV2, note: RunNote): KitPrintoutDetail | null {
  switch (response.status) {
    case "ok":
      return failedCheck(response, note);
    case "compile_error":
      if (response.diagnostics.length === 0) return null;
      return { kind: "java", messages: response.diagnostics.map(({ line, col, message }) => ({ line, col, message })) };
    case "runtime_error": {
      const error = response.run === null ? null : response.run.runtimeError;
      return error === null ? null : { kind: "crash", type: error.type, message: error.message };
    }
    default:
      return null;
  }
}
