// @vitest-environment node
// The SQL format for tasks that change data (docs/content/sql.md): write mode and its end-state grader, the school
// type names, the cell and rows-changed questions, diagrams, a topic's own tables, the 8-row stage, and the A3.3.3 content.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { generateDatabase, guardStatement, handleRequest, openDatabase, runText, translateTypes } from "../../lib/runtimes/sql/core.mjs";
import { gradeRequest, loadSqlJs, renderSqlGenerated, sqlLintProblems, sqlVerify } from "../../scripts/content/sql.mjs";

// This file loads sql.js and builds databases: on this Mac a case needs more than the default 5 s.
vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });
const ROOT = new URL("../../", import.meta.url).pathname;
const ISLAND = "archive-tower";
const col = (name, kind, rest = {}) => ({ name, kind, ...rest });
/** 4 patches with unique names: small and without foreign keys, so a message test can delete any row. */
const tiny = {
  v: 1,
  visibleSeed: 1,
  variantPool: [2, 3, 4, 5, 6, 7, 8, 9],
  tables: [{
    name: "patch",
    ddl: "CREATE TABLE patch (id INTEGER PRIMARY KEY, name TEXT NOT NULL, acres INTEGER NOT NULL)",
    count: 4,
    columns: [col("id", "seq"), col("name", "unique", { pool: ["North Field", "Creek Bend", "Hill Top", "Low Meadow", "Orchard Row", "Mill Corner"] }), col("acres", "int", { min: 2, max: 20 })],
  }],
};
let SQL;
beforeAll(async () => { SQL = await loadSqlJs(ROOT); });

const grade = (reference, query, database = tiny, runSeed = 3) => handleRequest(SQL, gradeRequest(database, runSeed, reference, [], query, "write"));
const visibleDb = (database = tiny) => openDatabase(SQL, generateDatabase(database, database.visibleSeed));
const failureOf = (reference, query, database) => grade(reference, query, database).failure;

describe("write mode: the guard", () => {
  it("lets BEGIN, COMMIT, ROLLBACK, CREATE VIEW and DROP VIEW through, in write mode only", () => {
    for (const sql of ["BEGIN", "COMMIT", "ROLLBACK", "CREATE VIEW big AS SELECT name FROM patch", "DROP VIEW big"]) {
      expect(guardStatement(sql, "write")).toBeNull();
      expect(guardStatement(sql, "read")?.code).toBe("not-a-query");
    }
  });
  it("keeps refusing what it refused before", () => {
    for (const sql of ["ATTACH DATABASE 'x' AS x", "VACUUM", "PRAGMA foreign_keys = OFF", "SAVEPOINT a", "RELEASE a", "SELECT load_extension('x')", "REPLACE INTO patch VALUES (1, 'a', 1)"]) {
      expect(guardStatement(sql, "write")).not.toBeNull();
    }
  });
  it("runs a transaction: ROLLBACK undoes the change, COMMIT keeps it, and a stray COMMIT says so", () => {
    const db = visibleDb();
    const before = runText(db, "SELECT sum(acres) FROM patch", "write").rows[0][0];
    expect(runText(db, "BEGIN; UPDATE patch SET acres = 1; ROLLBACK", "write").error).toBeUndefined();
    expect(runText(db, "SELECT sum(acres) FROM patch", "write").rows[0][0]).toBe(before);
    expect(runText(db, "BEGIN; UPDATE patch SET acres = 1; COMMIT", "write").error).toBeUndefined();
    expect(runText(db, "SELECT sum(acres) FROM patch", "write").rows[0][0]).toBe(4);
    expect(runText(db, "COMMIT", "write").error?.message).toBe("There is no open BEGIN to end. Start a transaction with BEGIN first.");
    expect(runText(db, "BEGIN; BEGIN", "write").error?.message).toBe("A BEGIN is already open. End it with COMMIT or ROLLBACK first.");
    db.close();
  });
  it("creates and drops a view, and the view shows in the end state", () => {
    const reference = "CREATE VIEW big AS SELECT name FROM patch WHERE acres > 0";
    expect(grade(reference, reference).passed).toBe(true);
    expect(failureOf(reference, "CREATE VIEW big AS SELECT name FROM patch WHERE acres > 1000")?.message).toBe("The view big does not show the rows the goal needs.");
    expect(failureOf(reference, "CREATE VIEW big AS SELECT name, acres FROM patch WHERE acres > 0")?.message).toBe("The view big has other columns than the goal needs.");
    expect(failureOf("CREATE VIEW big AS SELECT name FROM patch", "SELECT 1")?.message).toBe("The view big is missing.");
    expect(failureOf("SELECT 1", reference)?.message).toBe("The goal does not ask for the view big.");
  });
});

