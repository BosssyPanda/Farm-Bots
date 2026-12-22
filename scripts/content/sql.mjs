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
import { drawVariantSeeds, generateDatabase, guardStatement, handleRequest, openDatabase, runText, splitStatements } from "../../lib/runtimes/sql/core.mjs";
import { CONCEPT_WALKS, HINTS_BY_KIND, MAX_GOAL_WORDS, MAX_HINT_WORDS, MAX_TITLE_CHARS } from "./steps.mjs";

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
    const loaded = { code: concept.code, walk: concept.steps, dir: name, steps: [], challenge: null };
    if (concept.code !== name) errors.push(`${rel(name, "concept.json")}: code ${concept.code} does not match the folder ${name}`);
    for (const kind of Array.isArray(concept.steps) ? concept.steps : []) {
      const stepDir = join(dir, "steps", kind);
      const where = rel(name, "steps", kind);
      const step = readJson(join(stepDir, "step.json"), `${where}/step.json`, errors);
      if (step === null) continue;
      const files = {};
      for (const file of ["query.sql", "scaffold.sql", "reference.sql"]) {
        if (existsSync(join(stepDir, file))) files[file] = readFileSync(join(stepDir, file), "utf8");
      }
      loaded.steps.push({ ...step, key: kind, where, files });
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
  return { island, database, concepts, errors };
}

function countBlanks(text) { return (text.match(/(?<![A-Za-z0-9])_{8}(?![A-Za-z0-9_])/g) ?? []).length; }

