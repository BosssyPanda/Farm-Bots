/**
 * What autocorrect just did on the screen (owner pick "Bossy fixes it", 2026-12-23): the words it repaired, or the question it asks.
 * One place for every screen that types Java (challenges, Tweak, Fix, Write), so the editor mark, the note and the 2 buttons read the
 * same state. Pure of React apart from the store. Nothing here is saved: a reload forgets it.
 *
 * Marks and the question are tied to the text they were made for: they show only while the player's text is still exactly that
 * text, so the first key press takes them off by itself, and a run clears them too (clearFix).
 */
import { create } from "zustand";
import { askLine, fixLines, type Ask, type Fix } from "@/lib/client/fixNote";

export interface FixShown {
  /** The challenge or step the repair belongs to. */
  readonly scope: string;
  readonly fixes: readonly Fix[];
  /** The text each repaired file holds on the screen right now: the marks show only while the editor still holds exactly this. */
  readonly texts: Readonly<Record<string, string>>;
  /** The question when 2 words fit; null for none. */
  readonly ask: Ask | null;
  /** The text the question was asked about (the same file as ask.file). */
  readonly askText: string | null;
}

interface FixStore {
  readonly shown: FixShown | null;
}

export const useFixStore = create<FixStore>()(() => ({ shown: null }));

/** Autocorrect repaired these words; `texts` is each repaired file as the screen now shows it. */
export function showFixes(scope: string, fixes: readonly Fix[], texts: Readonly<Record<string, string>>): void {
  useFixStore.setState({ shown: { scope, fixes, texts, ask: null, askText: null } });
}

/** Two words fit equally well; the typed text stays as it is. */
export function showAsk(scope: string, ask: Ask, askText: string): void {
  useFixStore.setState({ shown: { scope, fixes: [], texts: {}, ask, askText } });
}

export function clearFix(): void {
  if (useFixStore.getState().shown !== null) useFixStore.setState({ shown: null });
}

/** The repairs of `file` that still stand, as marks: only while the file's text is the repaired text. */
export function fixesStanding(shown: FixShown | null, scope: string, file: string, code: string): readonly Fix[] {
  if (shown === null || shown.scope !== scope || shown.texts[file] !== code) return [];
  return shown.fixes.filter((fix) => fix.file === file);
}

/** The note's sentences while the repair stands: one per repair, in order, for code ("line") or Fill blanks ("blank"). Empty once the text changed. */
export function fixSentences(shown: FixShown | null, scope: string, files: ReadonlyArray<{ readonly name: string; readonly content: string }>, where: "line" | "blank" = "line"): string[] {
  if (shown === null || shown.scope !== scope || shown.fixes.length === 0) return [];
  const standing = shown.fixes.filter((fix) => files.some((file) => file.name === fix.file && shown.texts[file.name] === file.content));
  return fixLines(standing, where);
}

/** The question while it stands: only while the asked file's text is still the text it was asked about. */
export function askStanding(shown: FixShown | null, scope: string, files: ReadonlyArray<{ readonly name: string; readonly content: string }>): { readonly ask: Ask; readonly text: string } | null {
  if (shown === null || shown.scope !== scope || shown.ask === null) return null;
  const ask = shown.ask;
  const file = files.find((candidate) => candidate.name === ask.file);
  if (file === undefined || file.content !== shown.askText) return null;
  return { ask, text: askLine(ask) };
}

/** The text with the asked word replaced by `word` (the typed text's positions, 1-based, `endCol` exclusive). */
export function withWord(code: string, ask: Pick<Ask, "line" | "col" | "endCol">, word: string): string {
  const lines = code.split("\n");
  const at = ask.line - 1;
  const text = lines[at];
  if (text === undefined) throw new RangeError(`the text has no line ${ask.line}`);
  lines[at] = `${text.slice(0, ask.col - 1)}${word}${text.slice(ask.endCol - 1)}`;
  return lines.join("\n");
}
