// The SQL runtime's core (AGENTS.md §5.7): plain ESM with no DOM and no import but used.mjs (which names the rows a read
// query used and imports skeleton and splitStatements back from here), so the browser worker, a node worker, the content
// scripts and the tests all run this same code. sql.js itself is passed in (`SQL`), never imported here.
//
// What it holds: a statement splitter and guard, the appended STRICT, friendly errors, a seeded database
// generator, result comparison, and handleRequest (one fresh :memory: database per case, foreign keys ON).
// The 2 s limit is NOT here: a wasm loop cannot be interrupted from inside, so runner.ts kills the worker.

import { usedRows } from "./used.mjs";

export const LIMITS = Object.freeze({
  /** Wall-clock limit per request; runner.ts terminates the worker at this point. */
  timeoutMs: 2000,
  /** SQLite pages (4 KiB each) a database may grow to: 2000 is about 8 MiB. */
  maxPageCount: 2000,
  /** Rows kept for the result table; the grade always compares every row. */
  displayRows: 200,
  /** Longest query text accepted. */
  maxQueryChars: 4000,
  /** Variant databases drawn per grade, besides the visible one. */
  variantsPerGrade: 3,
});

/** Statement kinds a mode lets through (the first keyword of the statement). */
const MODE_KEYWORDS = Object.freeze({
  read: ["SELECT", "WITH"],
  write: ["SELECT", "WITH", "CREATE", "INSERT", "UPDATE", "DELETE", "DROP", "ALTER", "PRAGMA", "BEGIN", "COMMIT", "ROLLBACK"],
});

/** PRAGMAs that only read; every other PRAGMA is refused (a write-PRAGMA could lift a limit). */
const READ_PRAGMAS = Object.freeze(["table_info", "table_xinfo", "table_list", "foreign_key_list", "index_list", "index_info"]);

/** Words that start a real statement, so a refused one is "not allowed" and anything else is a typo. */
const STATEMENT_WORDS = Object.freeze(["SELECT", "WITH", "CREATE", "INSERT", "UPDATE", "DELETE", "DROP", "ALTER", "PRAGMA", "REPLACE", "BEGIN", "COMMIT", "ROLLBACK", "SAVEPOINT", "RELEASE", "ANALYZE", "REINDEX", "EXPLAIN", "VALUES", "ATTACH", "DETACH", "VACUUM"]);

/** Words that never run, in any mode, wherever they appear outside quotes and comments. */
const FORBIDDEN_WORDS = Object.freeze(["ATTACH", "DETACH", "VACUUM", "LOAD_EXTENSION", "READFILE", "WRITEFILE", "EDIT", "FTS3_TOKENIZER", "RANDOMBLOB", "ZEROBLOB"]);

/**
 * The statement with every string, quoted name and comment blanked to spaces, same length: keyword checks run on
 * this so a word inside 'quotes' never trips a rule and a comment never hides one.
 */
export function skeleton(sql) {
  let out = "";
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    const next = sql[i + 1];
    if (c === "-" && next === "-") {
      while (i < sql.length && sql[i] !== "\n") { out += " "; i++; }
    } else if (c === "/" && next === "*") {
      const end = sql.indexOf("*/", i + 2);
      const stop = end === -1 ? sql.length : end + 2;
      while (i < stop) { out += sql[i] === "\n" ? "\n" : " "; i++; }
    } else if (c === "'" || c === '"' || c === "`" || c === "[") {
      const close = c === "[" ? "]" : c;
      out += c; i++;
      while (i < sql.length) {
        if (sql[i] === close) {
          if (close !== "]" && sql[i + 1] === close) { out += "  "; i += 2; continue; }
          break;
        }
        out += sql[i] === "\n" ? "\n" : " "; i++;
      }
      if (i < sql.length) { out += close; i++; }
    } else {
      out += c; i++;
    }
  }
  return out;
}

/** Splits text into statements at the semicolons outside quotes and comments. Blank statements are dropped. */
export function splitStatements(sql) {
  const flat = skeleton(sql);
  const statements = [];
  let start = 0;
  for (let i = 0; i <= flat.length; i++) {
    if (i === flat.length || flat[i] === ";") {
      const text = sql.slice(start, i).trim();
      if (flat.slice(start, i).trim() !== "") statements.push(text);
      start = i + 1;
    }
  }
  return statements;
}

const WORD = /[A-Za-z_][A-Za-z0-9_]*/g;

/** null when the statement may run in this mode, else { code, message } in the Archive's plain words. */
export function guardStatement(statement, mode) {
  const allowed = MODE_KEYWORDS[mode];
  if (allowed === undefined) throw new Error(`unknown SQL mode ${String(mode)}; the modes are read and write`);
  const flat = skeleton(statement);
  const words = flat.match(WORD) ?? [];
  const first = (words[0] ?? "").toUpperCase();
  for (const word of words) {
    if (FORBIDDEN_WORDS.includes(word.toUpperCase())) {
      return { code: "forbidden-word", message: `${word.toUpperCase()} is not allowed in the Archive.` };
    }
  }
  if (!allowed.includes(first) && !STATEMENT_WORDS.includes(first)) {
    return first === ""
      ? { code: "not-a-query", message: "The box is empty. Write a query and press Run." }
      : { code: "unknown-word", message: `SQL does not know the word ${first}. Check the spelling. ${mode === "read" ? "A query starts with SELECT." : "A statement starts with SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, BEGIN, COMMIT or ROLLBACK."}` };
  }
  if (!allowed.includes(first)) {
    return mode === "read"
      ? { code: "not-a-query", message: `Here a query starts with SELECT. ${first === "" ? "The box is empty." : `${first} is not allowed in this challenge.`}` }
      : { code: "not-allowed", message: `${first} is not allowed in the Archive.` };
  }
  if (first === "PRAGMA") {
    const name = (words[1] ?? "").toLowerCase();
    if (!READ_PRAGMAS.includes(name) || flat.includes("=")) {
      return { code: "pragma", message: "PRAGMA can only read a table's layout here, such as PRAGMA table_info(patch)." };
    }
  }
  return null;
}