describe("write mode: the end state is compared, and a failure says where", () => {
  const first = (database = tiny) => {
    const db = visibleDb(database);
    const row = runText(db, "SELECT id, name FROM patch ORDER BY id", "read").rows[0];
    db.close();
    return row;
  };
  it("passes the reference, the same changes in another form, and the same rows in any order", () => {
    const reference = "UPDATE patch SET acres = acres + 1 WHERE acres < 10";
    expect(grade(reference, reference).passed).toBe(true);
    expect(grade(reference, "UPDATE patch SET acres = 1 + acres\nWHERE 10 > acres;").passed).toBe(true);
    expect(grade("DELETE FROM patch WHERE acres < 10", "DELETE FROM patch WHERE acres < 10; DELETE FROM patch WHERE acres < 10").passed).toBe(true);
    expect(grade("UPDATE patch SET acres = 5", "DELETE FROM patch; INSERT INTO patch SELECT 1, 'x', 5 WHERE 0").passed).toBe(false);
  });
  it("runs the reference and the player on separate copies", () => {
    const g = grade("CREATE TABLE crop (id INTEGER PRIMARY KEY, name TEXT NOT NULL)", "CREATE TABLE crop (id INTEGER PRIMARY KEY, name TEXT NOT NULL)");
    expect(g.passed).toBe(true);
    expect(g.cases).toEqual({ passed: 4, total: 4 });
  });
  it("says a row is still there", () => {
    const [id, name] = first();
    const message = failureOf(`DELETE FROM patch WHERE id = ${id}`, "DELETE FROM patch WHERE id = 0")?.message;
    expect(message).toBe(`The table patch still has the row ${name}.`);
  });
  it("says a row is missing, and that a row is extra", () => {
    const [id, name] = first();
    expect(failureOf("SELECT 1", `DELETE FROM patch WHERE id = ${id}`)?.message).toBe(`The table patch is missing the row ${name}.`);
    expect(failureOf("SELECT 1", "INSERT INTO patch (name, acres) VALUES ('Pond Edge', 6)")?.message).toBe("The table patch has the extra row Pond Edge.");
  });
  it("says which value is wrong, in which row", () => {
    const [, name] = first();
    const message = failureOf("UPDATE patch SET acres = 99", "UPDATE patch SET acres = 98")?.message;
    expect(message).toMatch(new RegExp(`^In the table patch, the row .+ has acres 98, and the goal needs another value\\.$`));
    expect(name).toBeTruthy();
  });
  it("says what differs in a table's shape", () => {
    const ref = "CREATE TABLE crop (id INTEGER PRIMARY KEY, name TEXT NOT NULL, price REAL)";
    const cases = [
      ["SELECT 1", "The table crop is missing."],
      ["CREATE TABLE crop (id INTEGER PRIMARY KEY, name TEXT NOT NULL)", "The table crop is missing the column price."],
      ["CREATE TABLE crop (id INTEGER PRIMARY KEY, name TEXT NOT NULL, price REAL, extra TEXT)", "The table crop has the column extra, which the goal does not ask for."],
      ["CREATE TABLE crop (id INTEGER PRIMARY KEY, name TEXT NOT NULL, price TEXT)", "The column price in the table crop is TEXT, and the goal needs REAL."],
      ["CREATE TABLE crop (id INTEGER PRIMARY KEY, name TEXT, price REAL)", "The column name in the table crop should be NOT NULL."],
      ["CREATE TABLE crop (id INTEGER PRIMARY KEY, name TEXT NOT NULL, price REAL NOT NULL)", "The column price in the table crop should allow empty values."],
      ["CREATE TABLE crop (id INTEGER, name TEXT NOT NULL, price REAL)", "The column id in the table crop should be part of the primary key."],
      ["CREATE TABLE crop (id INTEGER, name TEXT NOT NULL, price REAL, PRIMARY KEY (id, name))", "The column name in the table crop should not be part of the primary key."],
    ];
    for (const [query, message] of cases) expect(failureOf(ref, query)?.message, query).toBe(message);
    expect(grade(ref, "create table crop (ID integer primary key, Name text not null, PRICE real)").passed).toBe(true);
  });
  it("says what differs in a foreign key", () => {
    const ref = "CREATE TABLE sale (id INTEGER PRIMARY KEY, patch_id INTEGER NOT NULL REFERENCES patch(id))";
    expect(grade(ref, "CREATE TABLE sale (id INTEGER PRIMARY KEY, patch_id INTEGER NOT NULL, FOREIGN KEY (patch_id) REFERENCES patch (id))").passed).toBe(true);
    expect(grade(ref, "CREATE TABLE sale (id INTEGER PRIMARY KEY, patch_id INTEGER NOT NULL REFERENCES patch)").passed).toBe(true);
    expect(failureOf(ref, "CREATE TABLE sale (id INTEGER PRIMARY KEY, patch_id INTEGER NOT NULL)")?.message).toBe("The column patch_id in the table sale should point at patch.id.");
    expect(failureOf("CREATE TABLE sale (id INTEGER PRIMARY KEY, patch_id INTEGER NOT NULL)", ref)?.message).toBe("The column patch_id in the table sale should not point at patch.");
  });
  it("compares the last SELECT when the reference ends with one", () => {
    const ref = "UPDATE patch SET acres = 7; SELECT name FROM patch ORDER BY name";
    expect(grade(ref, "UPDATE patch SET acres = 7; SELECT name FROM patch ORDER BY name").passed).toBe(true);
    expect(failureOf(ref, "UPDATE patch SET acres = 7")?.message).toBe("The last statement should be a SELECT that shows the result the goal asks for.");
    expect(failureOf(ref, "UPDATE patch SET acres = 7; SELECT name, acres FROM patch")?.message).toBe("The result has 2 columns, and the goal needs 1.");
    const ordered = handleRequest(SQL, gradeRequest(tiny, 3, ref, [{ col: 0, dir: "asc" }], "UPDATE patch SET acres = 7; SELECT name FROM patch ORDER BY name DESC", "write"));
    expect(ordered.failure.message).toBe("The rows are the right rows, but not in the order the goal asks for.");
    expect(grade("UPDATE patch SET acres = 7", "UPDATE patch SET acres = 7; SELECT 1").passed).toBe(true);
  });
  it("reports the player's own error, and returns the end state of the visible copy", () => {
    expect(failureOf("DELETE FROM patch", "DELETE FROM barn")?.message).toBe("There is no table named barn. Check the Tables panel for the names.");
    const g = grade("DELETE FROM patch WHERE acres < 10", "DELETE FROM patch WHERE acres < 10");
    expect(g.state.tables[0].name).toBe("patch");
    expect(g.state.tables[0].rowCount).toBe(g.state.tables[0].rows.length);
    expect(g.state.tables[0].columns[0]).toEqual({ name: "id", type: "INTEGER", notNull: true, primary: true });
  });
  it("says it is the other copy that fails when a value is typed in by hand", () => {
    const db = visibleDb();
    const [id] = runText(db, "SELECT id FROM patch WHERE acres = (SELECT max(acres) FROM patch)", "read").rows[0];
    db.close();
    const g = grade("DELETE FROM patch WHERE acres = (SELECT max(acres) FROM patch)", `DELETE FROM patch WHERE id = ${id}`);
    expect(g.passed).toBe(false);
    expect(g.failure.case).not.toBe("visible");
    expect(g.failure.message).toContain("another copy of the data");
  });
});

