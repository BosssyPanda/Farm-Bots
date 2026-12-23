/*
 * Code behind a note sign never runs: Java skips a line that starts with //, SQL one that starts with --. A beginner who clicks into a
 * task's note and types there writes the right code and still gets a wrong run, so the screen says which line it is (2026-12-23).
 * Pure: no React, no I/O.
 */
export type NoteSign = "//" | "--";

/** The words under the code. {n} is the line's number. PENDING THE FOUNDER'S YES. */
export const CODE_IN_NOTE_LINES: Readonly<Record<NoteSign, string>> = {
  "//": "Line {n} starts with //, so Java skips it. Put your code on a new line.",
  "--": "Line {n} starts with --, so SQL skips it. Put your query on a new line.",
};

/** What code holds and a plain sentence does not: a call, a value given to a name, or the ; at the end; in SQL a clause. */
const CODE: Readonly<Record<NoteSign, RegExp>> = {
  "//": /;|[\w$]\s*\(|[\w$\]]\s*=\s*\S/,
  "--": /;|\b(?:select|from|where|insert|update|delete|create|begin|commit|rollback)\b/i,
};

/** What was typed into one of the task's own notes: the text between the longest start and the longest end the 2 share. */
function typedInto(row: string, given: readonly string[]): string {
  let least = row;
  for (const note of given) {
    let start = 0;
    while (start < note.length && start < row.length && note[start] === row[start]) start += 1;
    let end = 0;
    while (end < note.length - start && end < row.length - start && note[note.length - 1 - end] === row[row.length - 1 - end]) end += 1;
    const between = row.slice(start, row.length - end);
    // A note of the task only when most of it still stands there.
    if (start + end >= note.length * 0.6 && between.length < least.length) least = between;
  }
  return least;
}

/** The 1-based line on which the player's code stands behind a note sign; null for none. The task's own notes do not count. */
export function codeInNote(now: string, start: string, sign: NoteSign): number | null {
  const given = start.split("\n").map((row) => row.trim()).filter((row) => row.startsWith(sign));
  const at = now.split("\n").findIndex((line) => {
    const row = line.trim();
    return row.startsWith(sign) && !given.includes(row) && CODE[sign].test(typedInto(row, given));
  });
  return at < 0 ? null : at + 1;
}

/** The sentence for that line, or null when no code stands in a note. */
export function codeInNoteLine(now: string, start: string, sign: NoteSign): string | null {
  const line = codeInNote(now, start, sign);
  return line === null ? null : CODE_IN_NOTE_LINES[sign].replace("{n}", String(line));
}
