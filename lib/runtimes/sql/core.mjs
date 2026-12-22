// The SQL runtime's core (AGENTS.md §5.7): plain ESM with no imports and no DOM, so the browser worker, a node
// worker, the content scripts and the tests all run this same code. sql.js itself is passed in (`SQL`), never
// imported here.
//
// What it holds: a statement splitter and guard, the appended STRICT, friendly errors, a seeded database
// generator, result comparison, and handleRequest (one fresh :memory: database per case, foreign keys ON).
// The 2 s limit is NOT here: a wasm loop cannot be interrupted from inside, so runner.ts kills the worker.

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
  write: ["SELECT", "WITH", "CREATE", "INSERT", "UPDATE", "DELETE", "DROP", "ALTER", "PRAGMA"],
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
      : { code: "unknown-word", message: `SQL does not know the word ${first}. Check the spelling. A query starts with SELECT.` };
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

/** A SQLite error in the Archive's plain words. Unknown errors keep their text under a short lead. */
export function friendlyError(raw) {
  const text = String(raw?.message ?? raw);
  const rules = [
    [/no such table: (.+)/, (m) => `There is no table named ${m[1]}. Check the Tables panel for the names.`],
    [/no such column: (.+)/, (m) => `There is no column named ${m[1]} here. Check the Tables panel for the column names.`],
    [/ambiguous column name: (.+)/, (m) => `${m[1]} is in both tables. Write it with its table, such as patch.id.`],
    [/incomplete input/, () => "The query stops too early. Check for a missing word or a missing bracket."],
    [/unrecognized token: (.+)/, (m) => `SQL cannot read ${m[1]}. Check the quotes and the symbols.`],
    [/near "(.*)": syntax error/, (m) => `SQL stopped at "${m[1]}". Check the words and commas just before it.`],
    [/syntax error/, () => "SQL cannot read this query. Check the words and commas."],
    [/misuse of aggregate function (\w+)\(\)/, (m) => `${m[1]} is a total, and a total cannot sit in WHERE. Put it in SELECT, with GROUP BY.`],
    [/misuse of aggregate/, () => "A total such as COUNT is used in the wrong place."],
    [/UNIQUE constraint failed: (.+)/, (m) => `${m[1]} must be different for every row, and this value is already used.`],
    [/NOT NULL constraint failed: (.+)/, (m) => `${m[1]} cannot be empty.`],
    [/FOREIGN KEY constraint failed/, () => "That row points at a row in another table that does not exist."],
    [/cannot store (\w+) value in (\w+) column (.+)/, (m) => `${m[3]} holds ${m[2]} values, and ${m[1]} does not fit.`],
    [/unknown datatype for (.+)/, (m) => `${m[1]} needs a type: INTEGER, REAL, TEXT or BLOB.`],
    [/database or disk is full|database is full/, () => "The Archive is full. Make a smaller query."],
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
 * | { name, kind: "unique", pool } | { name, kind: "ref", table, column }] }] }, in an order where a "ref" table comes after the
 * table it names. Same spec and seed give the same statements.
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
      rows.push(table.columns.map((column, c) => {
        switch (column.kind) {
          case "seq": return n;
          case "int": return between(rng, column.min, column.max);
          case "pick": return column.pool[between(rng, 0, column.pool.length - 1)];
          case "unique": {
            const pool = unusedPools[c];
            if (pool.length === 0) throw new Error(`the pool for ${table.name} ran out at row ${n}`);
            return pool.splice(between(rng, 0, pool.length - 1), 1)[0];
          }
          case "ref": {
            const source = made.get(column.table);
            if (source === undefined) throw new Error(`${table.name} refers to ${column.table}, which comes later`);
            return source[between(rng, 0, source.length - 1)][column.column];
          }
          default: throw new Error(`unknown column kind ${String(column.kind)}`);
        }
      }));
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
    if (left === 0) return { ok: false, code: "rows", message: "The number of rows is right, but some rows hold other values than the goal needs." };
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

