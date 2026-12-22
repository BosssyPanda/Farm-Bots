// The long lesson texts (content/islands/<island>/objectives/<id>/lesson.md, from the heading "## Lesson:" on) as plain blocks
// for the lesson card's "Full lesson" tab. Pure Node. An unknown construct throws with file and line: nothing is dropped silently.
//
// A block is one of
//   {k:"h", text, watch}          a "### " heading (watch: the "Watch out" one, drawn as a yellow slip)
//   {k:"p", t}                    a paragraph;  {k:"ul", items:[t]}, {k:"ol", items:[t]}  lists
//   {k:"code", text}              a java fence;  {k:"out", text}  a text fence
//   {k:"table", head:[t], rows:[[t]]}
// and t is an inline list: [text] | [{b:text}] | [{c:text}] (plain text, bold, code).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const LESSON_MARK = "## Lesson:";

function fail(file, line, what) {
  throw new Error(`${file}:${line}: lesson text: ${what}`);
}

/** Inline text: **bold** and `code`; a stray backtick or double star is an error. */
export function inlineOf(text, file, line) {
  const out = [];
  let rest = text;
  while (rest.length > 0) {
    const match = /\*\*([^*]+)\*\*|`([^`]+)`/.exec(rest);
    if (match === null) {
      out.push(rest);
      break;
    }
    if (match.index > 0) out.push(rest.slice(0, match.index));
    out.push(match[1] !== undefined ? { b: match[1] } : { c: match[2] });
    rest = rest.slice(match.index + match[0].length);
  }
  for (const part of out) if (typeof part === "string" && (part.includes("`") || part.includes("**"))) fail(file, line, `unpaired ${part.includes("`") ? "backtick" : "double star"}`);
  return out;
}

const cells = (row) => row.replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());

/** Parses one lesson.md. Returns null when it has no "## Lesson:" heading, else {code, title, blocks}; code is null when the heading has no "(<IB code>)" (the caller takes the objective's primary tag). */
export function parseLesson(source, file) {
  const all = source.split("\n");
  const start = all.findIndex((line) => line.startsWith(LESSON_MARK));
  if (start < 0) return null;
  const head = /^## Lesson: (.+?)(?: \(([A-Z]\d+(?:\.\d+)+)\))?\s*$/.exec(all[start]);
  if (head === null) fail(file, start + 1, 'the heading must read "## Lesson: <title> (<IB code>)"');
  const blocks = [];
  let i = start + 1;
  while (i < all.length) {
    const line = all[i];
    const at = i + 1;
    if (line.trim() === "") { i++; continue; }
    if (line.startsWith("### ")) { const text = line.slice(4).trim(); blocks.push({ k: "h", text, watch: text === "Watch out" }); i++; continue; }
    if (line.startsWith("#")) fail(file, at, "only ### headings are known");
    if (line.startsWith("```")) {
      const lang = line.slice(3).trim();
      if (lang !== "java" && lang !== "text") fail(file, at, `unknown code fence "${lang}"`);
      const body = [];
      i++;
      while (i < all.length && !all[i].startsWith("```")) { body.push(all[i]); i++; }
      if (i >= all.length) fail(file, at, "a code fence is never closed");
      i++;
      blocks.push({ k: lang === "java" ? "code" : "out", text: body.join("\n").replace(/\s+$/, "") });
      continue;
    }
    if (line.startsWith("|")) {
      const rows = [];
      while (i < all.length && all[i].startsWith("|")) { rows.push(all[i]); i++; }
      if (rows.length < 3 || !/^\|[\s:|-]+\|$/.test(rows[1])) fail(file, at, "a table needs a head row, a rule row and at least 1 row");
      const width = cells(rows[0]).length;
      const body = rows.slice(2).map((row, n) => {
        const row2 = cells(row);
        if (row2.length !== width) fail(file, at + 2 + n, `a table row has ${row2.length} cells, the head has ${width}`);
        return row2.map((cell) => inlineOf(cell, file, at + 2 + n));
      });
      blocks.push({ k: "table", head: cells(rows[0]).map((cell) => inlineOf(cell, file, at)), rows: body });
      continue;
    }
    const bullet = /^- /.test(line) ? "ul" : /^\d+\. /.test(line) ? "ol" : null;
    if (bullet !== null) {
      const items = [];
      const re = bullet === "ul" ? /^- (.*)$/ : /^\d+\. (.*)$/;
      while (i < all.length && re.test(all[i])) { items.push(inlineOf(re.exec(all[i])[1], file, i + 1)); i++; }
      if (i < all.length && /^\s+\S/.test(all[i])) fail(file, i + 1, "a list line that goes on, or a nested list, is not known");
      blocks.push({ k: bullet, items });
      continue;
    }
    if (/^\s/.test(line) || /^(>|!\[|<|---|___)/.test(line)) fail(file, at, `unknown construct: ${line.slice(0, 30)}`);
    const para = [line];
    i++;
    while (i < all.length && all[i].trim() !== "" && !/^(```|\||#|- |\d+\. )/.test(all[i])) { para.push(all[i]); i++; }
    blocks.push({ k: "p", t: inlineOf(para.join(" "), file, at) });
  }
  if (!blocks.some((block) => block.k === "h")) fail(file, start + 1, "the lesson has no ### heading");
  return { code: head[2] ?? null, title: head[1], blocks };
}

/** Every island's lessons: {island: {code: {title, blocks}}}, codes in file order; a code twice in an island is an error. */
export function lessonTexts(root, islandIds) {
  const result = {};
  for (const island of islandIds) {
    const dir = join(root, "content", "islands", island, "objectives");
    if (!existsSync(dir)) continue;
    const lessons = {};
    for (const id of readdirSync(dir).sort()) {
      const rel = `content/islands/${island}/objectives/${id}/lesson.md`;
      if (!existsSync(join(root, rel))) continue;
      const lesson = parseLesson(readFileSync(join(root, rel), "utf8"), rel);
      if (lesson === null) continue;
      if (lesson.code === null) {
        const spec = JSON.parse(readFileSync(join(root, `content/islands/${island}/objectives/${id}/spec.json`), "utf8"));
        lesson.code = spec?.ib?.primary ?? null;
        if (lesson.code === null) fail(rel, 1, "the heading has no IB code and spec.json has no ib.primary");
      }
      if (lessons[lesson.code] !== undefined) fail(rel, 1, `the IB code ${lesson.code} already has a lesson text in ${island}`);
      lessons[lesson.code] = { title: lesson.title, blocks: lesson.blocks };
    }
    if (Object.keys(lessons).length > 0) result[island] = lessons;
  }
  return result;
}
