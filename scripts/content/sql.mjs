// SQL content (AGENTS.md §5.7, §5.8; docs/content/sql.md): the format, content:lint rules, content:verify checks
// and content:gen output for SQL concepts and challenges. They live in content/islands/<island>/sql/ and never
// touch the Java catalog, registry, ContentIndex or StepIndex, so the Java outputs stay byte-identical.
//
//   content/islands/<island>/sql/database.json          tables, seeded row generators, visible seed, variant pool
//   content/islands/<island>/sql/<code>/concept.json    the concept's walk
//   content/islands/<island>/sql/<code>/steps/<kind>/   step.json plus its .sql files
//   content/islands/<island>/sql/<code>/challenge/      challenge.json, starter.sql, reference.sql, lesson.md
//   content/islands/<island>/sql-keys.lock.json         answer keys made by running the references (commit it)
//   lib/content/sql/<island>.generated.json             what the browser loads (gitignored)
//
// Usage: node scripts/content/sql.mjs lint|verify|gen|keys [--root <dir>]

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { drawVariantSeeds, generateDatabase, guardStatement, handleRequest, openDatabase, parseTable, runText, skeleton, snapshotState, splitStatements } from "../../lib/runtimes/sql/core.mjs";
import { CONCEPT_WALKS, PRACTICE_KEYS, HINTS_BY_KIND, MAX_GOAL_WORDS, MAX_HINT_WORDS, MAX_TITLE_CHARS, kindOfKey } from "./steps.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const SQL_FOLDER = "sql";
export const KEYS_FILE = "sql-keys.lock.json";
export const GENERATED_DIR = "lib/content/sql";
export const HINT_BLANK = "________";
const OPEN_EDIT = "/*<edit>*/";
const CLOSE_EDIT = "/*</edit>*/";
const GRADED_KINDS = ["tweak", "fix", "write"];
const CODE = /^[AB][1-4]\.\d\.\d+$/;
const CHALLENGE_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const VERIFY_SEEDS = 50;
/** The stage shows at most 8 rows per table (Archive Tower brief, sections 2 and 10). */
export const MAX_STAGE_ROWS = 8;
const MEASURES = ["row-count", "cell", "rows-changed"];
const DIAGRAM_KEYS = ["primary", "foreign", "both"];

const words = (text) => text.trim().split(/\s+/).filter(Boolean).length;
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const sha = (text) => createHash("sha256").update(text).digest("hex").slice(0, 16);
const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);

function readText(file, rel, errors) {
  try { return readFileSync(file, "utf8"); } catch { errors.push(`${rel}: missing`); return null; }
}
function readJson(file, rel, errors) {
  const text = readText(file, rel, errors);
  if (text === null) return null;
  try { return JSON.parse(text); } catch (e) { errors.push(`${rel}: not JSON (${e.message})`); return null; }
}

/** The islands that have a sql/ folder. */
export function sqlIslands(root = ROOT) {
  const dir = join(root, "content", "islands");
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((name) => existsSync(join(dir, name, SQL_FOLDER, "database.json"))).sort();
}

/** The edit region of a marked scaffold: the plain text the player sees and where the edit sits in it. */
export function parseEdit(marked) {
  const open = marked.indexOf(OPEN_EDIT);
  const close = marked.indexOf(CLOSE_EDIT);
  if (open === -1 || close === -1 || close < open || marked.indexOf(OPEN_EDIT, open + 1) !== -1) return null;
  const before = marked.slice(0, open);
  const token = marked.slice(open + OPEN_EDIT.length, close);
  const after = marked.slice(close + CLOSE_EDIT.length);
  return { text: before + token + after, start: before.length, end: before.length + token.length, token };
}

/**
 * The order players meet the database topics (founder 2026-12-22, "Reading first"): the only place this order is written.
 * Every generated file and the lesson list follow it. A topic not named here comes after these, by code.
 */
export const LESSON_ORDER = Object.freeze(["A3.1.1", "A3.3.2", "A3.3.3", "A3.3.1", "A3.2.3", "A3.2.4", "A3.2.2", "A3.2.1", "A3.2.5", "A3.2.6", "A3.2.7", "A3.3.4", "A3.3.5", "A3.3.6"]);

function orderRank(code) {
  const at = LESSON_ORDER.indexOf(code);
  return at === -1 ? LESSON_ORDER.length : at;
}

/** Loads one island's SQL content. Never throws for bad content: every problem is in `errors`, prefixed with its file. */
export function loadSql(root, island) {
  const errors = [];
  const base = join(root, "content", "islands", island, SQL_FOLDER);
  const rel = (...p) => ["content/islands", island, SQL_FOLDER, ...p].join("/");
  const database = readJson(join(base, "database.json"), rel("database.json"), errors);
  const concepts = [];
  for (const name of readdirSync(base).sort()) {
    const dir = join(base, name);
    if (!statSync(dir).isDirectory()) continue;
    const concept = readJson(join(dir, "concept.json"), rel(name, "concept.json"), errors);
    if (concept === null) continue;
    const own = existsSync(join(dir, "database.json")) ? readJson(join(dir, "database.json"), rel(name, "database.json"), errors) : null;
    const loaded = { code: concept.code, walk: concept.steps, practice: concept.practice ?? [], dir: name, steps: [], challenge: null, database: own };
    if (concept.code !== name) errors.push(`${rel(name, "concept.json")}: code ${concept.code} does not match the folder ${name}`);
    // The practice questions load like the walk's steps and carry `practice: true`: they are never part of the lesson (gen leaves them out of it).
    const listed = [...(Array.isArray(concept.steps) ? concept.steps : []).map((kind) => [kind, false]), ...(Array.isArray(concept.practice) ? concept.practice : []).map((kind) => [kind, true])];
    for (const [kind, practice] of listed) {
      const stepDir = join(dir, "steps", kind);
      const where = rel(name, "steps", kind);
      const step = readJson(join(stepDir, "step.json"), `${where}/step.json`, errors);
      if (step === null) continue;
      const files = {};
      for (const file of ["query.sql", "scaffold.sql", "reference.sql"]) {
        if (existsSync(join(stepDir, file))) files[file] = readFileSync(join(stepDir, file), "utf8");
      }
      loaded.steps.push({ ...step, key: kind, where, files, ...(practice ? { practice: true } : {}) });
    }
    const cDir = join(dir, "challenge");
    if (existsSync(cDir)) {
      const where = rel(name, "challenge");
      const challenge = readJson(join(cDir, "challenge.json"), `${where}/challenge.json`, errors);
      const starter = readText(join(cDir, "starter.sql"), `${where}/starter.sql`, errors);
      const reference = readText(join(cDir, "reference.sql"), `${where}/reference.sql`, errors);
      const lesson = readText(join(cDir, "lesson.md"), `${where}/lesson.md`, errors);
      if (challenge !== null) loaded.challenge = { ...challenge, where, starter, reference, lesson };
    }
    concepts.push(loaded);
  }
  concepts.sort((a, b) => orderRank(a.code) - orderRank(b.code) || (a.code < b.code ? -1 : 1));
  return { island, database, concepts, errors };
}