/** CREATE TABLE gets STRICT appended when it lacks it, so a column's type is enforced. Other statements pass through. */
export function addStrict(statement) {
  const flat = skeleton(statement);
  if (!/^\s*CREATE\s+(TEMP\s+|TEMPORARY\s+)?TABLE\b/i.test(flat) || /\bAS\s+SELECT\b/i.test(flat)) return statement;
  const close = flat.lastIndexOf(")");
  if (close === -1) return statement;
  const tail = flat.slice(close + 1).trim();
  if (/\bSTRICT\b/i.test(tail)) return statement;
  const head = statement.slice(0, close + 1);
  if (tail === "") return `${head} STRICT`;
  if (/^WITHOUT\s+ROWID$/i.test(tail)) return `${head} ${statement.slice(close + 1).trim()}, STRICT`;
  return statement;
}

// ---------------------------------------------------------------------------------------------------
// CREATE TABLE text: the pieces of the column list, the school type names, a table's keys
// ---------------------------------------------------------------------------------------------------

/** The school type names a CREATE TABLE accepts, and what the Archive stores them as (the 4 STRICT types are INTEGER, REAL, TEXT, BLOB). */
export const SCHOOL_TYPES = Object.freeze({ VARCHAR: "TEXT", CHAR: "TEXT", DATE: "TEXT", DECIMAL: "REAL", FLOAT: "REAL", BOOLEAN: "INTEGER", INT: "INTEGER", BOOL: "INTEGER", BIGINT: "INTEGER", DOUBLE: "REAL", NUMERIC: "REAL" });
const SIZED_TYPES = Object.freeze(["VARCHAR", "CHAR", "DECIMAL"]);
/** Words that start a column's constraints, so they end its type. */
const CONSTRAINT_WORDS = Object.freeze(["PRIMARY", "NOT", "NULL", "DEFAULT", "REFERENCES", "UNIQUE", "CHECK", "COLLATE", "GENERATED", "AS", "CONSTRAINT"]);
const TABLE_ITEM = /^\s*(?:CONSTRAINT\s+\S+\s+)?(PRIMARY\s+KEY|FOREIGN\s+KEY|UNIQUE|CHECK)\b/i;

const unquote = (name) => name.trim().replace(/^["`[]/, "").replace(/["`\]]$/, "");
const skipSpace = (text, from) => { let i = from; while (i < text.length && /\s/.test(text[i])) i++; return i; };
const wordAt = (text, from) => /^[A-Za-z_][A-Za-z0-9_]*/.exec(text.slice(from))?.[0] ?? null;

/** Index of the bracket that closes the one at `open` (in flattened text), or -1. */
function matchingParen(flat, open) {
  let depth = 0;
  for (let i = open; i < flat.length; i++) {
    if (flat[i] === "(") depth++;
    else if (flat[i] === ")" && --depth === 0) return i;
  }
  return -1;
}

/** A CREATE TABLE's name and the pieces of its column list ({ start, end } in the statement's own text), or null. */
function tableItems(statement) {
  const flat = skeleton(statement);
  const head = /^\s*CREATE\s+(?:TEMP\s+|TEMPORARY\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?/i.exec(flat);
  if (head === null || /\bAS\s+SELECT\b/i.test(flat)) return null;
  const open = flat.indexOf("(", head[0].length);
  const close = open === -1 ? -1 : matchingParen(flat, open);
  if (close === -1) return null;
  const items = [];
  let depth = 0;
  let start = open + 1;
  for (let i = open + 1; i < close; i++) {
    if (flat[i] === "(") depth++;
    else if (flat[i] === ")") depth--;
    else if (flat[i] === "," && depth === 0) { items.push({ start, end: i }); start = i + 1; }
  }
  items.push({ start, end: close });
  return { flat, name: unquote(statement.slice(head[0].length, open)), items };
}

/** An ALTER TABLE ... ADD [COLUMN] statement as one column piece, so its type is read like a CREATE TABLE column, or null. */
function alterItems(statement) {
  const flat = skeleton(statement);
  const head = /^\s*ALTER\s+TABLE\s+(?:"[^"]*"|`[^`]*`|\[[^\]]*\]|[A-Za-z_][A-Za-z0-9_]*)\s+ADD\s+(?:COLUMN\s+)?/i.exec(flat);
  return head === null ? null : { flat, name: "", items: [{ start: head[0].length, end: flat.length }] };
}

/** The column a piece of the list defines: { name, end } (end = just after the name), or null when it is a table constraint. */
function columnOf(statement, flat, item) {
  const text = flat.slice(item.start, item.end);
  if (text.trim() === "" || TABLE_ITEM.test(text)) return null;
  const from = skipSpace(flat, item.start);
  const first = flat[from];
  if (first === '"' || first === "`" || first === "[" || first === "'") {
    const stop = flat.indexOf(first === "[" ? "]" : first, from + 1);
    if (stop === -1 || stop >= item.end) return null;
    return { name: unquote(statement.slice(from, stop + 1)), end: stop + 1, from };
  }
  const word = wordAt(flat, from);
  if (word === null) return null;
  return { name: word, end: from + word.length, from };
}

