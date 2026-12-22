// The long lesson texts (content/islands/<island>/objectives/<id>/lesson.md, from the heading "## Lesson:" on) as plain blocks
// for the lesson card's "Full lesson" tab. Pure Node. An unknown construct throws with file and line: nothing is dropped silently.
//
// A task is the briefing above the heading; its title is the "# " line.
// A block is one of
//   {k:"h", text, watch}          a "### " heading (watch: the "Watch out" one, drawn as a yellow slip)
//   {k:"p", t}                    a paragraph;  {k:"ul", items:[t]}, {k:"ol", items:[t]}  lists
//   {k:"code", lang, text}        a java or sql fence;  {k:"out", text}  a text fence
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

/** Parses the lines from..to (exclusive, 0-based) of a lesson.md into blocks. */
function parseBlocks(all, from, to, file) {
  const blocks = [];
  let i = from;
  while (i < to) {
    const line = all[i];
    const at = i + 1;
    if (line.trim() === "") { i++; continue; }
    // A pointer to the topic's long text ("Lesson: [Arrays](lesson:B2.2.2)"): the card's own "Full lesson" tab replaces it, so it is not a block.
    if (/^Lesson: \[[^\]]+\]\(lesson:[A-Z]\d+(?:\.\d+)+\)\s*$/.test(line)) { i++; continue; }
    if (line.startsWith("### ")) { const text = line.slice(4).trim(); blocks.push({ k: "h", text, watch: text === "Watch out" }); i++; continue; }
    if (line.startsWith("#")) fail(file, at, "only ### headings are known");
    if (line.startsWith("```")) {
      const lang = line.slice(3).trim();
      if (lang !== "java" && lang !== "sql" && lang !== "text") fail(file, at, `unknown code fence "${lang}"`);
      const body = [];
      i++;
      while (i < to && !all[i].startsWith("```")) { body.push(all[i]); i++; }
      if (i >= to) fail(file, at, "a code fence is never closed");
      i++;
      const text = body.join("\n").replace(/\s+$/, "");
      blocks.push(lang === "text" ? { k: "out", text } : { k: "code", lang, text });
      continue;
    }
    if (line.startsWith("|")) {
      const rows = [];
      while (i < to && all[i].startsWith("|")) { rows.push(all[i]); i++; }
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
      while (i < to && re.test(all[i])) {
        let text = re.exec(all[i])[1];
        const first = i + 1;
        i++;
        // A line indented by 2 spaces goes on inside the same item, on its own row.
        while (i < to && /^  \S/.test(all[i])) { text += `\n${all[i].trim()}`; i++; }
        if (i < to && /^\s+\S/.test(all[i])) fail(file, i + 1, "a deeper indent or a nested list is not known");
        items.push(inlineOf(text, file, first));
      }
      blocks.push({ k: bullet, items });
      continue;
    }
    if (/^\s/.test(line) || /^(>|!\[|<|---|___)/.test(line)) fail(file, at, `unknown construct: ${line.slice(0, 30)}`);
    const para = [line];
    i++;
    while (i < to && all[i].trim() !== "" && !/^(```|\||#|- |\d+\. )/.test(all[i])) { para.push(all[i]); i++; }
    blocks.push({ k: "p", t: inlineOf(para.join(" "), file, at) });
  }
  return blocks;
}

/**
 * Parses one lesson.md into {title, task, code, lesson}: the briefing above "## Lesson:" (task; from the "# Title" line on, which
 * is the title and not a block; null when there is none) and the long lesson from that heading on (lesson; null when the file has no
 * such heading). code is null when the heading has no "(<IB code>)" (the caller takes the objective's primary tag).
 */
export function parseLessonFile(source, file) {
  const all = source.split("\n");
  const mark = all.findIndex((line) => line.startsWith(LESSON_MARK));
  const end = mark < 0 ? all.length : mark;
  let task = null;
  const first = all.findIndex((line) => line.trim() !== "");
  if (first >= 0 && first < end && all[first].startsWith("# ")) {
    const blocks = parseBlocks(all, first + 1, end, file);
    if (blocks.length > 0) task = { title: all[first].slice(2).trim(), blocks };
  }
  let lesson = null;
  let code = null;
  if (mark >= 0) {
    const head = /^## Lesson: (.+?)(?: \(([A-Z]\d+(?:\.\d+)+)\))?\s*$/.exec(all[mark]);
    if (head === null) fail(file, mark + 1, 'the heading must read "## Lesson: <title> (<IB code>)"');
    const blocks = parseBlocks(all, mark + 1, all.length, file);
    if (!blocks.some((block) => block.k === "h")) fail(file, mark + 1, "the lesson has no ### heading");
    lesson = { title: head[1], blocks };
    code = head[2] ?? null;
  }
  return { task, code, lesson };
}

/**
 * Every island's texts: {island: {lessons: {code: {title, blocks}}, tasks: {objective id: {title, blocks}}}}. A code twice in an island is an
 * error. Java objectives live in objectives/<id>/lesson.md; database challenges in sql/<code>/challenge/lesson.md (the id is the
 * challenge.json's); a long database lesson, when one exists, in sql/<code>/lesson.md.
 */
export function lessonTexts(root, islandIds) {
  const result = {};
  for (const island of islandIds) {
    const lessons = {};
    const tasks = {};
    const add = (rel, id, specIb) => {
      if (!existsSync(join(root, rel))) return;
      const parsed = parseLessonFile(readFileSync(join(root, rel), "utf8"), rel);
      if (parsed.task !== null) tasks[id] = parsed.task;
      if (parsed.lesson === null) return;
      const code = parsed.code ?? specIb;
      if (code === null || code === undefined) fail(rel, 1, "the heading has no IB code and the spec has no ib.primary");
      if (lessons[code] !== undefined) fail(rel, 1, `the IB code ${code} already has a lesson text in ${island}`);
      lessons[code] = parsed.lesson;
    };
    const objectives = join(root, "content", "islands", island, "objectives");
    if (existsSync(objectives)) {
      for (const id of readdirSync(objectives).sort()) {
        const spec = join(objectives, id, "spec.json");
        add(`content/islands/${island}/objectives/${id}/lesson.md`, id, existsSync(spec) ? (JSON.parse(readFileSync(spec, "utf8"))?.ib?.primary ?? null) : null);
      }
    }
    const sql = join(root, "content", "islands", island, "sql");
    if (existsSync(sql)) {
      for (const code of readdirSync(sql).sort()) {
        const challenge = join(sql, code, "challenge", "challenge.json");
        if (existsSync(challenge)) add(`content/islands/${island}/sql/${code}/challenge/lesson.md`, JSON.parse(readFileSync(challenge, "utf8")).id, code);
        const long = `content/islands/${island}/sql/${code}/lesson.md`;
        if (existsSync(join(root, long))) {
          const parsed = parseLessonFile(readFileSync(join(root, long), "utf8"), long);
          if (parsed.lesson !== null) lessons[parsed.code ?? code] = parsed.lesson;
        }
      }
    }
    if (Object.keys(lessons).length + Object.keys(tasks).length > 0) result[island] = { lessons, tasks };
  }
  return result;
}