function countBlanks(text) { return (text.match(/(?<![A-Za-z0-9])_{8}(?![A-Za-z0-9_])/g) ?? []).length; }

function queryProblems(label, sql, mode = "read", allowEmpty = false) {
  const out = [];
  const statements = splitStatements(sql);
  if (mode === "read" && statements.length !== 1) out.push(`${label}: holds ${statements.length} statements; it needs exactly 1`);
  if (mode === "write" && statements.length === 0 && !allowEmpty) out.push(`${label}: holds no statement`);
  for (const s of statements) {
    const blocked = guardStatement(s, mode);
    if (blocked) out.push(`${label}: ${blocked.message}`);
  }
  return out;
}

/** A "follow" column looks its value up by an earlier column of the same row: that column must exist before it, and the map must cover every value it can hold. */
function followProblems(table, column, maxRows, where) {
  const label = `${where}: table ${table.name}: ${column.name}`;
  const from = table.columns.findIndex((c) => c.name === column.column);
  if (from < 0 || from >= table.columns.indexOf(column)) return [`${label} follows ${column.column}, which must be an earlier column of the same table`];
  if (typeof column.map !== "object" || column.map === null || Array.isArray(column.map) || Object.keys(column.map).length === 0) return [`${label} needs a map of values`];
  const source = table.columns[from];
  let values = null;
  if (source.kind === "seq" && Number.isInteger(maxRows)) values = Array.from({ length: maxRows }, (_, i) => i + 1);
  else if (source.kind === "int" && Number.isInteger(source.min) && Number.isInteger(source.max) && source.max - source.min < 1000) values = Array.from({ length: source.max - source.min + 1 }, (_, i) => source.min + i);
  else if ((source.kind === "pick" || source.kind === "unique") && Array.isArray(source.pool)) values = source.pool;
  if (values === null) return [];
  const missing = values.filter((v) => column.map[String(v)] === undefined);
  const bad = Object.values(column.map).some((v) => typeof v !== "string" && typeof v !== "number");
  return [...(missing.length > 0 ? [`${label} has no map entry for ${missing.map(String).join(", ")}`] : []), ...(bad ? [`${label}: every map value is a text or a number`] : [])];
}

/** The database spec's own rules. */
function databaseProblems(database, where) {
  const out = [];
  if (!isObject(database)) return [`${where}: not an object`];
  if (!Number.isInteger(database.visibleSeed)) out.push(`${where}: visibleSeed must be an integer`);
  const pool = database.variantPool;
  if (!Array.isArray(pool) || pool.length < 8 || new Set(pool).size !== pool.length || !pool.every(Number.isInteger)) out.push(`${where}: variantPool must hold at least 8 different integers`);
  else if (pool.includes(database.visibleSeed)) out.push(`${where}: visibleSeed is also in variantPool`);
  if (!Array.isArray(database.tables) || database.tables.length === 0) return [...out, `${where}: tables must list at least 1 table`];
  const seen = [];
  for (const table of database.tables) {
    for (const s of splitStatements(table.ddl ?? "")) {
      const blocked = guardStatement(s, "write");
      if (blocked) out.push(`${where}: table ${table.name}: ${blocked.message}`);
    }
    if (!/^CREATE\s+TABLE\b/i.test(table.ddl ?? "")) out.push(`${where}: table ${table.name}: ddl must be a CREATE TABLE`);
    if (!Array.isArray(table.columns) || table.columns.length === 0) out.push(`${where}: table ${table.name}: no columns`);
    const [min, max] = Array.isArray(table.count) ? table.count : [table.count, table.count];
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max < min) out.push(`${where}: table ${table.name}: count must be a number or [min, max] with 1 <= min <= max`);
    else if (max > MAX_STAGE_ROWS) out.push(`${where}: table ${table.name}: count goes up to ${max} rows, and the stage shows at most ${MAX_STAGE_ROWS}`);
    for (const column of table.columns ?? []) {
      if (column.kind === "unique" && Array.isArray(column.pool) && Number.isInteger(max) && column.pool.length < max) out.push(`${where}: table ${table.name}: the pool of ${column.name} holds ${column.pool.length} values, and up to ${max} rows need different ones`);
      if (column.kind === "ref" && !seen.includes(column.table)) out.push(`${where}: table ${table.name}: ${column.name} refers to ${column.table}, which must come earlier in tables`);
      if (column.kind === "follow") out.push(...followProblems(table, column, max, where));
    }
    seen.push(table.name);
  }
  return out;
}

/** The tables of a database spec as data, by lower-case name: parseTable of each ddl, with foreign keys that name no column pointing at the primary key. */
function tableModel(database) {
  const model = new Map();
  for (const table of database?.tables ?? []) {
    const parsed = parseTable(table.ddl ?? "");
    if (parsed !== null) model.set(parsed.name.toLowerCase(), parsed);
  }
  for (const parsed of model.values()) {
    for (const key of parsed.foreign) if (key.to === null) key.to = model.get(key.table.toLowerCase())?.primary[0] ?? null;
  }
  return model;
}