describe("school type names", () => {
  it("turns the 7 names into TEXT, REAL or INTEGER and says so", () => {
    const { statement, notes } = translateTypes("CREATE TABLE t (a VARCHAR(20), b CHAR(3), c DATE, d DECIMAL(6,2), e FLOAT, f BOOLEAN, g INT PRIMARY KEY)");
    expect(statement).toBe("CREATE TABLE t (a TEXT, b TEXT, c TEXT, d REAL, e REAL, f INTEGER, g INTEGER PRIMARY KEY)");
    expect(notes).toEqual([
      "VARCHAR(20) is stored as TEXT. The size is not checked.",
      "CHAR(3) is stored as TEXT. The size is not checked.",
      "DATE is stored as TEXT.",
      "DECIMAL(6,2) is stored as REAL. The size is not checked.",
      "FLOAT is stored as REAL.",
      "BOOLEAN is stored as INTEGER.",
      "INT is stored as INTEGER.",
    ]);
  });
  it("leaves everything else alone: other types, constraints, strings, other statements", () => {
    for (const sql of [
      "CREATE TABLE t (a INTEGER NOT NULL, b TEXT DEFAULT 'VARCHAR(5)', PRIMARY KEY (a))",
      "CREATE TABLE t (a DOUBLE PRECISION)",
      "SELECT 'CREATE TABLE t (a VARCHAR(5))'",
      "INSERT INTO t VALUES (1)",
    ]) expect(translateTypes(sql)).toEqual({ statement: sql, notes: [] });
    expect(translateTypes('CREATE TABLE t ("my col" VARCHAR(9) NOT NULL REFERENCES u(id))').statement).toBe('CREATE TABLE t ("my col" TEXT NOT NULL REFERENCES u(id))');
  });
  it("works in a real CREATE TABLE, the answer carries the notes, and a school INT key makes its own ids", () => {
    const run = handleRequest(SQL, { kind: "run", mode: "write", setup: generateDatabase(tiny, 1), query: "CREATE TABLE crop (id INT PRIMARY KEY, name VARCHAR(20) NOT NULL, price DECIMAL(6,2)); INSERT INTO crop (name, price) VALUES ('Corn', 1.5); SELECT id, name, price FROM crop" });
    expect(run.ok).toBe(true);
    expect(run.rows).toEqual([[1, "Corn", 1.5]]);
    expect(run.notes).toEqual(["INT is stored as INTEGER.", "VARCHAR(20) is stored as TEXT. The size is not checked.", "DECIMAL(6,2) is stored as REAL. The size is not checked."]);
    const crop = run.state.tables.find((t) => t.name === "crop");
    expect(crop.columns.map((c) => c.type)).toEqual(["INTEGER", "TEXT", "REAL"]);
  });
  it("a school-typed answer equals a STRICT-typed reference, and the grade carries the notes", () => {
    const g = grade("CREATE TABLE crop (id INTEGER PRIMARY KEY, name TEXT NOT NULL, price REAL)", "CREATE TABLE crop (id INT PRIMARY KEY, name VARCHAR(20) NOT NULL, price DECIMAL(6,2))");
    expect(g.passed).toBe(true);
    expect(g.notes).toEqual(["INT is stored as INTEGER.", "VARCHAR(20) is stored as TEXT. The size is not checked.", "DECIMAL(6,2) is stored as REAL. The size is not checked."]);
  });
  it("still refuses a type it does not know", () => {
    expect(failureOf("SELECT 1", "CREATE TABLE t (a BANANA)")?.message).toContain("INTEGER, REAL, TEXT or BLOB");
  });
});

