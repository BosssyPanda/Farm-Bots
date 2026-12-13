/**
 * The objective's goal line for the kit's hint note: the first paragraph of its briefing, since the
 * content has no separate goal field yet. Markdown links and inline code become their text. Brackets
 * and asterisks stay as written, because in the briefings they are Java (`farm.moisture()[0]`,
 * `water * 2 + 1`), not markdown.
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