/** A diagram checked against the real tables: nothing it says may be false. */
function diagramProblems(diagram, model, label) {
  if (!isObject(diagram) || !Array.isArray(diagram.tables) || diagram.tables.length === 0) return [`${label}: diagram needs { "tables": [...], "lines": [...] }`];
  const out = [];
  const shown = new Map();
  for (const entry of diagram.tables) {
    const real = model.get(String(entry?.name).toLowerCase());
    if (real === undefined) { out.push(`${label}: diagram table ${entry?.name} is not a table of the database`); continue; }
    if (shown.has(real.name)) { out.push(`${label}: diagram lists the table ${real.name} twice`); continue; }
    if (!Array.isArray(entry.columns) || entry.columns.length === 0) { out.push(`${label}: diagram table ${real.name} lists no columns`); continue; }
    const columns = new Set();
    for (const column of entry.columns) {
      const realColumn = real.columns.find((c) => c.name.toLowerCase() === String(column?.name).toLowerCase());
      if (realColumn === undefined) { out.push(`${label}: diagram column ${real.name}.${column?.name} is not a column of the table`); continue; }
      if (columns.has(realColumn.name)) { out.push(`${label}: diagram lists the column ${real.name}.${realColumn.name} twice`); continue; }
      columns.add(realColumn.name);
      const primary = real.primary.includes(realColumn.name);
      const foreign = real.foreign.some((k) => k.from === realColumn.name);
      const role = primary && foreign ? "both" : primary ? "primary" : foreign ? "foreign" : undefined;
      if (column.key !== undefined && !DIAGRAM_KEYS.includes(column.key)) out.push(`${label}: diagram key of ${real.name}.${realColumn.name} must be primary, foreign or both`);
      else if (column.key !== role) out.push(`${label}: diagram says ${real.name}.${realColumn.name} has key ${column.key ?? "none"}, and in the database it is ${role ?? "no key"}`);
    }
    shown.set(real.name, columns);
  }
  const lines = Array.isArray(diagram.lines) ? diagram.lines : [];
  if (!Array.isArray(diagram.lines)) out.push(`${label}: diagram needs a "lines" list (empty when no table points at another)`);
  const listed = new Set();
  const place = (text) => {
    const [table, column] = String(text).split(".");
    const real = model.get(String(table).toLowerCase());
    const name = real?.columns.find((c) => c.name.toLowerCase() === String(column).toLowerCase())?.name;
    return real !== undefined && name !== undefined && shown.get(real.name)?.has(name) ? `${real.name}.${name}` : null;
  };
  for (const line of lines) {
    const from = place(line?.from);
    const to = place(line?.to);
    if (from === null || to === null) { out.push(`${label}: diagram line ${line?.from} to ${line?.to} names a column the diagram does not show`); continue; }
    const [fromTable, fromColumn] = from.split(".");
    const real = model.get(fromTable.toLowerCase());
    if (!real.foreign.some((k) => k.from === fromColumn && `${k.table}.${k.to}`.toLowerCase() === to.toLowerCase())) out.push(`${label}: diagram line ${from} to ${to} is not a foreign key of the database`);
    if (listed.has(`${from}>${to}`)) out.push(`${label}: diagram line ${from} to ${to} appears twice`);
    listed.add(`${from}>${to}`);
  }
  for (const [tableName, columns] of shown) {
    const real = model.get(tableName.toLowerCase());
    for (const key of real.foreign) {
      const target = model.get(key.table.toLowerCase());
      if (columns.has(key.from) && target !== undefined && shown.get(target.name)?.has(key.to) && !listed.has(`${tableName}.${key.from}>${target.name}.${key.to}`)) {
        out.push(`${label}: diagram is missing the line ${tableName}.${key.from} to ${target.name}.${key.to}`);
      }
    }
  }
  return out;
}