describe("the stage shows at most 8 rows", () => {
  const island = JSON.parse(readFileSync(join(ROOT, "content/islands", ISLAND, "sql/database.json"), "utf8"));
  it("no table of the island's database has more than 8 rows on any seed", () => {
    for (const seed of [island.visibleSeed, ...island.variantPool, ...Array.from({ length: 300 }, (_, i) => i)]) {
      const statements = generateDatabase(island, seed);
      for (const table of island.tables) expect(statements.filter((s) => s.startsWith(`INSERT INTO ${table.name} `)).length).toBeLessThanOrEqual(8);
    }
  });
});

describe("the A3.3.3 content", () => {
  it("passes lint and verify, with a key for the browser-checked steps", async () => {
    expect(sqlLintProblems(ROOT, ISLAND)).toEqual([]);
    const result = await sqlVerify(ROOT, ISLAND);
    expect(result.problems).toEqual([]);
    expect(result.keys.steps["A3.3.3/predict"].answer).toBe(2);
    expect(result.keys.steps["A3.3.3/watch"].changes).toBe(1);
  }, 30_000);
  it("is generated with its mode and its diagram, and the topic has no tables of its own", () => {
    const generated = JSON.parse(renderSqlGenerated(ROOT, ISLAND));
    const concept = generated.concepts.find((c) => c.code === "A3.3.3");
    expect(concept.steps.map((s) => s.id)).toEqual(["watch", "predict", "tweak", "watch-2", "fill", "fix", "write"].map((k) => `A3.3.3/${k}`));
    expect(concept.steps.every((s) => s.mode === "write")).toBe(true);
    expect(concept.challenge.mode).toBe("write");
    expect(concept.challenge.diagram.lines).toEqual([{ from: "harvest.patch_id", to: "patch.id" }]);
    expect(concept.database).toBeNull();
    expect(generated.concepts.find((c) => c.code === "A3.3.2").steps.every((s) => s.mode === "read")).toBe(true);
  });
  it("every UPDATE and DELETE the walk shows has a WHERE, except the one the fix step starts from", () => {
    const dir = join(ROOT, "content/islands", ISLAND, "sql/A3.3.3");
    const files = ["steps/watch/query.sql", "steps/predict/query.sql", "steps/tweak/reference.sql", "steps/watch-2/query.sql", "steps/fix/reference.sql", "steps/write/reference.sql", "challenge/reference.sql"];
    const texts = files.map((file) => [file, readFileSync(join(dir, file), "utf8")]);
    const fill = JSON.parse(renderSqlGenerated(ROOT, ISLAND)).concepts.find((c) => c.code === "A3.3.3").steps.find((s) => s.kind === "fill");
    texts.push(["fill reference", fill.reference]);
    for (const [file, text] of texts) {
      for (const statement of text.split(";")) {
        if (/^\s*(UPDATE|DELETE)\b/i.test(statement)) expect(statement, file).toMatch(/\bWHERE\b/i);
      }
    }
    expect(readFileSync(join(dir, "steps/fix/scaffold.sql"), "utf8")).not.toMatch(/^\s*WHERE\b/im);
  });
});