function queryProblems(label, sql, mode = "read") {
  const out = [];
  const statements = splitStatements(sql);
  if (statements.length !== 1) out.push(`${label}: holds ${statements.length} statements; it needs exactly 1`);
  for (const s of statements) {
    const blocked = guardStatement(s, mode);
    if (blocked) out.push(`${label}: ${blocked.message}`);
  }
  return out;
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
  for (const table of database.tables) {
    for (const s of splitStatements(table.ddl ?? "")) {
      const blocked = guardStatement(s, "write");
      if (blocked) out.push(`${where}: table ${table.name}: ${blocked.message}`);
    }
    if (!/^CREATE\s+TABLE\b/i.test(table.ddl ?? "")) out.push(`${where}: table ${table.name}: ddl must be a CREATE TABLE`);
    if (!Array.isArray(table.columns) || table.columns.length === 0) out.push(`${where}: table ${table.name}: no columns`);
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
    if (!CONCEPT_WALKS.some((walk) => JSON.stringify(walk) === JSON.stringify(concept.walk))) out.push(`${concept.code}: steps is not one of the 3 walks`);
    const seen = new Set();
    for (const step of concept.steps) {
      const id = `${concept.code}/${step.key}`;
      const say = (m) => out.push(`${id}: ${m}`);
      seen.add(step.key);
      if (step.id !== id || step.kind !== step.key || step.concept !== concept.code) say("id, kind and concept must agree with the folders");
      if (typeof step.title !== "string" || step.title.length === 0 || step.title.length > MAX_TITLE_CHARS) say(`title must be 1 to ${MAX_TITLE_CHARS} characters`);
      else if (!/^[A-Z0-9]/.test(step.title) || step.title.split(" ").some((w) => w.length > 3 && !/^[A-Z0-9]/.test(w))) say("title must be in Title Case");
      if (typeof step.goal !== "string" || words(step.goal) === 0 || words(step.goal) > MAX_GOAL_WORDS) say(`goal must be 1 to ${MAX_GOAL_WORDS} words`);
      else if (/\bI\b/.test(step.goal)) say("goal says \"I\"");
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
        out.push(...queryProblems(`${id} ${file}`, marked).map((m) => m));
      }
      if (step.kind === "watch") {
        if (!f["query.sql"]) say("needs query.sql");
        else if (!Array.isArray(step.beats) || step.beats.length < 2) say("needs at least 2 beats");
        else for (const beat of step.beats) { if (!f["query.sql"].includes(beat.mark)) say(`beat mark "${beat.mark}" is not in the query`); if (words(beat.say ?? "") > MAX_HINT_WORDS) say("a beat is over 40 words"); }
      }
      if (step.kind === "predict") {
        const choices = step.question?.choices ?? [];
        if (!f["query.sql"]) say("needs query.sql");
        if (choices.length < 3 || choices.length > 4) say("needs 3 or 4 choices");
        if (new Set(choices.map((c) => c.value)).size !== choices.length) say("two choices share a value");
        for (const c of choices) if (c.slip === undefined && choices.filter((x) => x.slip === undefined).length > 1) { say("more than 1 choice has no slip, so more than 1 looks like the answer"); break; }
        const lens = choices.map((c) => c.text.length);
        if (lens.length > 0 && Math.max(...lens) > Math.min(...lens) * 2 + 8) say("choices differ too much in length");
        if (step.question?.measure?.kind !== "row-count") say("measure.kind must be row-count");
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
      if (c.reference) out.push(...queryProblems(`${concept.code}/challenge reference.sql`, c.reference));
      if (c.starter) out.push(...queryProblems(`${concept.code}/challenge starter.sql`, c.starter));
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

/** A grade request for a query, the way the page builds it from generated content. */
export function gradeRequest(database, runSeed, reference, orderBy, query) {
  return {
    kind: "grade",
    mode: "read",
    setup: generateDatabase(database, database.visibleSeed),
    variants: drawVariantSeeds(database.variantPool, runSeed).map((seed) => generateDatabase(database, seed)),
    reference,
    orderBy,
    query,
  };
}

function runOnce(SQL, database, seed, text) {
  const db = openDatabase(SQL, generateDatabase(database, seed));
  try { return runText(db, text, "read"); } finally { db.close(); }
}

const resultHash = (result) => sha(JSON.stringify(result.rows));

/** The text of a marked scaffold with the edit applied (tweak). */
function applyEdit(marked, replacement) {
  const p = parseEdit(marked);
  return p.text.slice(0, p.start) + replacement + p.text.slice(p.end);
}

function fillWith(query, picks) {
  let n = 0;
  return query.replace(/(?<![A-Za-z0-9])_{8}(?![A-Za-z0-9_])/g, () => picks[n++]);
}

/** A query that returns the visible result as typed-in values: right on the visible database, wrong elsewhere. */
export function hardCodedCheat(result) {
  const lit = (v) => (typeof v === "number" ? String(v) : `'${String(v).replaceAll("'", "''")}'`);
  const rows = result.rows.map((row) => `SELECT ${row.map(lit).join(", ")}`);
  return rows.join(" UNION ALL ");
}

/**
 * content:verify for one island. Returns { problems, keys, notes }. The reference of each graded step and the
 * challenge runs without error on the visible database, the whole variant pool and 50 more seeds, and is not empty
 * on the visible database and the pool; the scaffold or starter fails; a hard-coded copy of the visible answer fails
 * on a variant; two builds of a seed are identical; a predict has exactly 1 choice that equals the real answer.
 */
export async function sqlVerify(root, island) {
  const SQL = await loadSqlJs(root);
  const content = loadSql(root, island);
  const problems = [...content.errors];
  const notes = [];
  if (problems.length > 0 || content.database === null) return { problems, keys: null, notes };
  const db = content.database;
  const keys = { v: 1, steps: {}, challenges: {} };
  const seeds = [db.visibleSeed, ...db.variantPool];
  const extra = Array.from({ length: VERIFY_SEEDS }, (_, i) => 1000 + i);
  const bad = (m) => problems.push(m);

  if (JSON.stringify(generateDatabase(db, db.visibleSeed)) !== JSON.stringify(generateDatabase(db, db.visibleSeed))) bad("database.json: the same seed built 2 different databases");

  const checkReference = (id, reference) => {
    for (const seed of [...seeds, ...extra]) {
      const r = runOnce(SQL, db, seed, reference);
      if (r.error) { bad(`${id}: the reference failed on seed ${seed}: ${r.error.message}`); return null; }
      if (seeds.includes(seed) && r.rows.length === 0) bad(`${id}: the reference returns no rows on seed ${seed}`);
    }
    return runOnce(SQL, db, db.visibleSeed, reference);
  };
  const gradeOf = (reference, orderBy, query, runSeed = 1) => handleRequest(SQL, gradeRequest(db, runSeed, reference, orderBy, query));
  const expectPass = (id, what, reference, orderBy, query) => {
    const g = gradeOf(reference, orderBy, query);
    if (!g.ok || !g.passed) bad(`${id}: ${what} should pass and does not (${g.ok ? g.failure?.message : g.error.message})`);
  };
  const expectFail = (id, what, reference, orderBy, query, onlyOffVisible = false) => {
    const g = gradeOf(reference, orderBy, query);
    if (!g.ok) return;
    if (g.passed) bad(`${id}: ${what} passes and must fail`);
    else if (onlyOffVisible && g.failure?.case === "visible") bad(`${id}: ${what} must pass the visible database and fail a variant, but it failed the visible one`);
  };
  const cheatCheck = (id, reference, orderBy, visible) => {
    const g = gradeOf(reference, orderBy, hardCodedCheat(visible));
    if (g.ok && g.passed) bad(`${id}: a hard-coded copy of the visible answer passes every variant`);
    else if (g.ok && g.failure?.case === "visible") bad(`${id}: the hard-coded copy failed the visible database, so the check proves nothing`);
  };

  for (const concept of content.concepts) {
    for (const step of concept.steps) {
      const id = `${concept.code}/${step.key}`;
      const f = step.files;
      if (step.kind === "watch") {
        const r = runOnce(SQL, db, db.visibleSeed, f["query.sql"]);
        if (r.error) bad(`${id}: the query fails: ${r.error.message}`);
        else keys.steps[id] = { rows: r.rows.length, columns: r.columns.length, hash: resultHash(r) };
      } else if (step.kind === "predict") {
        const r = runOnce(SQL, db, db.visibleSeed, f["query.sql"]);
        if (r.error) { bad(`${id}: the query fails: ${r.error.message}`); continue; }
        const answer = r.rows.length;
        const right = step.question.choices.filter((c) => c.value === answer);
        if (right.length !== 1) bad(`${id}: the real answer is ${answer}, and ${right.length} choices equal it`);
        else if (right[0].slip !== undefined) bad(`${id}: the right choice carries a slip`);
        keys.steps[id] = { answer, hash: resultHash(r) };
        for (const [table, rows] of Object.entries(step.visibleRows ?? {})) {
          const n = runOnce(SQL, db, db.visibleSeed, `SELECT * FROM ${table}`).rows.length;
          if (n !== rows) bad(`${id}: the text says ${table} has ${rows} rows, and the visible database has ${n}`);
        }
      } else if (step.kind === "fill") {
        const picks = step.blanks.map((b) => b.accepted[0]);
        const filled = fillWith(f["query.sql"], picks);
        const visible = checkReference(id, filled);
        if (visible === null) continue;
        keys.steps[id] = { rows: visible.rows.length, hash: resultHash(visible) };
        for (const [i, b] of step.blanks.entries()) {
          for (const accepted of b.accepted) {
            const alt = fillWith(f["query.sql"], picks.map((p, j) => (j === i ? accepted : p)));
            expectPass(id, `blank ${i + 1} accepted "${accepted}"`, filled, step.orderBy, alt);
          }
        }
        const wrong = fillWith(f["query.sql"], picks.map(() => "banana"));
        if (!runOnce(SQL, db, db.visibleSeed, wrong).error) bad(`${id}: a filled query with wrong words should fail`);
        cheatCheck(id, filled, step.orderBy, visible);
      } else if (GRADED_KINDS.includes(step.kind)) {
        const marked = f["reference.sql"];
        const reference = step.kind === "tweak" ? parseEdit(marked).text : marked;
        const visible = checkReference(id, reference);
        if (visible === null) continue;
        expectPass(id, "the reference", reference, step.orderBy, reference);
        const scaffold = step.kind === "tweak" ? parseEdit(f["scaffold.sql"]).text : f["scaffold.sql"];
        if (step.kind === "write") {
          const g = gradeOf(reference, step.orderBy, scaffold);
          if (g.ok && g.passed) bad(`${id}: the empty scaffold passes`);
        } else expectFail(id, "the scaffold", reference, step.orderBy, scaffold);
        cheatCheck(id, reference, step.orderBy, visible);
        keys.steps[id] = { rows: visible.rows.length, hash: resultHash(visible) };
        if (step.orderBy.length > 0 && visible.rows.length > 1) {
          const reversed = `SELECT * FROM (${reference}) ORDER BY ${step.orderBy.map((o) => `${o.col + 1} ${o.dir === "asc" ? "DESC" : "ASC"}`).join(", ")}`;
          const g = gradeOf(reference, step.orderBy, reversed);
          if (g.ok && g.passed) bad(`${id}: the reference in reverse order passes, so the order is not checked`);
        }
      }
    }
    const c = concept.challenge;
    if (c !== null) {
      const id = `${concept.code}/challenge`;
      const visible = checkReference(id, c.reference);
      if (visible !== null) {
        expectPass(id, "the reference", c.reference, c.orderBy, c.reference);
        expectFail(id, "the starter", c.reference, c.orderBy, c.starter);
        cheatCheck(id, c.reference, c.orderBy, visible);
        keys.challenges[c.id] = { rows: visible.rows.length, hash: resultHash(visible) };
        // ties: the same reference with its tied rows in another order must pass
        const tied = gradeOf(c.reference, c.orderBy, `${c.reference.trim()}, harvest.id DESC`);
        if (tied.ok && !tied.passed) bad(`${id}: rows that tie on the order column are refused in another order`);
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

/** The file the browser loads for one island's SQL, as text (stable bytes), or null when the island has no SQL. */
export function renderSqlGenerated(root, island) {
  const content = loadSql(root, island);
  if (content.errors.length > 0) throw new Error(content.errors.map((e) => `content:gen: ${e}`).join("\n"));
  const keys = readKeys(root, island);
  const concepts = content.concepts.map((concept) => ({
    code: concept.code,
    walk: concept.walk,
    steps: concept.steps.map((s) => {
      const f = s.files;
      const base = { id: s.id, kind: s.kind, title: s.title, goal: s.goal };
      const key = keys?.steps?.[s.id] ?? null;
      switch (s.kind) {
        case "watch": return { ...base, query: f["query.sql"].trimEnd(), beats: s.beats, rows: key?.rows ?? null };
        case "predict": return { ...base, query: f["query.sql"].trimEnd(), question: s.question, answer: key?.answer ?? null };
        case "fill": return { ...base, query: f["query.sql"].trimEnd(), blanks: s.blanks, orderBy: s.orderBy, reference: fillWith(f["query.sql"], s.blanks.map((b) => b.accepted[0])).trimEnd() };
        case "tweak": { const e = parseEdit(f["scaffold.sql"]); return { ...base, scaffold: e.text.trimEnd(), edit: { start: e.start, end: e.end }, reference: parseEdit(f["reference.sql"]).text.trimEnd(), hints: s.hints, orderBy: s.orderBy }; }
        case "fix": return { ...base, scaffold: f["scaffold.sql"].trimEnd(), reference: f["reference.sql"].trimEnd(), symptom: s.symptom, bugLines: s.bugLines, hints: s.hints, orderBy: s.orderBy };
        default: return { ...base, scaffold: f["scaffold.sql"].trimEnd(), reference: f["reference.sql"].trimEnd(), hints: s.hints, orderBy: s.orderBy };
      }
    }),
    challenge: concept.challenge === null ? null : {
      id: concept.challenge.id, title: concept.challenge.title, goal: concept.challenge.goal, ib: concept.challenge.ib,
      orderBy: concept.challenge.orderBy, hints: concept.challenge.hints, briefing: concept.challenge.lesson.trimEnd(),
      starter: concept.challenge.starter.trimEnd(), reference: concept.challenge.reference.trimEnd(),
    },
  }));
  return `${JSON.stringify({ v: 1, island, database: content.database, concepts }, null, 2)}\n`;
}

/** Every generated SQL file this repo should have: [relative path, text]. */
export function sqlOutputs(root = ROOT) {
  return sqlIslands(root).map((island) => [`${GENERATED_DIR}/${island}.generated.json`, renderSqlGenerated(root, island)]);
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