/** content:lint rules for one island's SQL content, with no database run. */
export function sqlLintProblems(root, island) {
  const content = loadSql(root, island);
  const out = [...content.errors];
  if (content.database !== null) out.push(...databaseProblems(content.database, "database.json"));
  const keys = readKeys(root, island);
  for (const concept of content.concepts) {
    if (!CODE.test(concept.code ?? "")) out.push(`${concept.dir}: concept code ${concept.code} is not an IB code`);
    if (concept.database !== null) out.push(...databaseProblems(concept.database, `${concept.dir}/database.json`));
    const model = tableModel(concept.database ?? content.database);
    if (concept.practice.length > 0 && JSON.stringify(concept.practice) !== JSON.stringify(PRACTICE_KEYS)) out.push(`${concept.code}: practice must be ${JSON.stringify(PRACTICE_KEYS)} (a new Predict, then a new Fill; they are not part of the lesson)`);
    if (!CONCEPT_WALKS.some((walk) => JSON.stringify(walk) === JSON.stringify(concept.walk))) out.push(`${concept.code}: steps is not one of the walks (the 3 walks, each with or without watch-2 right before fill)`);
    const seen = new Set();
    for (const step of concept.steps) {
      const id = `${concept.code}/${step.key}`;
      const say = (m) => out.push(`${id}: ${m}`);
      seen.add(step.key);
      if (step.id !== id || step.kind !== kindOfKey(step.key) || step.concept !== concept.code) say("id, kind and concept must agree with the folders");
      if (typeof step.title !== "string" || step.title.length === 0 || step.title.length > MAX_TITLE_CHARS) say(`title must be 1 to ${MAX_TITLE_CHARS} characters`);
      else if (!/^[A-Z0-9]/.test(step.title) || step.title.split(" ").some((w) => w.length > 3 && !/^[A-Z0-9]/.test(w))) say("title must be in Title Case");
      if (typeof step.goal !== "string" || words(step.goal) === 0 || words(step.goal) > MAX_GOAL_WORDS) say(`goal must be 1 to ${MAX_GOAL_WORDS} words`);
      else if (/\bI\b/.test(step.goal)) say("goal says \"I\"");
      if (step.mode !== undefined && !["read", "write"].includes(step.mode)) say('mode must be "read" or "write"');
      const mode = modeOf(step);
      if (step.diagram !== undefined) out.push(...diagramProblems(step.diagram, model, id));
      const hints = step.hints ?? [];
      if (GRADED_KINDS.includes(step.kind)) {
        if (hints.length !== HINTS_BY_KIND[step.kind]) say(`needs exactly ${HINTS_BY_KIND[step.kind]} hint${HINTS_BY_KIND[step.kind] === 1 ? "" : "s"}, has ${hints.length}`);
        hints.forEach((h, i) => {
          if (words(h) > MAX_HINT_WORDS) say(`hint ${i + 1} is over ${MAX_HINT_WORDS} words`);
          if ((h.match(/_{2,}/g) ?? []).some((run) => run !== HINT_BLANK)) say(`hint ${i + 1} has a blank that is not exactly 8 underscores`);
        });
        if (!Array.isArray(step.orderBy)) say("orderBy must be a list (empty when the order is free)");
      } else if (hints.length > 0) say("a browser-checked step has no hints");
      const f = step.files;
      for (const [file, text] of Object.entries(f)) {
        if (file === "query.sql" && step.kind === "fill") continue;
        if (step.kind === "write" && file === "scaffold.sql") continue;
        const marked = file === "scaffold.sql" || file === "reference.sql" ? text.replace(OPEN_EDIT, "").replace(CLOSE_EDIT, "") : text;
        out.push(...queryProblems(`${id} ${file}`, marked, mode));
      }
      if (step.kind === "watch") {
        if (!f["query.sql"]) say("needs query.sql");
        else if (!Array.isArray(step.beats) || step.beats.length < 2) say("needs at least 2 beats");
        else for (const beat of step.beats) { if (!f["query.sql"].includes(beat.mark)) say(`beat mark "${beat.mark}" is not in the query`); if (words(beat.say ?? "") > MAX_HINT_WORDS) say("a beat is over 40 words"); }
      }
      if (step.kind === "predict") {
        const choices = step.question?.choices ?? [];
        const measure = step.question?.measure;
        if (!f["query.sql"]) say("needs query.sql");
        if (choices.length < 3 || choices.length > 4) say("needs 3 or 4 choices");
        if (!MEASURES.includes(measure?.kind)) say("measure.kind must be row-count, cell or rows-changed");
        else if (measure.kind === "cell") {
          if (!Number.isInteger(measure.row) || measure.row < 0 || !Number.isInteger(measure.col) || measure.col < 0) say("a cell measure needs row and col, whole numbers from 0");
          if (choices.some((c) => typeof c.value !== "number" && typeof c.value !== "string")) say("every choice value of a cell question is a number or a text");
        } else {
          if (choices.some((c) => !Number.isInteger(c.value))) say("every choice value is a whole number");
          if (measure.kind === "rows-changed") {
            const statements = splitStatements(f["query.sql"] ?? "");
            if (mode !== "write") say('a rows-changed question needs "mode": "write"');
            if (statements.length !== 1 || !/^(INSERT|UPDATE|DELETE)\b/i.test(skeleton(statements[0]).trim())) say("a rows-changed question needs a query.sql of exactly 1 INSERT, UPDATE or DELETE");
          }
        }
        if (new Set(choices.map((c) => c.value)).size !== choices.length) say("two choices share a value");
        for (const c of choices) if (c.slip === undefined && choices.filter((x) => x.slip === undefined).length > 1) { say("more than 1 choice has no slip, so more than 1 looks like the answer"); break; }
        const lens = choices.map((c) => c.text.length);
        if (lens.length > 0 && Math.max(...lens) > Math.min(...lens) * 2 + 8) say("choices differ too much in length");
      }
      if (step.kind === "fill") {
        const blanks = step.blanks ?? [];
        if (!f["query.sql"]) say("needs query.sql");
        else if (countBlanks(f["query.sql"]) !== blanks.length) say(`query.sql has ${countBlanks(f["query.sql"])} blanks and step.json lists ${blanks.length}`);
        for (const b of blanks) if (!Array.isArray(b.accepted) || b.accepted.length === 0 || typeof b.otherwise !== "string") say("every blank needs accepted words and an otherwise line");
      }
      if (step.kind === "tweak") {
        const marked = parseEdit(f["scaffold.sql"] ?? "");
        const ref = parseEdit(f["reference.sql"] ?? "");
        if (marked === null || ref === null) say("scaffold.sql and reference.sql each need exactly 1 edit marker pair");
        else {
          if (marked.text.slice(0, marked.start) !== ref.text.slice(0, ref.start) || marked.text.slice(marked.end) !== ref.text.slice(ref.end)) say("the reference differs from the scaffold outside the marked edit");
          if (marked.token === ref.token) say("the reference does not change the marked token");
          if (/\s/.test(marked.token.replace(/'[^']*'/g, "")) || ref.token.includes("\n")) say("a tweak edit is 1 token, with no newline");
        }
      }
      if (step.kind === "fix") {
        const a = (f["scaffold.sql"] ?? "").trimEnd().split("\n");
        const b = (f["reference.sql"] ?? "").trimEnd().split("\n");
        const changed = a.length === b.length ? a.map((line, i) => (line === b[i] ? 0 : i + 1)).filter(Boolean) : null;
        if (changed === null) say("a fix changes lines in place, so the scaffold and reference need the same line count");
        else if (changed.length < 1 || changed.length > 3) say("the reference must change 1 to 3 lines");
        else if (JSON.stringify(changed) !== JSON.stringify(step.bugLines)) say(`bugLines is ${JSON.stringify(step.bugLines)} but the real changed lines are ${JSON.stringify(changed)}`);
        if (typeof step.symptom !== "string" || words(step.symptom) > MAX_GOAL_WORDS) say("needs a symptom of at most 40 words");
      }
      if (step.kind === "write") {
        const placeholder = (f["scaffold.sql"] ?? "").split("\n").filter((l) => l.trim() !== "");
        if (placeholder.length === 0 || !placeholder.every((l) => l.trim().startsWith("--"))) say("a write scaffold is comment lines only");
      }
      if (GRADED_KINDS.includes(step.kind) && !f["reference.sql"]) say("needs reference.sql");
    }
    const kinds = concept.steps.map((s) => s.key);
    for (const k of concept.walk ?? []) if (!kinds.includes(k)) out.push(`${concept.code}: the walk lists ${k}, which has no folder`);
    const c = concept.challenge;
    if (c !== null) {
      const say = (m) => out.push(`${concept.code}/challenge: ${m}`);
      if (!CHALLENGE_ID.test(c.id ?? "")) say("id must be kebab-case");
      if (c.ib?.primary !== concept.code) say("ib.primary must be the concept's code");
      if ((c.hints ?? []).length !== 3) say("needs exactly 3 hints");
      if (typeof c.goal !== "string" || c.goal.length > 80 || !/^[A-Z].*\.$/.test(c.goal)) say("goal is 1 sentence of at most 80 characters");
      if (!c.title || c.title.length > MAX_TITLE_CHARS) say(`title must be 1 to ${MAX_TITLE_CHARS} characters`);
      (c.hints ?? []).forEach((h, i) => { if (words(h) > MAX_HINT_WORDS) say(`hint ${i + 1} is over 40 words`); if ((h.match(/_{2,}/g) ?? []).some((r) => r !== HINT_BLANK)) say(`hint ${i + 1} has a blank that is not exactly 8 underscores`); });
      if (c.mode !== undefined && !["read", "write"].includes(c.mode)) say('mode must be "read" or "write"');
      // needs: SQL words the player's query must hold for a pass (upper case here, and each one in the reference); "FROM name" is a word and a name that stand together.
      if (c.needs !== undefined) {
        if (!Array.isArray(c.needs) || c.needs.length === 0) say("needs is a list of SQL words");
        else for (const w of c.needs) { if (typeof w !== "string" || !/^[A-Z]+(?: [a-z_]+)?$/.test(w)) say(`needs: "${w}" must be an upper-case SQL word, or one followed by a name`); else if (!new RegExp(`\\b${w.replace(/ +/g, "\\s+")}\\b`).test(c.reference ?? "")) say(`needs: "${w}" is not in reference.sql`); }
      }
      if (c.diagram !== undefined) out.push(...diagramProblems(c.diagram, model, `${concept.code}/challenge`));
      const cMode = modeOf(c);
      if (c.reference) out.push(...queryProblems(`${concept.code}/challenge reference.sql`, c.reference, cMode));
      if (c.starter) {
        out.push(...queryProblems(`${concept.code}/challenge starter.sql`, c.starter, cMode, true));
        if (cMode === "write" && splitStatements(c.starter).length === 0 && c.starter.split("\n").some((l) => l.trim() !== "" && !l.trim().startsWith("--"))) say("a write starter with no statement is comment lines only");
      }
    }
    // keys: every browser step and the challenge need a key once content:verify has run
    if (keys !== null) {
      for (const step of concept.steps) {
        if (!GRADED_KINDS.includes(step.kind) && step.kind !== "fill" && keys.steps?.[step.id] === undefined) out.push(`${step.id}: no answer key in ${KEYS_FILE}: run content:verify`);
      }
    } else if (concept.steps.length > 0) out.push(`${KEYS_FILE}: missing: run content:verify`);
  }
  return out;
}

export function readKeys(root, island) {
  const file = join(root, "content", "islands", island, KEYS_FILE);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
}

// ---------------------------------------------------------------------------------------------------
// running (needs sql.js)
// ---------------------------------------------------------------------------------------------------

let sqlJs = null;
/** sql.js, started once, for content scripts and tests in node. */
export async function loadSqlJs(root = ROOT) {
  if (sqlJs === null) {
    const require = createRequire(join(root, "package.json"));
    const init = require("sql.js");
    sqlJs = await init();
  }
  return sqlJs;
}

/** The statements of one seeded copy of the island's database. */
export function databaseStatements(database, seed) { return generateDatabase(database, seed); }

/** A grade request for a query, the way the page builds it from generated content. `mode` is the step's or challenge's. */
export function gradeRequest(database, runSeed, reference, orderBy, query, mode = "read") {
  return {
    kind: "grade",
    mode,
    setup: generateDatabase(database, database.visibleSeed),
    variants: drawVariantSeeds(database.variantPool, runSeed).map((seed) => generateDatabase(database, seed)),
    reference,
    orderBy,
    query,
  };
}

/** Runs text on 1 seeded database. In write mode the result also carries `initial` and `final`: the state before and after. */
function runOnce(SQL, database, seed, text, mode = "read") {
  const db = openDatabase(SQL, generateDatabase(database, seed));
  try {
    const initial = mode === "write" ? snapshotState(db) : null;
    const result = runText(db, text, mode);
    if (!result.error && mode === "write") { result.initial = initial; result.final = snapshotState(db); }
    return result;
  } finally { db.close(); }
}

const resultHash = (result) => sha(JSON.stringify(result.rows));
const lowerName = (name) => String(name).toLowerCase();
/** A fingerprint of a whole database state; row order never matters. */
export function stateHash(state) {
  const sorted = (rows) => rows.map((row) => JSON.stringify(row)).sort();
  const tables = state.tables.map((t) => ({ n: lowerName(t.name), c: t.columns, f: t.foreignKeys, r: sorted(t.rows) })).sort((a, b) => (a.n < b.n ? -1 : 1));
  const views = state.views.map((v) => ({ n: lowerName(v.name), c: v.columns, r: sorted(v.rows) })).sort((a, b) => (a.n < b.n ? -1 : 1));
  return sha(JSON.stringify({ tables, views }));
}
const sizesOf = (state) => Object.fromEntries(state.tables.map((t) => [t.name, t.rows.length]).sort((a, b) => (a[0] < b[0] ? -1 : 1)));

function fillWith(query, picks) {
  let n = 0;
  return query.replace(/(?<![A-Za-z0-9])_{8}(?![A-Za-z0-9_])/g, () => picks[n++]);
}

const literal = (v) => (v === null ? "NULL" : typeof v === "number" ? String(v) : `'${String(v).replaceAll("'", "''")}'`);

/** A query that returns the visible result as typed-in values: right on the visible database, wrong elsewhere. */
export function hardCodedCheat(result) {
  const rows = result.rows.map((row) => `SELECT ${row.map(literal).join(", ")}`);
  return rows.join(" UNION ALL ");
}

/**
 * What a player could type by hand to get the visible database from its start to its end state: DELETE, UPDATE and
 * INSERT for exactly the rows that differ, by primary key, plus the CREATE and DROP statements for tables and views.
 * Returns { script, usesUpdateOrDelete }, or null when a table's columns change (no plain copy exists).
 */
export function handTypedScript(initial, final) {
  const find = (list, name) => list.find((x) => lowerName(x.name) === lowerName(name));
  const shape = (t) => JSON.stringify([t.columns.map((c) => [lowerName(c.name), c.type, c.notNull, c.primary]), t.foreignKeys.map((k) => [lowerName(k.from), lowerName(k.table), lowerName(k.to ?? "")])]);
  const deletes = [];
  const drops = [];
  const creates = [];
  const updates = [];
  const inserts = [];
  const viewDrops = [];
  const viewCreates = [];
  let usesUpdateOrDelete = false;
  const where = (columns, row, keyIndexes) => keyIndexes.map((i) => `${columns[i].name} IS ${literal(row[i])}`).join(" AND ");
  for (const view of initial.views) {
    const now = find(final.views, view.name);
    if (now === undefined || now.sql !== view.sql) viewDrops.push(`DROP VIEW ${view.name}`);
  }
  for (const view of final.views) {
    const before = find(initial.views, view.name);
    if (before === undefined || before.sql !== view.sql) viewCreates.push(view.sql);
  }
  for (const table of [...initial.tables].reverse()) {
    const now = find(final.tables, table.name);
    if (now === undefined) { drops.push(`DROP TABLE ${table.name}`); continue; }
    if (shape(now) !== shape(table)) return null;
    const columns = table.columns;
    const keyIndexes = columns.map((c, i) => (c.primary ? i : -1)).filter((i) => i !== -1);
    const all = columns.map((_, i) => i);
    const byKey = (rows) => new Map(rows.map((row) => [JSON.stringify((keyIndexes.length > 0 ? keyIndexes : all).map((i) => row[i])), row]));
    const before = byKey(table.rows);
    const after = byKey(now.rows);
    for (const [key, row] of before) {
      if (!after.has(key)) { deletes.push(`DELETE FROM ${table.name} WHERE ${where(columns, row, keyIndexes.length > 0 ? keyIndexes : all)}`); usesUpdateOrDelete = true; }
    }
    for (const [key, row] of after) {
      const old = before.get(key);
      if (old === undefined) inserts.push(`INSERT INTO ${table.name} VALUES (${row.map(literal).join(", ")})`);
      else if (JSON.stringify(old) !== JSON.stringify(row)) {
        const set = columns.map((c, i) => (old[i] === row[i] ? null : `${c.name} = ${literal(row[i])}`)).filter(Boolean).join(", ");
        updates.push(`UPDATE ${table.name} SET ${set} WHERE ${where(columns, row, keyIndexes.length > 0 ? keyIndexes : all)}`);
        usesUpdateOrDelete = true;
      }
    }
  }
  for (const table of final.tables) {
    if (find(initial.tables, table.name) !== undefined) continue;
    creates.push(table.sql);
    for (const row of table.rows) inserts.push(`INSERT INTO ${table.name} VALUES (${row.map(literal).join(", ")})`);
  }
  const script = [...viewDrops, ...deletes, ...drops, ...creates, ...updates, ...inserts, ...viewCreates].join(";\n");
  return script === "" ? null : { script, usesUpdateOrDelete };
}

const modeOf = (item) => (item.mode === "write" ? "write" : "read");

/** The key content:verify writes for a graded item's visible run. */
function keyOfRun(visible, mode) {
  if (mode === "write") {
    return { tables: sizesOf(visible.final), hash: stateHash(visible.final), ...(visible.endsWithSelect ? { rows: visible.rows.length } : {}) };
  }
  return { rows: visible.rows.length, hash: resultHash(visible) };
}

/**
 * content:verify for one island. Returns { problems, keys, notes }. The reference of each graded step and the
 * challenge runs without error on the visible database, the whole variant pool and 50 more seeds, and is not empty
 * on the visible database and the pool (a write reference must change something there, and no table may end with
 * more than 8 rows, which is what the stage shows); the scaffold or starter fails; a hard-coded copy of the visible
 * answer (for a write task: the visible changes typed in by hand) fails on a variant; two builds of a seed are
 * identical; a predict has exactly 1 choice that equals the real answer.
 */
export async function sqlVerify(root, island) {
  const SQL = await loadSqlJs(root);
  const content = loadSql(root, island);
  const problems = [...content.errors];
  const notes = [];
  if (problems.length > 0 || content.database === null) return { problems, keys: null, notes };
  const keys = { v: 1, steps: {}, challenges: {} };
  const extra = Array.from({ length: VERIFY_SEEDS }, (_, i) => 1000 + i);
  const bad = (m) => problems.push(m);

  for (const concept of content.concepts) {
    const db = concept.database ?? content.database;
    const seeds = [db.visibleSeed, ...db.variantPool];
    if (JSON.stringify(generateDatabase(db, db.visibleSeed)) !== JSON.stringify(generateDatabase(db, db.visibleSeed))) bad(`${concept.code}: the same seed built 2 different databases`);

    const checkReference = (id, reference, mode) => {
      let stageReported = false;
      for (const seed of [...seeds, ...extra]) {
        const r = runOnce(SQL, db, seed, reference, mode);
        if (r.error) { bad(`${id}: the reference failed on seed ${seed}: ${r.error.message}`); return null; }
        const core = seeds.includes(seed);
        if (mode === "read") {
          if (core && r.rows.length === 0) bad(`${id}: the reference returns no rows on seed ${seed}`);
          continue;
        }
        if (core && stateHash(r.initial) === stateHash(r.final)) bad(`${id}: the reference changes nothing on seed ${seed}`);
        if (core && r.endsWithSelect && r.rows.length === 0) bad(`${id}: the reference ends with a SELECT that returns no rows on seed ${seed}`);
        const big = r.final.tables.find((t) => t.rows.length > MAX_STAGE_ROWS);
        if (big !== undefined && !stageReported) { stageReported = true; bad(`${id}: the table ${big.name} ends with ${big.rows.length} rows on seed ${seed}, and the stage shows at most ${MAX_STAGE_ROWS}`); }
      }
      return runOnce(SQL, db, db.visibleSeed, reference, mode);
    };
    const gradeOf = (reference, orderBy, query, mode, runSeed = 1) => handleRequest(SQL, gradeRequest(db, runSeed, reference, orderBy, query, mode));
    const expectPass = (id, what, reference, orderBy, query, mode) => {
      const g = gradeOf(reference, orderBy, query, mode);
      if (!g.ok || !g.passed) bad(`${id}: ${what} should pass and does not (${g.ok ? g.failure?.message : g.error.message})`);
    };
    const expectFail = (id, what, reference, orderBy, query, mode) => {
      const g = gradeOf(reference, orderBy, query, mode);
      if (g.ok && g.passed) bad(`${id}: ${what} passes and must fail`);
    };
    const cheatCheck = (id, reference, orderBy, visible, mode) => {
      if (mode === "write") {
        const typed = handTypedScript(visible.initial, visible.final);
        if (typed === null) return;
        const g = gradeOf(reference, orderBy, typed.script, "write");
        if (g.ok && g.passed) { if (typed.usesUpdateOrDelete) bad(`${id}: the visible changes typed in by hand (${typed.script.split("\n").length} statements) pass every variant`); }
        else if (g.ok && g.failure?.case === "visible") bad(`${id}: the visible changes typed in by hand failed the visible database, so the check proves nothing (${g.failure.message})`);
        return;
      }
      const g = gradeOf(reference, orderBy, hardCodedCheat(visible), "read");
      if (g.ok && g.passed) bad(`${id}: a hard-coded copy of the visible answer passes every variant`);
      else if (g.ok && g.failure?.case === "visible") bad(`${id}: the hard-coded copy failed the visible database, so the check proves nothing`);
    };
    const tieCheck = (id, reference, orderBy, visible) => {
      if (orderBy.length === 0 || visible.columns.length === 0) return;
      const first = orderBy.map((o) => `${o.col + 1} ${o.dir === "asc" ? "ASC" : "DESC"}`);
      const rest = visible.columns.map((_, i) => i).filter((i) => !orderBy.some((o) => o.col === i)).map((i) => `${i + 1} DESC`);
      const tied = gradeOf(reference, orderBy, `SELECT * FROM (${reference.trim()}) ORDER BY ${[...first, ...rest].join(", ")}`, "read");
      if (tied.ok && !tied.passed) bad(`${id}: rows that tie on the order column are refused in another order`);
    };
    const gradedItem = (id, reference, scaffoldText, orderBy, mode, emptyScaffold) => {
      const visible = checkReference(id, reference, mode);
      if (visible === null) return null;
      expectPass(id, "the reference", reference, orderBy, reference, mode);
      if (emptyScaffold) {
        const g = gradeOf(reference, orderBy, scaffoldText, mode);
        if (g.ok && g.passed) bad(`${id}: the empty scaffold passes`);
      } else expectFail(id, "the scaffold", reference, orderBy, scaffoldText, mode);
      cheatCheck(id, reference, orderBy, visible, mode);
      return visible;
    };

    for (const step of concept.steps) {
      const id = `${concept.code}/${step.key}`;
      const f = step.files;
      const mode = modeOf(step);
      if (step.kind === "watch") {
        const r = runOnce(SQL, db, db.visibleSeed, f["query.sql"], mode);
        if (r.error) bad(`${id}: the query fails: ${r.error.message}`);
        else if (mode === "write") keys.steps[id] = { changes: r.changes, tables: sizesOf(r.final), hash: stateHash(r.final) };
        else keys.steps[id] = { rows: r.rows.length, columns: r.columns.length, hash: resultHash(r) };
      } else if (step.kind === "predict") {
        const r = runOnce(SQL, db, db.visibleSeed, f["query.sql"], mode);
        if (r.error) { bad(`${id}: the query fails: ${r.error.message}`); continue; }
        const measure = step.question.measure;
        let answer;
        if (measure.kind === "row-count") answer = r.rows.length;
        else if (measure.kind === "cell") {
          const row = r.rows[measure.row];
          if (row === undefined || measure.col >= row.length) { bad(`${id}: the result has no row ${measure.row} with a column ${measure.col}`); continue; }
          answer = row[measure.col];
        } else if (r.changes === null) { bad(`${id}: the last statement is not an INSERT, UPDATE or DELETE, so no rows changed`); continue; } else answer = r.changes;
        const right = step.question.choices.filter((c) => c.value === answer);
        if (right.length !== 1) bad(`${id}: the real answer is ${JSON.stringify(answer)}, and ${right.length} choices equal it`);
        else if (right[0].slip !== undefined) bad(`${id}: the right choice carries a slip`);
        keys.steps[id] = { answer, hash: mode === "write" ? stateHash(r.final) : resultHash(r) };
        for (const [table, rows] of Object.entries(step.visibleRows ?? {})) {
          const n = runOnce(SQL, db, db.visibleSeed, `SELECT * FROM ${table}`).rows.length;
          if (n !== rows) bad(`${id}: the text says ${table} has ${rows} rows, and the visible database has ${n}`);
        }
      } else if (step.kind === "fill") {
        const picks = step.blanks.map((b) => b.accepted[0]);
        const filled = fillWith(f["query.sql"], picks);
        const visible = checkReference(id, filled, mode);
        if (visible === null) continue;
        keys.steps[id] = keyOfRun(visible, mode);
        for (const [i, b] of step.blanks.entries()) {
          for (const accepted of b.accepted) {
            const alt = fillWith(f["query.sql"], picks.map((p, j) => (j === i ? accepted : p)));
            expectPass(id, `blank ${i + 1} accepted "${accepted}"`, filled, step.orderBy, alt, mode);
          }
        }
        const wrong = fillWith(f["query.sql"], picks.map(() => "banana"));
        if (!runOnce(SQL, db, db.visibleSeed, wrong, mode).error) bad(`${id}: a filled query with wrong words should fail`);
        cheatCheck(id, filled, step.orderBy, visible, mode);
      } else if (GRADED_KINDS.includes(step.kind)) {
        const marked = f["reference.sql"];
        const reference = step.kind === "tweak" ? parseEdit(marked).text : marked;
        const scaffold = step.kind === "tweak" ? parseEdit(f["scaffold.sql"]).text : f["scaffold.sql"];
        const visible = gradedItem(id, reference, scaffold, step.orderBy, mode, step.kind === "write");
        if (visible === null) continue;
        keys.steps[id] = keyOfRun(visible, mode);
        if (mode === "read" && step.orderBy.length > 0 && visible.rows.length > 1) {
          const reversed = `SELECT * FROM (${reference}) ORDER BY ${step.orderBy.map((o) => `${o.col + 1} ${o.dir === "asc" ? "DESC" : "ASC"}`).join(", ")}`;
          const g = gradeOf(reference, step.orderBy, reversed, mode);
          if (g.ok && g.passed) bad(`${id}: the reference in reverse order passes, so the order is not checked`);
        }
      }
    }
    const c = concept.challenge;
    if (c !== null) {
      const id = `${concept.code}/challenge`;
      const mode = modeOf(c);
      const visible = checkReference(id, c.reference, mode);
      if (visible !== null) {
        expectPass(id, "the reference", c.reference, c.orderBy, c.reference, mode);
        expectFail(id, "the starter", c.reference, c.orderBy, c.starter, mode);
        cheatCheck(id, c.reference, c.orderBy, visible, mode);
        keys.challenges[c.id] = keyOfRun(visible, mode);
        // ties: the same reference with its tied rows in another order must pass
        if (mode === "read") tieCheck(id, c.reference, c.orderBy, visible);
      }
    }
  }
  notes.push(`${plural(content.concepts.length, "concept")}, ${plural(Object.keys(keys.steps).length, "step key")}, ${plural(Object.keys(keys.challenges).length, "challenge")}`);
  return { problems, keys, notes };
}

/** Writes the answer keys (sorted, stable). Returns whether the file changed. */
export function writeKeys(root, island, keys) {
  const file = join(root, "content", "islands", island, KEYS_FILE);
  const text = `${JSON.stringify(sortKeys(keys), null, 2)}\n`;
  if (existsSync(file) && readFileSync(file, "utf8") === text) return false;
  writeFileSync(file, text);
  return true;
}
function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (isObject(v)) return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])]));
  return v;
}

