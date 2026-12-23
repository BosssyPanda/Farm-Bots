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
  /** Whether a text is a whole piece of code. A plain sentence about code ("moisture = what the scan reads") is none: a player's own notes are right. */
  readonly isCode: (text: string) => boolean;
}

const JAVA_WORDS = /\b(?:public|private|protected|static|final|abstract|class|interface|extends|implements|void|int|double|boolean|char|long|String|new|return|if|else|for|while|throw|throws|try|catch|this|super|import)\b/g;
/** 3 plain words in a row, outside texts and beside Java's own words: somebody writes a sentence. */
const isSentence = (text: string): boolean => /(?:\b[A-Za-z']+\s+){2,}[A-Za-z']+/.test(text.replace(/"[^"]*"/g, '""').replace(JAVA_WORDS, " ; "));

/** A block's head or end, a call, a value given to a name, a count, or anything with a ; behind it that has a sign of code. */
function isJava(text: string): boolean {
  const code = text.trim();
  if (/[{}]$/.test(code)) return true;
  if (/^[\w.]+\(.*\)\s*;?$/.test(code) || /^[\w.[\]]+\s*(?:\+\+|--)\s*;?$/.test(code) || /^(?:if|for|while)\s*\(.*\)$/.test(code)) return true;
  if (isSentence(code)) return false;
  if (/^(?:[A-Za-z_][\w<>[\], ]*\s+)?[\w.[\]]+\s*[+\-*/%]?=(?!=)\s*\S/.test(code)) return true;
  return /;$/.test(code) && (/[=(]/.test(code) || /^(?:return|break|continue)\b/.test(code) || /^(?:(?:public|private|protected|static|final)\s+)*(?:int|double|boolean|char|long|[A-Z][\w<>]*)(?:\[\])*\s+\w+\s*;$/.test(code));
}

/** Java. The words are PENDING THE FOUNDER'S YES (the database's: components/screens/sql/copy.ts). */
export const JAVA_NOTE: NoteRule = {
  sign: "//",
  says: "Line {n} starts with //, so Java skips it. Put your code on a new line.",
  isCode: isJava,
};

/** What the player typed into one of the task's own notes: the line without the beginning and the end it shares with that note. */
function typedInto(row: string, given: readonly string[]): string {
  let rest = row;
  for (const note of given) {
    let same = 0;
    while (same < note.length && note[same] === row[same]) same += 1;
    let end = 0;
    while (end < note.length - same && end < row.length - same && note[note.length - 1 - end] === row[row.length - 1 - end]) end += 1;
    if (row.length - same - end < rest.length) rest = row.slice(same, row.length - end);
  }
  return rest;
}

/** The 1-based line on which the player's code stands behind a note sign; null for none. The task's own notes do not count, nor code that also stands on a line of its own. */
export function codeInNote(now: string, start: string, { sign, isCode }: NoteRule): number | null {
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
    // Typed into a note of the task, or a note of the player's own.
    return [typedInto(row, given), row.slice(sign.length)].some((typed) => isCode(typed) && !added.includes(typed.trim()));
  });
  return at < 0 ? null : at + 1;
}

/** The sentence for that line, or null when no code stands in a note. */
export function codeInNoteLine(now: string, start: string, rule: NoteRule): string | null {
  const line = codeInNote(now, start, rule);
  return line === null ? null : rule.says.replace("{n}", String(line));
}
