/**
 * The objective's text from its briefing, since content has no short goal field yet: briefingGoal is the
 * first paragraph, objectiveSignText (below) the work ticket's short text. Markdown links and inline code
 * become their text. Brackets and asterisks stay as written, because in the briefings they are Java
 * (`farm.moisture()[0]`, `water * 2 + 1`), not markdown.
 */

const PARAGRAPH_BREAK = /\n\s*\n/;
const MARKDOWN_LINK = /\[([^\]]+)\]\([^)\s]+\)/g;
const INLINE_CODE = /`([^`]+)`/g;
const LESSON_LINE = /^Lesson:/;

export function briefingGoal(briefing: string): string {
  const paragraph = briefing
    .split(PARAGRAPH_BREAK)
    .map((block) => block.trim())
    .find((block) => block.length > 0 && !block.startsWith("#"));
  if (paragraph === undefined || LESSON_LINE.test(paragraph)) {
    throw new Error("the briefing has no paragraph after its heading");
  }
  return paragraph
    .split("\n")
    .map((line) => line.trim())
    .join(" ")
    .replace(MARKDOWN_LINK, "$1")
    .replace(INLINE_CODE, "$1");
}

/** The most characters the work ticket shows, the ellipsis included (coordinator ruling, 2026-12-13). */
export const SIGN_TEXT_MAX_CHARS = 48;
export const SIGN_ELLIPSIS = "…";

/** A sentence ends at ".", "!" or "?" before a space or the end, so "3.5" and "drone.plant()" go on. */
const SENTENCE_END = /[.!?](?=\s|$)/;
/** What a cut never leaves at the end, before the ellipsis. */
const TRAILING_BREAK = /[\s,;:]+$/;

export interface ObjectiveTextSource {
  readonly briefing: string;
  /** Content's short goal: backend's optional field, mapped in at the reconcile; null or absent for none. */
  readonly goal?: string | null;
}

/** The paragraph up to its first sentence end; the whole paragraph when it has none. */
export function firstSentence(paragraph: string): string {
  const end = SENTENCE_END.exec(paragraph);
  return end === null ? paragraph : paragraph.slice(0, end.index + 1);
}

/**
 * The work ticket's text: the content's goal when it has one, else the briefing's first sentence, cut at the
 * last word that fits so the text plus the ellipsis is at most SIGN_TEXT_MAX_CHARS (CSS would cut mid-word).
 * A blank or too-long goal is a content error and throws; the briefing fallback is tracked in the mock
 * register (fixtures/ui/objective-sign-fallback.md).
 */
export function objectiveSignText(source: ObjectiveTextSource): string {
  if (source.goal !== undefined && source.goal !== null) return checkedGoal(source.goal);
  return capAtWord(firstSentence(briefingGoal(source.briefing)));
}

function checkedGoal(goal: string): string {
  const text = goal.trim();
  if (text.length === 0) throw new RangeError("the objective's goal is blank");
  if (text.length > SIGN_TEXT_MAX_CHARS) {
    throw new RangeError(`the objective's goal has ${text.length} characters, over ${SIGN_TEXT_MAX_CHARS}: "${text}"`);
  }
  return text;
}

function capAtWord(text: string): string {
  if (text.length <= SIGN_TEXT_MAX_CHARS) return text;
  const cut = text.lastIndexOf(" ", SIGN_TEXT_MAX_CHARS - SIGN_ELLIPSIS.length);
  const kept = cut > 0 ? text.slice(0, cut).replace(TRAILING_BREAK, "") : "";
  if (kept.length === 0) throw new RangeError(`the objective's first sentence has no word break within ${SIGN_TEXT_MAX_CHARS} characters`);
  return `${kept}${SIGN_ELLIPSIS}`;
}