// ---------------------------------------------------------------------------------------------------
// content:gen
// ---------------------------------------------------------------------------------------------------

/** One SQL step as the browser loads it (lesson or practice), with its answer key. */
function sqlStepBody(s, keys) {
  const f = s.files;
  const base = { id: s.id, kind: s.kind, title: s.title, goal: s.goal, mode: modeOf(s), diagram: s.diagram ?? null };
  const key = keys?.steps?.[s.id] ?? null;
  switch (s.kind) {
    case "watch": return { ...base, query: f["query.sql"].trimEnd(), beats: s.beats, rows: key?.rows ?? null, changes: key?.changes ?? null };
    case "predict": return { ...base, query: f["query.sql"].trimEnd(), question: s.question, answer: key?.answer ?? null };
    case "fill": return { ...base, query: f["query.sql"].trimEnd(), blanks: s.blanks, orderBy: s.orderBy, reference: fillWith(f["query.sql"], s.blanks.map((b) => b.accepted[0])).trimEnd() };
    case "tweak": { const e = parseEdit(f["scaffold.sql"]); return { ...base, scaffold: e.text.trimEnd(), edit: { start: e.start, end: e.end }, reference: parseEdit(f["reference.sql"]).text.trimEnd(), hints: s.hints, orderBy: s.orderBy }; }
    case "fix": return { ...base, scaffold: f["scaffold.sql"].trimEnd(), reference: f["reference.sql"].trimEnd(), symptom: s.symptom, bugLines: s.bugLines, hints: s.hints, orderBy: s.orderBy };
    default: return { ...base, scaffold: f["scaffold.sql"].trimEnd(), reference: f["reference.sql"].trimEnd(), hints: s.hints, orderBy: s.orderBy };
  }
}