/**
 * The school type names (VARCHAR(20), CHAR(3), DATE, DECIMAL(6,2), FLOAT, BOOLEAN, INT, and BOOL, BIGINT, DOUBLE, NUMERIC) in a CREATE TABLE, or in the column an
 * ALTER TABLE ... ADD COLUMN adds, become
 * TEXT, REAL or INTEGER, and each change comes back as a note: { statement, notes }. Never silent. Other text is untouched.
 */
export function translateTypes(statement) {
  const parsed = tableItems(statement) ?? alterItems(statement);
  if (parsed === null) return { statement, notes: [] };
  const { flat } = parsed;
  const edits = [];
  const notes = [];
  for (const item of parsed.items) {
    const column = columnOf(statement, flat, item);
    if (column === null) continue;
    const typeStart = skipSpace(flat, column.end);
    const word = wordAt(flat, typeStart);
    if (word === null || typeStart >= item.end || CONSTRAINT_WORDS.includes(word.toUpperCase())) continue;
    const upper = word.toUpperCase();
    let end = typeStart + word.length;
    const bracket = skipSpace(flat, end);
    if (flat[bracket] === "(") {
      const close = matchingParen(flat, bracket);
      if (close === -1 || close >= item.end) continue;
      end = close + 1;
    }
    const after = wordAt(flat, skipSpace(flat, end));
    if (after !== null && skipSpace(flat, end) < item.end && !CONSTRAINT_WORDS.includes(after.toUpperCase())) continue;
    const base = SCHOOL_TYPES[upper];
    if (base === undefined) continue;
    const written = statement.slice(typeStart, end);
    edits.push({ start: typeStart, end, text: base });
    const note = `${written} is stored as ${base}.${SIZED_TYPES.includes(upper) ? " The size is not checked." : ""}`;
    if (!notes.includes(note)) notes.push(note);
  }
  let out = statement;
  for (const edit of edits.sort((a, b) => b.start - a.start)) out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  return { statement: out, notes };
}

/** What runs for a statement: school type names translated, STRICT added; with the notes about each change. */
export function prepareStatement(statement) {
  const translated = translateTypes(statement);
  return { sql: addStrict(translated.statement), notes: translated.notes };
}

const listNames = (text) => text.split(",").map(unquote).filter((name) => name !== "");

/**
 * A CREATE TABLE read as data: { name, columns: [{ name, notNull, primary, references }], primary: [names],
 * foreign: [{ from, table, to }] }. `to` is null when REFERENCES names no column. null when the text is not a CREATE TABLE.
 */
