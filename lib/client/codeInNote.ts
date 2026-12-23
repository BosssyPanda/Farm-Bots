/*
 * Code behind a note sign never runs: Java skips a line that starts with //, SQL one that starts with --. A beginner who clicks into a
 * task's note and types there writes the right code and still gets a wrong run, so the screen says which line it is (2026-12-23).
 * Pure: no React, no I/O.
 */
export interface NoteRule {
  /** What a note line starts with. */
  readonly sign: string;
  /** The words under the code; {n} is the line's number. */
  readonly says: string;
  /** What code holds and a plain sentence does not. */
  readonly code: RegExp;
}

/** Java. Code is a call (no space before its bracket: "on (1, 0)" is a place), a value given to a name, a ; or a {. The words are PENDING THE FOUNDER'S YES (the database's: components/screens/sql/copy.ts). */
export const JAVA_NOTE: NoteRule = {
  sign: "//",
  says: "Line {n} starts with //, so Java skips it. Put your code on a new line.",
  code: /[;{]|\w\(|[\w\]]\s*=\s*\S/,
};

/** What follows the longest beginning the line shares with one of the task's own notes: there the player typed. */
function typedInto(row: string, given: readonly string[]): string {
  let rest = row;
  for (const note of given) {
    let same = 0;
    while (same < note.length && note[same] === row[same]) same += 1;
    if (row.length - same < rest.length) rest = row.slice(same);
  }
  return rest;
}

/** The 1-based line on which the player's code stands behind a note sign; null for none. The task's own notes do not count, nor code that also stands on a line of its own. */
export function codeInNote(now: string, start: string, { sign, code }: NoteRule): number | null {
  const trimmed = (text: string): string[] => text.split("\n").map((row) => row.trim());
  const given = trimmed(start);
  const rows = trimmed(now);
  // The lines the player added: each line of the task counts once.
  const left = [...given];
  const added = rows.filter((row) => {
    const same = left.indexOf(row);
    if (same >= 0) left.splice(same, 1);
    return same < 0;
  });
  const at = rows.findIndex((row) => {
    if (!row.startsWith(sign) || given.includes(row)) return false;
    const typed = typedInto(row, given);
    return code.test(typed) && !added.includes(typed.trim());
  });
  return at < 0 ? null : at + 1;
}

/** The sentence for that line, or null when no code stands in a note. */
export function codeInNoteLine(now: string, start: string, rule: NoteRule): string | null {
  const line = codeInNote(now, start, rule);
  return line === null ? null : rule.says.replace("{n}", String(line));
}