/** The file the browser loads for one island's SQL, as text (stable bytes), or null when the island has no SQL. */
export function renderSqlGenerated(root, island) {
  const content = loadSql(root, island);
  if (content.errors.length > 0) throw new Error(content.errors.map((e) => `content:gen: ${e}`).join("\n"));
  const keys = readKeys(root, island);
  const concepts = content.concepts.map((concept) => ({
    code: concept.code,
    walk: concept.walk,
    database: concept.database,
    steps: concept.steps.filter((s) => s.practice !== true).map((s) => sqlStepBody(s, keys)),
    challenge: concept.challenge === null ? null : {
      id: concept.challenge.id, title: concept.challenge.title, goal: concept.challenge.goal, ib: concept.challenge.ib,
      mode: modeOf(concept.challenge), diagram: concept.challenge.diagram ?? null,
      orderBy: concept.challenge.orderBy, ...(concept.challenge.needs === undefined ? {} : { needs: concept.challenge.needs }), hints: concept.challenge.hints, briefing: concept.challenge.lesson.trimEnd(),
      starter: concept.challenge.starter.trimEnd(), reference: concept.challenge.reference.trimEnd(),
    },
  }));
  return `${JSON.stringify({ v: 1, island, database: content.database, concepts }, null, 2)}\n`;
}