export function parseTable(ddl) {
  const parsed = tableItems(ddl);
  if (parsed === null) return null;
  const { flat } = parsed;
  const columns = [];
  const tablePrimary = [];
  const foreign = [];
  const referencesIn = (text, flatText, from) => {
    const at = flatText.slice(from).search(/\bREFERENCES\b/i);
    if (at === -1) return null;
    const match = /^REFERENCES\s+(["`[]?[A-Za-z0-9_ ]+["`\]]?)\s*(?:\(([^)]*)\))?/i.exec(text.slice(from + at));
    if (match === null) return null;
    return { table: unquote(match[1]), column: match[2] === undefined ? null : unquote(match[2]) };
  };
  for (const item of parsed.items) {
    const text = ddl.slice(item.start, item.end);
    const flatText = flat.slice(item.start, item.end);
    const tableLevel = TABLE_ITEM.exec(flatText);
    if (tableLevel !== null) {
      const kind = tableLevel[1].toUpperCase().replace(/\s+/g, " ");
      const open = text.indexOf("(");
      const close = open === -1 ? -1 : matchingParen(flatText, open);
      if (kind === "PRIMARY KEY" && close !== -1) tablePrimary.push(...listNames(text.slice(open + 1, close)));
      if (kind === "FOREIGN KEY" && close !== -1) {
        const target = referencesIn(text, flatText, close);
        const from = listNames(text.slice(open + 1, close));
        if (target !== null) from.forEach((name, i) => foreign.push({ from: name, table: target.table, to: target.column === null ? null : listNames(target.column)[i] ?? null }));
      }
      continue;
    }
    const column = columnOf(ddl, flat, item);
    if (column === null) continue;
    const rest = flatText.slice(column.end - item.start);
    const references = referencesIn(text, flatText, column.end - item.start);
    columns.push({ name: column.name, notNull: /\bNOT\s+NULL\b/i.test(rest), primary: /\bPRIMARY\s+KEY\b/i.test(rest), references });
    if (references !== null) foreign.push({ from: column.name, table: references.table, to: references.column });
  }
  const primary = [...columns.filter((c) => c.primary).map((c) => c.name), ...tablePrimary];
  for (const column of columns) if (primary.includes(column.name)) column.primary = true;
  return { name: parsed.name, columns, primary, foreign };
}

/**
 * Whether a failed FOREIGN KEY check came from a parent row that others still point at: a DELETE always, and an UPDATE
 * that changes a column another table points at. Any other statement failed because its own row points nowhere.
 */
function parentStays(statement, db) {
  const text = statement.replace(/^(?:\s+|--[^\n]*\n?|\/\*[\s\S]*?\*\/)+/, "");
  if (/^DELETE\b/i.test(text)) return true;
  const update = /^UPDATE\s+(?:OR\s+\w+\s+)?["`[]?(\w+)["`\]]?\s+SET\s+([\s\S]*?)(?:\s+WHERE\b[\s\S]*)?$/i.exec(text);
  if (!update || !db) return false;
  const table = update[1].toLowerCase();
  const changed = [...update[2].matchAll(/["`[]?(\w+)["`\]]?\s*=/g)].map((m) => m[1].toLowerCase());
  const names = db.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")[0]?.values ?? [];
  for (const [child] of names) {
    const keys = db.exec(`PRAGMA foreign_key_list(${quoteName(child)})`)[0]?.values ?? [];
    // Each row: id, seq, parent table, child column, parent column (null means the parent's primary key).
    for (const [, , parent, , to] of keys) {
      if (String(parent).toLowerCase() !== table) continue;
      if (to === null || changed.includes(String(to).toLowerCase())) return true;
    }
  }
  return false;
}

/** PENDING THE FOUNDER'S YES (words-24-typos-17 page, part B): the sentences of the plain reasons for a database typo, in one table. */
const SQL_TYPO_LINES = {
  noColumn: (name) => `There is no column named ${name} here. If it is text, write '${name}'. If it is a column, check the Tables panel for its name.`,
};

/** A table's, column's or view's name as SQL writes it: plain or in quotes. */
const NAME = String.raw`("[^"]*"|\`[^\`]*\`|\[[^\]]*\]|[A-Za-z_]\w*)`;
const DROPPED = new RegExp(String.raw`^\s*ALTER\s+TABLE\s+(?:[A-Za-z_]\w*\s*\.\s*)?${NAME}\s+DROP\s+(?:COLUMN\s+)?${NAME}`, "di");
/** What group `at` of a match on the skeleton is in the statement itself (the skeleton blanks quoted names, letter for letter). */
const typedAt = (match, at, statement) => unquote(statement.slice(...match.indices[at]));

/** A SQLite error in the Archive's plain words. Unknown errors keep their text under a short lead. */
export function friendlyError(raw, statement = "", db = null) {
  const text = String(raw?.message ?? raw);
  const flat = skeleton(statement);
  if (/no such column: /.test(text)) {
    const dropped = DROPPED.exec(flat);
    // "error in view v after drop column: no such column: acres": the column is there, and a view needs it.
    const viewed = /^error in view (.+?) after drop column: no such column: (.+)/.exec(text);
    if (viewed !== null) return `The view ${viewed[1]} still uses the column ${viewed[2]}, so the column has to stay.`;
    if (dropped !== null) return `The table ${typedAt(dropped, 1, statement)} has no column named ${typedAt(dropped, 2, statement)}, so it cannot be dropped.`;
    if (/^\s*(?:SELECT|WITH)\b/i.test(flat) && !/\bFROM\b/i.test(flat)) return "The query has no FROM line. Add FROM and the name of the table.";
  }
  if (/syntax error|incomplete input|unrecognized token/.test(text)) {
    const pattern = /\bLIKE\s+([^\s'"(),;][^\s,;()]*)/i.exec(flat);
    // Ca% or _at, not harvest.patch_id: that is a column.
    if (pattern !== null && /%|^_|_$/.test(pattern[1])) return `The pattern ${pattern[1]} needs quotes: '${pattern[1]}'.`;
  }
  const rules = [
    [/no such table: (?:main\.)?(.+)/, (m) => `There is no table named ${m[1]}. Check the Tables panel for the names.`],
    [/no such column: (.+)/, (m) => SQL_TYPO_LINES.noColumn(m[1])],
    [/ambiguous column name: (.+)/, (m) => `${m[1]} is in both tables. Write it with its table, such as patch.id.`],
    [/incomplete input/, () => "The query stops too early. Check for a missing word or a missing bracket."],
    [/unrecognized token: (.+)/, (m) => `SQL cannot read ${m[1]}. Check the quotes and the symbols.`],
    [/near "(.*)": syntax error/, (m) => `SQL stopped at "${m[1]}". Check the words and commas just before it.`],
    [/syntax error/, () => "SQL cannot read this query. Check the words and commas."],
    [/misuse of aggregate function (\w+)\(\)/, (m) => `${m[1]} is a total, and a total cannot sit in WHERE. Put it in SELECT, with GROUP BY.`],
    [/misuse of aggregate/, () => "A total such as COUNT is used in the wrong place."],
    [/UNIQUE constraint failed: (.+)/, (m) => `${m[1]} must be different for every row, and this value is already used.`],
    [/NOT NULL constraint failed: (.+)/, (m) => `${m[1]} cannot be empty.`],
    [/FOREIGN KEY constraint failed/, () => (parentStays(statement, db) ? "Another table still points at this row, so it has to stay." : "That row points at a row in another table that does not exist.")],
    [/cannot store (\w+) value in (\w+) column (.+)/, (m) => `${m[3]} holds ${m[2]} values, and ${m[1]} does not fit.`],
    [/unknown datatype for (.+)/, (m) => `${m[1]} needs a type, such as INTEGER, REAL, TEXT or BOOLEAN.`],
    [/database or disk is full|database is full/, () => "The Archive is full. Make a smaller query."],
    [/cannot commit - no transaction is active|cannot rollback - no transaction is active/, () => "There is no open BEGIN to end. Start a transaction with BEGIN first."],
    [/cannot start a transaction within a transaction/, () => "A BEGIN is already open. End it with COMMIT or ROLLBACK first."],
    [/interrupted/, () => "The query was stopped."],
  ];
  for (const [pattern, say] of rules) {
    const match = pattern.exec(text);
    if (match) return say(match);
  }
  return `SQL says: ${text}`;
}

/** A seeded random number generator (mulberry32): the same seed always gives the same stream. */
export function makeRng(seed) {
  let a = (Number(seed) >>> 0) ^ Math.floor(Number(seed) / 4294967296);
  a = a >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));

function literal(value) {
  if (value === null) return "NULL";
  if (typeof value === "number") return String(value);
  return `'${String(value).replaceAll("'", "''")}'`;
}

/**
 * The SQL statements of one database: the spec's CREATE statements, then one INSERT per row. The spec:
 * { tables: [{ name, ddl, count: [min, max], columns: [{ name, kind: "seq" } | { name, kind: "int", min, max } | { name, kind: "pick", pool }
 * | { name, kind: "unique", pool } | { name, kind: "ref", table, column } | { name, kind: "follow", column, map }] }] }, in an order where a
 * "ref" table comes after the table it names. A "follow" column looks its value up in `map` by the value of the earlier column `column` of the
 * same row (map keys are the values written as text), so a fact that depends on another column always agrees with it. Same spec and seed give the same statements.
 */
export function generateDatabase(spec, seed) {
  const rng = makeRng(seed);
  const statements = spec.tables.map((table) => table.ddl);
  const made = new Map();
  for (const table of spec.tables) {
    const count = Array.isArray(table.count) ? between(rng, table.count[0], table.count[1]) : table.count;
    const unusedPools = table.columns.map((column) => (column.kind === "unique" ? [...column.pool] : null));
    const rows = [];
    for (let n = 1; n <= count; n++) {
      const row = [];
      table.columns.forEach((column, c) => {
        switch (column.kind) {
          case "seq": row.push(n); break;
          case "int": row.push(between(rng, column.min, column.max)); break;
          case "pick": row.push(column.pool[between(rng, 0, column.pool.length - 1)]); break;
          case "unique": {
            const pool = unusedPools[c];
            if (pool.length === 0) throw new Error(`the pool for ${table.name} ran out at row ${n}`);
            row.push(pool.splice(between(rng, 0, pool.length - 1), 1)[0]);
            break;
          }
          case "ref": {
            const source = made.get(column.table);
            if (source === undefined) throw new Error(`${table.name} refers to ${column.table}, which comes later`);
            row.push(source[between(rng, 0, source.length - 1)][column.column]);
            break;
          }
          case "follow": {
            // a fact that depends on another column of the same row: the value is looked up, never drawn
            const from = table.columns.findIndex((other) => other.name === column.column);
            if (from < 0 || from >= c) throw new Error(`${table.name}.${column.name} follows ${column.column}, which must come earlier in the table`);
            const value = column.map[String(row[from])];
            if (value === undefined) throw new Error(`${table.name}.${column.name} has no value for ${String(row[from])}`);
            row.push(value);
            break;
          }
          default: throw new Error(`unknown column kind ${String(column.kind)}`);
        }
      });
      rows.push(row);
    }
    made.set(table.name, rows.map((row) => Object.fromEntries(row.map((value, c) => [table.columns[c].name, value]))));
    for (const row of rows) statements.push(`INSERT INTO ${table.name} VALUES (${row.map(literal).join(", ")})`);
  }
  return statements;
}

/** `count` different seeds from the pool, chosen by the run seed. The same run seed gives the same draw. */
export function drawVariantSeeds(pool, runSeed, count = LIMITS.variantsPerGrade) {
  if (pool.length < count) throw new Error(`the pool of ${pool.length} seeds is smaller than ${count}`);
  const rng = makeRng(runSeed);
  const rest = [...pool];
  const drawn = [];
  while (drawn.length < count) drawn.push(rest.splice(between(rng, 0, rest.length - 1), 1)[0]);
  return drawn;
}

function sameValue(a, b) {
  if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  return a === b;
}

const rowKey = (row) => JSON.stringify(row.map((v) => (typeof v === "number" ? Math.round(v * 1e9) / 1e9 : v)));

/** True when the player's columns carry the goal's names in another order, and the rows then agree with the goal. */
function sameColumnsInOtherOrder(expected, actual) {
  const want = expected.columns.map(lower);
  const have = actual.columns.map(lower);
  if (new Set(want).size !== want.length || want.every((name, i) => name === have[i])) return false;
  const order = want.map((name) => have.indexOf(name));
  if (order.includes(-1)) return false;
  const moved = actual.rows.map((row) => order.map((i) => row[i]));
  return multisetDiff(expected.rows, moved).length === 0 && multisetDiff(moved, expected.rows).length === 0;
}

/**
 * Compares a player's result with the reference's. Column names are ignored (aliases are the player's choice);
 * the count and the values are not. Rows match as a multiset; when `orderBy` ([{ col, dir }]) is given the player's
 * order must also match on those columns, so ties may come in any order.
 * Returns { ok: true } or { ok: false, code, message }.
 */
export function compareResults(expected, actual, orderBy = []) {
  if (actual.columns.length !== expected.columns.length) {
    return { ok: false, code: "columns", message: `The result has ${actual.columns.length} column${actual.columns.length === 1 ? "" : "s"}, and the goal needs ${expected.columns.length}.` };
  }
  if (actual.rows.length !== expected.rows.length) {
    return { ok: false, code: "row-count", message: `The result has ${actual.rows.length} row${actual.rows.length === 1 ? "" : "s"}, and the goal needs ${expected.rows.length}.` };
  }
  const counts = new Map();
  for (const row of expected.rows) counts.set(rowKey(row), (counts.get(rowKey(row)) ?? 0) + 1);
  for (const row of actual.rows) {
    const key = rowKey(row);
    const left = counts.get(key) ?? 0;
    if (left === 0) {
      if (sameColumnsInOtherOrder(expected, actual)) return { ok: false, code: "column-order", message: "The columns are right, but not in the order of the task." };
      return { ok: false, code: "rows", message: "The number of rows is right, but some rows hold other values than the goal needs." };
    }
    counts.set(key, left - 1);
  }
  for (let i = 0; i < expected.rows.length; i++) {
    for (const { col } of orderBy) {
      if (!sameValue(expected.rows[i][col], actual.rows[i][col])) {
        return { ok: false, code: "order", message: "The rows are the right rows, but not in the order the goal asks for." };
      }
    }
  }
  return { ok: true };
}

/** Builds a fresh :memory: database from setup statements: foreign keys ON, a page cap, STRICT tables. */
export function openDatabase(SQL, setup) {
  const db = new SQL.Database();
  db.run("PRAGMA foreign_keys = ON");
  db.exec(`PRAGMA max_page_count = ${LIMITS.maxPageCount}`);
  for (const statement of setup) db.run(prepareStatement(statement).sql);
  return db;
}

const NEW_VIEW = new RegExp(String.raw`^\s*CREATE\s+(?:TEMP\s+|TEMPORARY\s+)?VIEW\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:[A-Za-z_]\w*\s*\.\s*)?${NAME}`, "di");

/** SQLite reads a view's query only when the view is read, so a mistake inside it is found here, at once (it throws the SQLite error). */
function checkNewView(db, statement) {
  const made = NEW_VIEW.exec(skeleton(statement));
  if (made === null) return;
  const handle = db.prepare(`SELECT * FROM ${quoteName(typedAt(made, 1, statement))}`);
  handle.free();
}

const DML_FIRST = /^\s*(INSERT|UPDATE|DELETE|REPLACE)\b/i;

/**
 * Runs player text on a database: guards, runs the statements, returns
 * { columns, rows, notes, endsWithSelect, changes } or { error }. `mode` read takes exactly 1 statement; write runs them
 * all. columns/rows are the last result set any statement gave; `endsWithSelect` says the LAST statement gave one;
 * `changes` is the number of rows the last statement changed when that statement is an INSERT, UPDATE or DELETE (else null);
 * `notes` say what the Archive changed in the text (school type names).
 */
export function runText(db, text, mode) {
  if (text.length > LIMITS.maxQueryChars) return { error: { code: "too-long", message: `The query is longer than ${LIMITS.maxQueryChars} characters.` } };
  const statements = splitStatements(text);
  if (statements.length === 0) return { error: { code: "empty", message: "The box is empty. Write a query and press Run." } };
  if (mode === "read" && statements.length > 1) return { error: { code: "many", message: "Run 1 statement at a time here." } };
  let last = { columns: [], rows: [] };
  let endsWithSelect = false;
  let changes = null;
  const notes = [];
  for (const statement of statements) {
    const blocked = guardStatement(statement, mode);
    if (blocked) return { error: blocked };
    try {
      const prepared = prepareStatement(statement);
      for (const note of prepared.notes) if (!notes.includes(note)) notes.push(note);
      // A prepared statement knows its columns even when no row comes back; db.exec would drop the result set of an empty answer.
      const statementHandle = db.prepare(prepared.sql);
      try {
        const columns = statementHandle.getColumnNames();
        const rows = [];
        while (statementHandle.step()) rows.push(statementHandle.get());
        endsWithSelect = columns.length > 0;
        if (endsWithSelect) last = { columns, rows };
      } finally { statementHandle.free(); }
      changes = DML_FIRST.test(skeleton(statement)) ? Number(db.exec("SELECT changes()")[0].values[0][0]) : null;
      checkNewView(db, statement);
    } catch (error) {
      return { error: { code: "sqlite", message: friendlyError(error, statement, db) } };
    }
  }
  return { columns: last.columns, rows: last.rows, notes, endsWithSelect, changes };
}

// ---------------------------------------------------------------------------------------------------
// The end state of a database: what a write task compares
// ---------------------------------------------------------------------------------------------------

const quoteName = (name) => `"${String(name).replaceAll('"', '""')}"`;
const lower = (name) => String(name).toLowerCase();

/**
 * Every table and view of a database as data: tables with their columns (name, kind of type, NOT NULL, primary key),
 * foreign keys and rows; views with their columns and rows. `sql` is the text the Archive stored.
 */
export function snapshotState(db) {
  const objects = db.exec("SELECT type, name, sql FROM sqlite_master WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%' ORDER BY rowid")[0]?.values ?? [];
  const tables = [];
  const views = [];
  const rowsOf = (name) => db.exec(`SELECT * FROM ${quoteName(name)}`)[0]?.values ?? [];
  const info = (name) => db.exec(`PRAGMA table_info(${quoteName(name)})`)[0]?.values ?? [];
  for (const [type, name, sql] of objects) {
    if (type === "view") {
      views.push({ name, sql, columns: info(name).map((c) => c[1]), rows: rowsOf(name) });
      continue;
    }
    const columns = info(name).map((c) => ({ name: c[1], type: String(c[2]).toUpperCase(), notNull: c[3] === 1 || c[5] > 0, primary: c[5] > 0 }));
    const keys = (db.exec(`PRAGMA foreign_key_list(${quoteName(name)})`)[0]?.values ?? []).map((f) => ({ from: f[3], table: f[2], to: f[4] }));
    tables.push({ name, sql, columns, foreignKeys: keys, rows: rowsOf(name) });
  }
  // `REFERENCES t` with no column points at the primary key of t
  for (const table of tables) {
    for (const key of table.foreignKeys) {
      if (key.to === null) key.to = tables.find((t) => lower(t.name) === lower(key.table))?.columns.find((c) => c.primary)?.name ?? null;
    }
  }
  return { tables, views };
}

const show = (value) => (value === null ? "empty" : String(value));

/**
 * The phrase for one row in a message: its first text value that no other row shares (such as a patch's name), else
 * its primary key, else all its values. `rows` are the rows of that table.
 */
function describeRow(table, row, rows, avoid = -1) {
  const text = table.columns.findIndex((c, i) => i !== avoid && c.type === "TEXT" && typeof row[i] === "string" && row[i] !== "" && rows.filter((r) => r[i] === row[i]).length === 1);
  if (text !== -1) return `the row ${row[text]}`;
  const key = table.columns.findIndex((c, i) => i !== avoid && c.primary);
  if (key !== -1) return `the row with ${table.columns[key].name} ${show(row[key])}`;
  return `the row ${row.map(show).join(", ")}`;
}

function multisetDiff(from, minus) {
  const counts = new Map();
  for (const row of minus) counts.set(rowKey(row), (counts.get(rowKey(row)) ?? 0) + 1);
  const left = [];
  for (const row of from) {
    const key = rowKey(row);
    if ((counts.get(key) ?? 0) > 0) counts.set(key, counts.get(key) - 1);
    else left.push(row);
  }
  return left;
}

/**
 * Compares the end state the goal needs with the one the player made. Returns null when they match, else 1 plain
 * sentence that says what is different and where. Tables and views by name, columns (name, kind of type,
 * primary key, foreign keys; NOT NULL is never compared, no lesson teaches it), then rows in any order. `initial` (a snapshot from before the run) lets the message say
 * "still has" for a row that was there from the start.
 */
export function compareStates(expected, actual, initial = null) {
  for (const kind of ["table", "view"]) {
    const want = kind === "table" ? expected.tables : expected.views;
    const have = kind === "table" ? actual.tables : actual.views;
    for (const item of want) if (!have.some((h) => lower(h.name) === lower(item.name))) return `The ${kind} ${item.name} is missing.`;
    for (const item of have) {
      if (want.some((w) => lower(w.name) === lower(item.name))) continue;
      if (kind === "table" && expected.views.some((w) => lower(w.name) === lower(item.name))) return `${item.name} must be a view, not a table. Start with CREATE VIEW.`;
      if (kind === "table" && initial?.tables.some((t) => lower(t.name) === lower(item.name))) return `The table ${item.name} must be gone, not only empty. DROP TABLE removes it.`;
      return `The goal does not ask for the ${kind} ${item.name}.`;
    }
  }
  const pairs = expected.tables.map((want) => [want, actual.tables.find((h) => lower(h.name) === lower(want.name))]);
  for (const [want, have] of pairs) {
    const t = want.name;
    for (const column of want.columns) if (!have.columns.some((h) => lower(h.name) === lower(column.name))) return `The table ${t} is missing the column ${column.name}.`;
    for (const column of have.columns) if (!want.columns.some((w) => lower(w.name) === lower(column.name))) return `The table ${t} has the column ${column.name}, which the goal does not ask for.`;
    for (const column of want.columns) {
      const mine = have.columns.find((h) => lower(h.name) === lower(column.name));
      if (mine.type !== column.type) return `The column ${column.name} in the table ${t} is ${mine.type}, and the goal needs ${column.type}.`;
      if (mine.primary !== column.primary) return `The column ${column.name} in the table ${t} ${column.primary ? "should be part of the primary key" : "should not be part of the primary key"}.`;
    }
    const target = (key) => `${lower(key.table)}.${lower(key.to ?? "")}`;
    for (const key of want.foreignKeys) {
      if (!have.foreignKeys.some((h) => lower(h.from) === lower(key.from) && target(h) === target(key))) return `The column ${key.from} in the table ${t} should point at ${key.table}.${key.to ?? ""}.`;
    }
    for (const key of have.foreignKeys) {
      if (!want.foreignKeys.some((w) => lower(w.from) === lower(key.from) && target(w) === target(key))) return `The column ${key.from} in the table ${t} should not point at ${key.table}.`;
    }
  }
  for (const [want, have] of pairs) {
    const order = want.columns.map((c) => have.columns.findIndex((h) => lower(h.name) === lower(c.name)));
    const mine = have.rows.map((row) => order.map((i) => row[i]));
    const missing = multisetDiff(want.rows, mine);
    const extra = multisetDiff(mine, want.rows);
    if (missing.length === 0 && extra.length === 0) continue;
    const keyColumns = want.columns.map((c, i) => (c.primary ? i : -1)).filter((i) => i !== -1);
    if (keyColumns.length > 0) {
      const keyOf = (row) => JSON.stringify(keyColumns.map((i) => row[i]));
      for (const row of extra) {
        const match = missing.find((m) => keyOf(m) === keyOf(row));
        if (match === undefined) continue;
        const c = row.findIndex((value, i) => !sameValue(value, match[i]));
        if (c === -1) continue;
        const before = initial?.tables.find((t) => lower(t.name) === lower(want.name));
        const sameShape = before !== undefined && before.columns.map((x) => lower(x.name)).join() === want.columns.map((x) => lower(x.name)).join();
        if (sameShape && before.rows.some((r) => rowKey(r) === rowKey(match))) return `In the table ${want.name}, ${describeRow(want, row, mine, c)} must stay as it was, but your statement changed it. Check the WHERE line.`;
        return `In the table ${want.name}, ${describeRow(want, row, mine, c)} has ${want.columns[c].name} ${show(row[c])}, and the goal needs another value.`;
      }
    }
    if (extra.length > 0) {
      const before = initial?.tables.find((t) => lower(t.name) === lower(want.name));
      const sameShape = before !== undefined && before.columns.map((c) => lower(c.name)).join() === want.columns.map((c) => lower(c.name)).join();
      const old = sameShape ? new Set(before.rows.map(rowKey)) : new Set();
      const row = extra[0];
      return old.has(rowKey(row)) ? `The table ${want.name} still has ${describeRow(want, row, mine)}.` : `The table ${want.name} has the extra row ${describeRow(want, row, mine).replace(/^the row /, "")}.`;
    }
    return `The table ${want.name} is missing ${describeRow(want, missing[0], want.rows)}.`;
  }
  for (const want of expected.views) {
    const have = actual.views.find((h) => lower(h.name) === lower(want.name));
    if (want.columns.length !== have.columns.length || want.columns.some((c, i) => lower(c) !== lower(have.columns[i]))) {
      const same = want.columns.length === have.columns.length && [...want.columns].map(lower).sort().join() === [...have.columns].map(lower).sort().join();
      return same ? `The view ${want.name} has the right columns, but not in the order of the task.` : `The view ${want.name} has other columns than the goal needs.`;
    }
    if (multisetDiff(want.rows, have.rows).length > 0 || multisetDiff(have.rows, want.rows).length > 0) return `The view ${want.name} does not show the rows the goal needs.`;
  }
  return null;
}

/** The state without the stored text, and with the rows capped, for the screen. */
function stateForScreen(state) {
  const cap = (rows) => rows.slice(0, LIMITS.displayRows);
  return {
    tables: state.tables.map(({ name, columns, foreignKeys, rows }) => ({ name, columns, foreignKeys, rows: cap(rows), rowCount: rows.length })),
    views: state.views.map(({ name, columns, rows }) => ({ name, columns, rows: cap(rows), rowCount: rows.length })),
  };
}

/**
 * One request from the page, run to completion (the runner kills it at 2 s). Kinds:
 * - run: { kind: "run", setup, query, mode } runs the text on one database and shows the result. A write run also
 *   returns `state`: every table and view after the statements.
 * - grade: { kind: "grade", mode, setup (visible database statements), variants: [[statements] x3],
 *   reference, orderBy, query } runs reference and player on the visible database and each variant. Read mode
 *   compares the query results. Write mode runs both on their own copy of each database, then compares the end
 *   states (tables, views, columns, keys, rows in any order) and the last SELECT's result when the reference ends with one.
 * The reference is trusted content; only `query` is the player's.
 */
export function handleRequest(SQL, request) {
  const mode = request.mode ?? "read";
  if (request.kind === "run") {
    const db = openDatabase(SQL, request.setup);
    try {
      const result = runText(db, request.query, mode);
      if (result.error) return { ok: false, error: result.error };
      return {
        ok: true, columns: result.columns, rows: result.rows.slice(0, LIMITS.displayRows), rowCount: result.rows.length, notes: result.notes,
        ...(mode === "write" ? { state: stateForScreen(snapshotState(db)) } : { used: usedRows(db, request.query) }),
      };
    } finally { db.close(); }
  }
  if (request.kind === "grade") {
    const cases = [{ name: "visible", setup: request.setup }, ...request.variants.map((setup, i) => ({ name: `variant ${i + 1}`, setup }))];
    let shown = null;
    let state = null;
    let used = null;
    let notes = [];
    let failure = null;
    let passed = 0;
    for (const [index, entry] of cases.entries()) {
      const result = mode === "write" ? gradeWriteCase(SQL, request, entry) : gradeReadCase(SQL, request, entry);
      if (index === 0) ({ shown, state, notes, used = null } = result);
      if (result.failure) failure ??= { case: entry.name, ...result.failure };
      else passed++;
    }
    if (failure && failure.case !== "visible") {
      failure.message = `It works on the Archive's copy but not on another copy of the data. ${failure.message} Do not type ids or values from this copy.`;
    }
    return { ok: true, passed: passed === cases.length, cases: { passed, total: cases.length }, shown, failure, notes, state, ...(mode === "write" ? {} : { used }) };
  }
  throw new Error(`unknown request kind ${String(request.kind)}`);
}

const display = (result) => ({ columns: result.columns, rows: result.rows.slice(0, LIMITS.displayRows), rowCount: result.rows.length });

function gradeReadCase(SQL, request, entry) {
  const db = openDatabase(SQL, entry.setup);
  try {
    const reference = runText(db, request.reference, "read");
    if (reference.error) throw new Error(`the reference failed on ${entry.name}: ${reference.error.message}`);
    const player = runText(db, request.query, "read");
    if (player.error) return { shown: null, state: null, notes: [], failure: player.error };
    const verdict = compareResults(reference, player, request.orderBy ?? []);
    return { shown: display(player), state: null, notes: player.notes, used: usedRows(db, request.query), failure: verdict.ok ? null : { code: verdict.code, message: verdict.message } };
  } finally { db.close(); }
}

/** True when a BEGIN was never ended (a new BEGIN is refused then; a BEGIN that works is undone at once). */
function transactionIsOpen(db) {
  try {
    db.run("BEGIN");
  } catch {
    return true;
  }
  db.run("ROLLBACK");
  return false;
}

function gradeWriteCase(SQL, request, entry) {
  const goalDb = openDatabase(SQL, entry.setup);
  let reference;
  let goal;
  try {
    reference = runText(goalDb, request.reference, "write");
    if (reference.error) throw new Error(`the reference failed on ${entry.name}: ${reference.error.message}`);
    goal = snapshotState(goalDb);
  } finally { goalDb.close(); }
  const db = openDatabase(SQL, entry.setup);
  try {
    const initial = snapshotState(db);
    const player = runText(db, request.query, "write");
    if (player.error) return { shown: null, state: null, notes: [], failure: player.error };
    if (transactionIsOpen(db)) return { shown: display(player), state: null, notes: player.notes, failure: { code: "open-begin", message: "A BEGIN is still open. End it with COMMIT or ROLLBACK." } };
    const end = snapshotState(db);
    let failure = null;
    const message = compareStates(goal, end, initial);
    if (message !== null) failure = { code: "state", message };
    else if (reference.endsWithSelect) {
      if (!player.endsWithSelect) failure = { code: "no-select", message: "The last statement should be a SELECT that shows the result the goal asks for." };
      else {
        const verdict = compareResults(reference, player, request.orderBy ?? []);
        if (!verdict.ok) failure = { code: verdict.code, message: verdict.message };
      }
    }
    return { shown: display(player), state: stateForScreen(end), notes: player.notes, failure };
  } finally { db.close(); }
}