function toRows(result) {
  if (result === undefined) return { columns: [], rows: [] };
  return { columns: result.columns, rows: result.values };
}

/** Builds a fresh :memory: database from setup statements: foreign keys ON, a page cap, STRICT tables. */
export function openDatabase(SQL, setup) {
  const db = new SQL.Database();
  db.run("PRAGMA foreign_keys = ON");
  db.exec(`PRAGMA max_page_count = ${LIMITS.maxPageCount}`);
  for (const statement of setup) db.run(addStrict(statement));
  return db;
}

/**
 * Runs player text on a database: guards, runs the one statement, returns { columns, rows } or { error }.
 * `mode` read takes exactly 1 statement; write runs them all and returns the last result.
 */
export function runText(db, text, mode) {
  if (text.length > LIMITS.maxQueryChars) return { error: { code: "too-long", message: `The query is longer than ${LIMITS.maxQueryChars} characters.` } };
  const statements = splitStatements(text);
  if (statements.length === 0) return { error: { code: "empty", message: "The box is empty. Write a query and press Run." } };
  if (mode === "read" && statements.length > 1) return { error: { code: "many", message: "Run 1 statement at a time here." } };
  let last = { columns: [], rows: [] };
  for (const statement of statements) {
    const blocked = guardStatement(statement, mode);
    if (blocked) return { error: blocked };
    try {
      const results = db.exec(addStrict(statement));
      if (results.length > 0) last = toRows(results[results.length - 1]);
    } catch (error) {
      return { error: { code: "sqlite", message: friendlyError(error) } };
    }
  }
  return last;
}

/**
 * One request from the page, run to completion (the runner kills it at 2 s). Kinds:
 * - run: { kind: "run", setup, query, mode } runs the text on one database and shows the result.
 * - grade: { kind: "grade", mode, setup (visible database statements), variants: [[statements] x3],
 *   reference, orderBy, query } runs reference and player on the visible database and each variant.
 * The reference is trusted content; only `query` is the player's.
 */
export function handleRequest(SQL, request) {
  const mode = request.mode ?? "read";
  if (request.kind === "run") {
    const db = openDatabase(SQL, request.setup);
    try {
      const result = runText(db, request.query, mode);
      if (result.error) return { ok: false, error: result.error };
      return { ok: true, columns: result.columns, rows: result.rows.slice(0, LIMITS.displayRows), rowCount: result.rows.length };
    } finally { db.close(); }
  }
  if (request.kind === "grade") {
    const cases = [{ name: "visible", setup: request.setup }, ...request.variants.map((setup, i) => ({ name: `variant ${i + 1}`, setup }))];
    let shown = null;
    let failure = null;
    let passed = 0;
    for (const [index, entry] of cases.entries()) {
      const db = openDatabase(SQL, entry.setup);
      try {
        const reference = runText(db, request.reference, "read");
        if (reference.error) throw new Error(`the reference failed on ${entry.name}: ${reference.error.message}`);
        const player = runText(db, request.query, mode);
        if (index === 0) shown = player.error ? null : { columns: player.columns, rows: player.rows.slice(0, LIMITS.displayRows), rowCount: player.rows.length };
        if (player.error) { failure ??= { case: entry.name, ...player.error }; continue; }
        const verdict = compareResults(reference, player, request.orderBy ?? []);
        if (verdict.ok) passed++;
        else failure ??= { case: entry.name, code: verdict.code, message: verdict.message };
      } finally { db.close(); }
    }
    if (failure && failure.case !== "visible") {
      failure.message = `It works on the Archive's copy but not on another copy of the data. ${failure.message} Check that no value is typed in by hand.`;
    }
    return { ok: true, passed: passed === cases.length, cases: { passed, total: cases.length }, shown, failure };
  }
  throw new Error(`unknown request kind ${String(request.kind)}`);
}