/**
 * The database practice questions of one island, loaded only when a practice starts (lib/content/practice/sql-<island>.generated.json), or
 * null when it has none; and the index entries {<IB code>: {island, practice: [step ids]}} gen.mjs merges into the practice index.
 */
export function renderSqlPractice(root, island) {
  const content = loadSql(root, island);
  if (content.errors.length > 0) throw new Error(content.errors.map((e) => `content:gen: ${e}`).join("\n"));
  const keys = readKeys(root, island);
  const index = {};
  const steps = [];
  for (const concept of content.concepts) {
    const own = concept.steps.filter((s) => s.practice === true);
    if (own.length === 0) continue;
    index[concept.code] = { island, practice: own.map((s) => s.id) };
    steps.push(...own.map((s) => sqlStepBody(s, keys)));
  }
  return { index, text: steps.length === 0 ? null : `${JSON.stringify({ v: 1, island, steps }, null, 2)}\n` };
}

/**
 * The slim registry input of every island's SQL: only ids and IB codes, no query and no answer. The client's registry reads it
 * (lib/runtimes/sql/progress.ts, lib/game/catalogRegistry.ts), so the save knows the SQL steps and challenges.
 */
export function renderSqlRegistry(root = ROOT) {
  const islands = sqlIslands(root).map((island) => {
    const content = loadSql(root, island);
    if (content.errors.length > 0) throw new Error(content.errors.map((e) => `content:gen: ${e}`).join("\n"));
    return {
      island,
      concepts: content.concepts.map((concept) => ({
        code: concept.code,
        steps: concept.steps.filter((s) => s.practice !== true).map((s) => ({ id: s.id })),
        challenge: concept.challenge === null ? null : { id: concept.challenge.id, ib: { primary: concept.challenge.ib.primary, secondary: concept.challenge.ib.secondary ?? [] } },
      })),
    };
  });
  return `${JSON.stringify({ v: 1, islands }, null, 2)}\n`;
}