describe("follow columns", () => {
  const spec = {
    v: 1,
    visibleSeed: 1,
    variantPool: [2, 3, 4, 5, 6, 7, 8, 9],
    tables: [{
      name: "sale",
      ddl: "CREATE TABLE sale (id INTEGER PRIMARY KEY, crop TEXT NOT NULL, price INTEGER NOT NULL)",
      count: [5, 7],
      columns: [col("id", "seq"), col("crop", "pick", { pool: ["Wheat", "Corn", "Carrot"] }), col("price", "follow", { column: "crop", map: { Wheat: 3, Corn: 4, Carrot: 2 } })],
    }],
  };
  it("a followed value agrees with the column it follows in every row of every seed", () => {
    const price = { Wheat: 3, Corn: 4, Carrot: 2 };
    for (let seed = 0; seed < 100; seed++) {
      const db = openDatabase(SQL, generateDatabase(spec, seed));
      const rows = runText(db, "SELECT crop, price FROM sale", "write").rows;
      db.close();
      expect(rows.length).toBeGreaterThan(0);
      for (const [crop, value] of rows) expect(value).toBe(price[crop]);
    }
  });
  it("a missing map value, or a column that comes later, stops generation", () => {
    const bad = (column) => ({ ...spec, tables: [{ ...spec.tables[0], columns: [spec.tables[0].columns[0], col("crop", "pick", { pool: ["Mud"] }), column] }] });
    expect(() => generateDatabase(bad(col("price", "follow", { column: "crop", map: { Wheat: 3 } })), 1)).toThrow(/no value for Mud/);
    expect(() => generateDatabase(bad(col("price", "follow", { column: "price", map: { Wheat: 3 } })), 1)).toThrow(/must come earlier/);
  });
});

describe("lint and verify refuse broken data content", { timeout: 60_000 }, () => {
  let copy;
  const concept = "sql/A3.3.3";
  beforeAll(() => {
    copy = mkdtempSync(join(tmpdir(), "sql-write-"));
    cpSync(join(ROOT, "content/islands", ISLAND), join(copy, "content/islands", ISLAND), { recursive: true });
  });
  afterAll(() => rmSync(copy, { recursive: true, force: true }));
  const edit = (rel, change, base = concept) => {
    const file = join(copy, "content/islands", ISLAND, base, rel);
    const before = readFileSync(file, "utf8");
    writeFileSync(file, change(before));
    return () => writeFileSync(file, before);
  };
  const lint = () => sqlLintProblems(copy, ISLAND).join("\n");

  it("lint: a table over 8 rows, a pool too small for its rows, and a ref to a later table", () => {
    const undo = edit("database.json", (t) => t.replace('"count": [6, 7]', '"count": [6, 9]').replace('"count": [5, 6]', '"count": [11, 12]'), "sql");
    const text = lint();
    expect(text).toContain("table harvest: count goes up to 9 rows, and the stage shows at most 8");
    expect(text).toContain("table patch: count goes up to 12 rows, and the stage shows at most 8");
    expect(text).toContain("table patch: the pool of name holds 10 values, and up to 12 rows need different ones");
    undo();
    const swap = edit("database.json", (t) => { const d = JSON.parse(t); d.tables.reverse(); return JSON.stringify(d); }, "sql");
    expect(lint()).toContain("table harvest: patch_id refers to patch, which must come earlier in tables");
    swap();
  });
  it("lint: a follow column needs an earlier column and a map entry for every value", () => {
    const undo = edit("database.json", (t) => t.replace('"Corn": 4,', "").replace('"column": "crop"', '"column": "bushels"'), "sql/A3.2.5");
    const text = lint();
    expect(text).toContain("A3.2.5/database.json: table sale: price follows bushels, which must be an earlier column of the same table");
    undo();
    const undo2 = edit("database.json", (t) => t.replace('"Corn": 4,', ""), "sql/A3.2.5");
    expect(lint()).toContain("A3.2.5/database.json: table sale: price has no map entry for Corn");
    undo2();
  });
  it("lint: a write statement in a read step, a bad mode, and a rows-changed question without write mode", () => {
    const undo1 = edit("steps/predict/step.json", (t) => t.replace('"mode": "write",', ""));
    const undo2 = edit("steps/tweak/step.json", (t) => t.replace('"mode": "write"', '"mode": "maybe"'));
    const text = lint();
    expect(text).toContain('A3.3.3/predict: a rows-changed question needs "mode": "write"');
    expect(text).toContain("A3.3.3/predict query.sql: Here a query starts with SELECT");
    expect(text).toContain('A3.3.3/tweak: mode must be "read" or "write"');
    undo1();
    undo2();
  });
  it("lint: question measures", () => {
    const undo1 = edit("steps/predict/step.json", (t) => t.replace('{ "kind": "rows-changed" }', '{ "kind": "cell", "row": -1, "col": 0 }'));
    expect(lint()).toContain("A3.3.3/predict: a cell measure needs row and col, whole numbers from 0");
    undo1();
    const undo2 = edit("steps/predict/step.json", (t) => t.replace('"rows-changed"', '"how-many"'));
    expect(lint()).toContain("A3.3.3/predict: measure.kind must be row-count, cell or rows-changed");
    undo2();
    const undo3 = edit("steps/predict/query.sql", () => "UPDATE harvest SET bushels = 1 WHERE crop = 'Corn';\nDELETE FROM harvest WHERE day > 25\n");
    expect(lint()).toContain("a rows-changed question needs a query.sql of exactly 1 INSERT, UPDATE or DELETE");
    undo3();
  });
  it("lint: a diagram that says something false", () => {
    const diagram = (change) => (t) => { const s = JSON.parse(t); change(s.diagram); return JSON.stringify(s); };
    const cases = [
      [(d) => { d.tables[0].columns[0].key = "foreign"; }, "diagram says patch.id has key foreign, and in the database it is primary"],
      [(d) => { delete d.tables[1].columns[1].key; }, "diagram says harvest.patch_id has key none, and in the database it is foreign"],
      [(d) => { d.tables[0].columns.push({ name: "owner" }); }, "diagram column patch.owner is not a column of the table"],
      [(d) => { d.tables.push({ name: "barn", columns: [{ name: "id" }] }); }, "diagram table barn is not a table of the database"],
      [(d) => { d.lines = []; }, "diagram is missing the line harvest.patch_id to patch.id"],
      [(d) => { d.lines.push({ from: "patch.id", to: "harvest.id" }); }, "diagram line patch.id to harvest.id is not a foreign key of the database"],
      [(d) => { d.lines[0].to = "patch.size"; }, "names a column the diagram does not show"],
      [(d) => { delete d.lines; }, 'diagram needs a "lines" list'],
    ];
    for (const [change, message] of cases) {
      const undo = edit("steps/watch/step.json", diagram(change));
      expect(lint(), message).toContain(message);
      undo();
    }
    const subset = edit("steps/watch/step.json", diagram((d) => { d.tables[1].columns = d.tables[1].columns.filter((c) => c.name !== "patch_id"); d.lines = []; }));
    expect(lint()).toBe("");
    subset();
  });
  it("verify: a cell question is answered by running the query", async () => {
    const undo = edit("steps/predict/step.json", (t) => {
      const s = JSON.parse(t);
      s.question.text = "What is the biggest Corn harvest after the change?";
      s.question.measure = { kind: "cell", row: 0, col: 0 };
      s.question.choices = [{ text: "1", value: 1, slip: "x" }, { text: "62", value: 62 }, { text: "42", value: 42, slip: "x" }, { text: "Corn", value: "Corn", slip: "x" }];
      return JSON.stringify(s);
    });
    const undoQuery = edit("steps/predict/query.sql", () => "UPDATE harvest SET bushels = bushels + 5 WHERE crop = 'Corn';\nSELECT max(bushels) FROM harvest WHERE crop = 'Corn'\n");
    const { problems, keys } = await sqlVerify(copy, ISLAND);
    expect(problems).toEqual([]);
    expect(keys.steps["A3.3.3/predict"].answer).toBe(62);
    const wrong = edit("steps/predict/step.json", (t) => t.replace('"value":62', '"value":63'));
    expect((await sqlVerify(copy, ISLAND)).problems.join("\n")).toContain("A3.3.3/predict: the real answer is 62, and 0 choices equal it");
    wrong();
    undoQuery();
    undo();
  });
  it("verify: a cell that is not in the result", async () => {
    const undo = edit("steps/predict/step.json", (t) => t.replace('{ "kind": "rows-changed" }', '{ "kind": "cell", "row": 4, "col": 0 }'));
    const undoQuery = edit("steps/predict/query.sql", () => "SELECT crop FROM harvest WHERE crop = 'Corn'\n");
    const undoMode = edit("steps/predict/step.json", (t) => t.replace('"mode": "write"', '"mode": "read"'));
    expect((await sqlVerify(copy, ISLAND)).problems.join("\n")).toContain("A3.3.3/predict: the result has no row 4 with a column 0");
    undoMode();
    undoQuery();
    undo();
  });
  it("verify: a reference that changes nothing, a starter that passes, a reference that ends with 9 rows", async () => {
    const undo1 = edit("steps/write/reference.sql", () => "DELETE FROM harvest\nWHERE day > 99\n");
    const undo2 = edit("challenge/starter.sql", () => readFileSync(join(ROOT, "content/islands", ISLAND, concept, "challenge/reference.sql"), "utf8"));
    const undo3 = edit("steps/fix/reference.sql", () => "UPDATE harvest\nSET bushels = 0\nWHERE crop = 'Wheat'\n");
    const { problems } = await sqlVerify(copy, ISLAND);
    const text = problems.join("\n");
    expect(text).toContain("A3.3.3/write: the reference changes nothing on seed");
    expect(text).toContain("A3.3.3/challenge: the starter passes and must fail");
    undo1();
    undo2();
    undo3();
    const big = edit("challenge/reference.sql", (t) => `${t.trim()};\nINSERT INTO harvest VALUES (50, 1, 'Corn', 1, 1), (51, 1, 'Corn', 1, 1)\n`);
    expect((await sqlVerify(copy, ISLAND)).problems.join("\n")).toMatch(/A3.3.3\/challenge: the table harvest ends with \d rows on seed \d+, and the stage shows at most 8/);
    big();
  });
  it("verify: a reference with the ids typed in passes every variant, and is refused", async () => {
    const undo = edit("steps/write/reference.sql", () => "DELETE FROM harvest\nWHERE id IN (3, 5)\n");
    const { problems } = await sqlVerify(copy, ISLAND);
    expect(problems.join("\n")).toContain("A3.3.3/write: the visible changes typed in by hand");
    undo();
  });
  it("verify: an INSERT with the values typed in is fine, because the goal gives the values", async () => {
    const { problems } = await sqlVerify(copy, ISLAND);
    expect(problems.filter((p) => p.includes("A3.3.3/watch") || p.includes("typed in by hand"))).toEqual([]);
  });
  it("verify: a filled statement with a wrong word fails, and a fill that accepts a word that breaks it is refused", async () => {
    const undo = edit("steps/fill/step.json", (t) => t.replace('"accepted": ["WHERE"]', '"accepted": ["WHERE", "AND"]'));
    expect((await sqlVerify(copy, ISLAND)).problems.join("\n")).toContain('A3.3.3/fill: blank 2 accepted "AND" should pass and does not');
    undo();
  });
  it("a topic's own database.json replaces the island's for that topic only", async () => {
    const own = JSON.parse(readFileSync(join(copy, "content/islands", ISLAND, "sql/database.json"), "utf8"));
    own.tables[1].count = 6;
    writeFileSync(join(copy, "content/islands", ISLAND, concept, "database.json"), JSON.stringify(own));
    const generated = JSON.parse(renderSqlGenerated(copy, ISLAND));
    expect(generated.concepts.find((c) => c.code === "A3.3.3").database.tables[1].count).toBe(6);
    expect(generated.concepts.find((c) => c.code === "A3.3.2").database).toBeNull();
    expect(sqlLintProblems(copy, ISLAND).join("\n")).toBe("");
    const { problems } = await sqlVerify(copy, ISLAND);
    expect(problems.join("\n")).toContain("A3.3.3/predict: the text says harvest has 7 rows, and the visible database has 6");
    expect(problems.some((p) => p.startsWith("A3.3.2/"))).toBe(false);
    own.tables[1].count = [6, 11];
    writeFileSync(join(copy, "content/islands", ISLAND, concept, "database.json"), JSON.stringify(own));
    expect(lint()).toContain("A3.3.3/database.json: table harvest: count goes up to 11 rows, and the stage shows at most 8");
    rmSync(join(copy, "content/islands", ISLAND, concept, "database.json"));
  });
});