/** Every generated SQL file this repo should have: [relative path, text]. */
export function sqlOutputs(root = ROOT) {
  const islands = sqlIslands(root);
  if (islands.length === 0) return [];
  return [...islands.map((island) => [`${GENERATED_DIR}/${island}.generated.json`, renderSqlGenerated(root, island)]), [`${GENERATED_DIR}/registry.generated.json`, renderSqlRegistry(root)]];
}

function writeAtomic(file, text) {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, text);
  renameSync(tmp, file);
}

// ---------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------

async function main(argv) {
  const command = argv[0];
  const rootAt = argv.indexOf("--root");
  const root = rootAt === -1 ? ROOT : resolve(argv[rootAt + 1]);
  const islands = sqlIslands(root);
  let problems = [];
  if (command === "lint") {
    for (const island of islands) problems.push(...sqlLintProblems(root, island));
    for (const p of problems) console.log(`content:lint: sql: ${p}`);
    console.log(`content:lint: sql: ${plural(islands.length, "island")}, ${plural(problems.length, "problem")}`);
  } else if (command === "verify" || command === "keys") {
    for (const island of islands) {
      const result = await sqlVerify(root, island);
      problems.push(...result.problems);
      if (result.keys !== null && (command === "keys" || result.problems.length === 0)) {
        if (writeKeys(root, island, result.keys)) console.log(`content:verify: sql: wrote content/islands/${island}/${KEYS_FILE}`);
      }
      for (const n of result.notes) console.log(`content:verify: sql: ${island}: ${n}`);
    }
    for (const p of problems) console.log(`content:verify: sql: ${p}`);
    console.log(`content:verify: sql: ${plural(problems.length, "problem")}`);
  } else if (command === "gen") {
    for (const [rel, text] of sqlOutputs(root)) { writeAtomic(join(root, rel), text); console.log(`content:gen: sql: wrote ${rel}`); }
  } else {
    console.error("usage: sql.mjs lint|verify|keys|gen [--root <dir>]");
    process.exitCode = 2;
    return;
  }
  process.exitCode = problems.length === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
