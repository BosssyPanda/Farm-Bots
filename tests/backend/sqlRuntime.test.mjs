// @vitest-environment node
// The SQL runtime (AGENTS.md §5.7): the statement guard and STRICT, friendly errors, result comparison, the grader on
// bad answers, the 2 s kill on a real worker, and the A3.3.2 content (lint, verify, keys, generated file).
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Worker } from "node:worker_threads";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  LIMITS, addStrict, compareResults, drawVariantSeeds, friendlyError, generateDatabase, guardStatement, handleRequest, openDatabase, runText, skeleton, splitStatements,
} from "../../lib/runtimes/sql/core.mjs";
import { createSqlRunner } from "../../lib/runtimes/sql/runner.ts";
import { gradeRequest, hardCodedCheat, loadSqlJs, renderSqlGenerated, sqlLintProblems, sqlVerify, readKeys } from "../../scripts/content/sql.mjs";

const ROOT = new URL("../../", import.meta.url).pathname;
const ISLAND = "archive-tower";
let SQL;
let database;
beforeAll(async () => {
  SQL = await loadSqlJs(ROOT);
  database = JSON.parse(readFileSync(join(ROOT, "content/islands", ISLAND, "sql/database.json"), "utf8"));
});

const visible = () => openDatabase(SQL, generateDatabase(database, database.visibleSeed));
const QUERY = `SELECT patch.name, harvest.bushels FROM harvest JOIN patch ON harvest.patch_id = patch.id WHERE harvest.crop = 'Corn' ORDER BY harvest.bushels DESC`;
const ORDER = [{ col: 1, dir: "desc" }];
const grade = (query, runSeed = 5) => handleRequest(SQL, gradeRequest(database, runSeed, QUERY, ORDER, query));

describe("the guard", () => {
  it.each([
    ["ATTACH DATABASE 'x.db' AS x", "ATTACH"],
    ["VACUUM", "VACUUM"],
    ["SELECT load_extension('x')", "LOAD_EXTENSION"],
    ["SELECT readfile('/etc/passwd')", "READFILE"],
    ["SELECT writefile('/tmp/a', 'x')", "WRITEFILE"],
    ["SELECT length(randomblob(1000000000))", "RANDOMBLOB"],
    ["SELECT zeroblob(1000000000)", "ZEROBLOB"],
  ])("refuses %s in every mode", (sql, word) => {
    for (const mode of ["read", "write"]) expect(guardStatement(sql, mode)?.message).toContain(word);
  });

  it("refuses a write PRAGMA and allows a read one", () => {
    expect(guardStatement("PRAGMA max_page_count = 999999", "write")?.code).toBe("pragma");
    expect(guardStatement("PRAGMA foreign_keys = OFF", "write")?.code).toBe("pragma");
    expect(guardStatement("PRAGMA writable_schema = 1", "write")?.code).toBe("pragma");
    expect(guardStatement("PRAGMA table_info(patch)", "write")).toBeNull();
    expect(guardStatement("PRAGMA table_info(patch)", "read")?.code).toBe("not-a-query");
  });

  it("lets only a query through in read mode", () => {
    for (const sql of ["DROP TABLE patch", "DELETE FROM patch", "INSERT INTO patch VALUES (1, 'a', 2)", "UPDATE patch SET acres = 1", "CREATE TABLE x (a INTEGER)"]) {
      expect(guardStatement(sql, "read")?.code).toBe("not-a-query");
    }
    expect(guardStatement("SELECT 1", "read")).toBeNull();
    expect(guardStatement("WITH a AS (SELECT 1) SELECT * FROM a", "read")).toBeNull();
  });

  it("looks only outside quotes and comments", () => {
    expect(guardStatement("SELECT 'ATTACH and VACUUM' AS note", "read")).toBeNull();
    expect(guardStatement('SELECT "vacuum" FROM (SELECT 1 AS "vacuum")', "read")).toBeNull();
    expect(guardStatement("SELECT 1 -- ATTACH\n", "read")).toBeNull();
    expect(guardStatement("SELECT /* VACUUM */ 1", "read")).toBeNull();
    expect(guardStatement("SELECT 1 /* x */ ; ATTACH x", "write")).not.toBeNull();
    expect(skeleton("SELECT 'a;b' -- c;d")).not.toContain(";");
  });

  it("splits at the semicolons outside quotes and runs 1 statement in read mode", () => {
    expect(splitStatements("SELECT 'a;b'; SELECT 2;;  ")).toEqual(["SELECT 'a;b'", "SELECT 2"]);
    const db = visible();
    expect(runText(db, "SELECT 1; SELECT 2", "read").error?.code).toBe("many");
    expect(runText(db, "   ", "read").error?.code).toBe("empty");
    expect(runText(db, "SELECT 1; DROP TABLE patch", "read").error).toBeDefined();
    expect(runText(db, "x".repeat(LIMITS.maxQueryChars + 1), "read").error?.code).toBe("too-long");
    db.close();
  });

  it("never touches the disk: ATTACH is refused and no file appears", () => {
    const db = visible();
    const file = join(tmpdir(), "sql-escape-test.db");
    expect(runText(db, `ATTACH DATABASE '${file}' AS evil`, "write").error?.code).toBe("forbidden-word");
    expect(existsSync(file)).toBe(false);
    db.close();
  });
});

describe("STRICT, foreign keys and the page cap", () => {
  it("appends STRICT, once", () => {
    expect(addStrict("CREATE TABLE t (a INTEGER)")).toBe("CREATE TABLE t (a INTEGER) STRICT");
    expect(addStrict("CREATE TABLE t (a INTEGER) STRICT")).toBe("CREATE TABLE t (a INTEGER) STRICT");
    expect(addStrict("CREATE TABLE t (a INTEGER) WITHOUT ROWID")).toBe("CREATE TABLE t (a INTEGER) WITHOUT ROWID, STRICT");
    expect(addStrict("SELECT 'CREATE TABLE x (a)'")).toBe("SELECT 'CREATE TABLE x (a)'");
  });

  it("enforces the column type and says so in plain words", () => {
    const db = openDatabase(SQL, []);
    expect(runText(db, "CREATE TABLE t (a INTEGER, b TEXT)", "write").error).toBeUndefined();
    expect(runText(db, "INSERT INTO t VALUES ('x', 'y')", "write").error?.message).toBe("t.a holds INTEGER values, and TEXT does not fit.");
    expect(runText(db, "CREATE TABLE u (a BANANA)", "write").error?.message).toContain("INTEGER, REAL, TEXT or BLOB");
    db.close();
  });

  it("has foreign keys on", () => {
    const db = visible();
    expect(runText(db, "INSERT INTO harvest VALUES (999, 4242, 'Corn', 1, 5)", "write").error?.message).toBe("That row points at a row in another table that does not exist.");
    db.close();
  });

  it("tells a failed DELETE or key change from a row that points nowhere", () => {
    const db = visible();
    const parent = Number(db.exec("SELECT patch_id FROM harvest LIMIT 1")[0].values[0][0]);
    const stays = "Another table still points at this row, so it has to stay.";
    expect(runText(db, `DELETE FROM patch WHERE id = ${parent}`, "write").error?.message).toBe(stays);
    expect(runText(db, `UPDATE patch SET id = 9999 WHERE id = ${parent}`, "write").error?.message).toBe(stays);
    const nowhere = "That row points at a row in another table that does not exist.";
    expect(runText(db, "UPDATE harvest SET patch_id = 4242", "write").error?.message).toBe(nowhere);
    expect(runText(db, "INSERT INTO harvest VALUES (999, 4242, 'Corn', 1, 5)", "write").error?.message).toBe(nowhere);
    expect(friendlyError(new Error("FOREIGN KEY constraint failed"))).toBe(nowhere);
    db.close();
  });

  it("stops a database that grows past the page cap", () => {
    const db = openDatabase(SQL, []);
    runText(db, "CREATE TABLE big (a TEXT)", "write");
    const result = runText(db, "WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 200000) INSERT INTO big SELECT printf('%0200d', i) FROM n", "write");
    expect(result.error?.message).toBe("The Archive is full. Make a smaller query.");
    db.close();
  });
});

describe("friendly errors", () => {
  const cases = [
    ["SELECT * FROM field", "There is no table named field. Check the Tables panel for the names."],
    ["SELECT acre FROM patch", "There is no column named acre here. If it is text, write 'acre'. If it is a column, check the Tables panel for its name."],
    ["SELECT id FROM patch JOIN harvest ON harvest.patch_id = patch.id", "id is in both tables. Write it with its table, such as patch.id."],
    ["SELECT name patch", "There is no column named name here. If it is text, write 'name'. If it is a column, check the Tables panel for its name."],
    ["SELEC name FROM patch", "SQL does not know the word SELEC. Check the spelling. A query starts with SELECT."],
    ["SELECT name FROM patch WHERE acres = = 3", 'SQL stopped at "=". Check the words and commas just before it.'],
    ["SELECT name FROM patch WHERE", "The query stops too early. Check for a missing word or a missing bracket."],
    ["SELECT name FROM patch WHERE COUNT(*) > 1", "COUNT is a total, and a total cannot sit in WHERE. Put it in SELECT, with GROUP BY."],
  ];
  it.each(cases)("%s", (sql, message) => {
    const db = visible();
    expect(runText(db, sql, "read").error?.message).toBe(message);
    db.close();
  });
  it("keeps the engine's words for an error it does not know", () => {
    expect(friendlyError(new Error("something odd"))).toBe("SQL says: something odd");
  });
});

describe("result comparison", () => {
  const table = (rows) => ({ columns: ["a", "b"], rows });
  it("ignores column names, not the count", () => {
    expect(compareResults(table([[1, 2]]), { columns: ["x", "y"], rows: [[1, 2]] }).ok).toBe(true);
    expect(compareResults(table([[1, 2]]), { columns: ["x"], rows: [[1]] }).code).toBe("columns");
  });
  it("reports row count and value differences", () => {
    expect(compareResults(table([[1, 2], [3, 4]]), table([[1, 2]])).code).toBe("row-count");
    expect(compareResults(table([[1, 2], [3, 4]]), table([[1, 2], [3, 5]])).code).toBe("rows");
    expect(compareResults(table([[1, 2], [1, 2]]), table([[1, 2], [3, 4]])).code).toBe("rows");
  });
  it("checks the order only on the listed columns, so ties may swap", () => {
    const expected = table([["x", 9], ["y", 5], ["z", 5]]);
    expect(compareResults(expected, table([["x", 9], ["z", 5], ["y", 5]]), [{ col: 1, dir: "desc" }]).ok).toBe(true);
    expect(compareResults(expected, table([["y", 5], ["x", 9], ["z", 5]]), [{ col: 1, dir: "desc" }]).code).toBe("order");
    expect(compareResults(expected, table([["y", 5], ["x", 9], ["z", 5]]), []).ok).toBe(true);
  });
  it("matches numbers by value", () => {
    expect(compareResults(table([[0.1 + 0.2, 1]]), table([[0.3, 1]])).ok).toBe(true);
  });
});

describe("the seeded database", () => {
  it("is the same for the same seed and different for another", () => {
    const a = generateDatabase(database, 12);
    expect(generateDatabase(database, 12)).toEqual(a);
    expect(generateDatabase(database, 13)).not.toEqual(a);
  });
  it("draws 3 different variant seeds from the pool, and a new draw for a new run seed", () => {
    const draw = drawVariantSeeds(database.variantPool, 77);
    expect(new Set(draw).size).toBe(3);
    expect(draw.every((s) => database.variantPool.includes(s))).toBe(true);
    expect(drawVariantSeeds(database.variantPool, 77)).toEqual(draw);
    const draws = new Set(Array.from({ length: 40 }, (_, i) => drawVariantSeeds(database.variantPool, i + 1).join()));
    expect(draws.size).toBeGreaterThan(10);
  });
});

describe("the grader on bad answers", () => {
  const passes = (query, seed) => {
    const g = grade(query, seed);
    return g.ok && g.passed;
  };
  it("passes the reference and answers that differ only in form", () => {
    expect(passes(QUERY)).toBe(true);
    expect(passes(QUERY.replaceAll(" ", "   ").toLowerCase().replace("'corn'", "'Corn'"))).toBe(true);
    expect(passes(`SELECT p.name AS patch, h.bushels AS total FROM patch p INNER JOIN harvest h ON h.patch_id = p.id WHERE h.crop = 'Corn' ORDER BY 2 DESC`)).toBe(true);
    expect(passes(`SELECT patch.name, harvest.bushels FROM patch, harvest WHERE patch.id = harvest.patch_id AND harvest.crop = 'Corn' ORDER BY harvest.bushels DESC`)).toBe(true);
  });
  it("passes tied rows in another order", () => {
    expect(passes(`${QUERY}, harvest.id DESC`)).toBe(true);
    expect(passes(`${QUERY}, harvest.id ASC`)).toBe(true);
  });
  it.each([
    ["no WHERE", `SELECT patch.name, harvest.bushels FROM harvest JOIN patch ON harvest.patch_id = patch.id ORDER BY harvest.bushels DESC`],
    ["no JOIN, patch ids", `SELECT harvest.patch_id, harvest.bushels FROM harvest WHERE harvest.crop = 'Corn' ORDER BY harvest.bushels DESC`],
    ["wrong crop", QUERY.replace("'Corn'", "'Wheat'")],
    ["ascending", QUERY.replace("DESC", "ASC")],
    ["no ORDER BY, the table order", QUERY.replace(" ORDER BY harvest.bushels DESC", "")],
    ["a join on the wrong columns", QUERY.replace("harvest.patch_id = patch.id", "harvest.id = patch.id")],
    ["a cross join", `SELECT patch.name, harvest.bushels FROM harvest, patch WHERE harvest.crop = 'Corn' ORDER BY harvest.bushels DESC`],
    ["an extra column", QUERY.replace("harvest.bushels FROM", "harvest.bushels, harvest.day FROM")],
    ["the starter", "SELECT name FROM patch"],
    ["SELECT *", "SELECT * FROM harvest"],
    ["a literal that is not a table", "SELECT 'North Field', 5"],
  ])("fails %s", (_name, query) => {
    expect(passes(query)).toBe(false);
  });
  it("fails a hard-coded copy of the visible answer, and says it is the other copy that fails", () => {
    const db = visible();
    const shown = runText(db, QUERY, "read");
    db.close();
    const g = grade(hardCodedCheat(shown));
    expect(g.passed).toBe(false);
    expect(g.failure.case).not.toBe("visible");
    expect(g.failure.message).toContain("another copy of the data");
    expect(g.cases.passed).toBe(1);
  });
  it("fails on a different draw of variants for every run seed, so the cheat never slips through by luck", () => {
    const db = visible();
    const cheat = hardCodedCheat(runText(db, QUERY, "read"));
    db.close();
    for (let seed = 1; seed <= 25; seed++) expect(passes(cheat, seed)).toBe(false);
  });
  it("reports a query error as the player's error, on the visible copy first", () => {
    const g = grade("SELECT nope FROM patch");
    expect(g.passed).toBe(false);
    expect(g.failure.message).toBe("There is no column named nope here. If it is text, write 'nope'. If it is a column, check the Tables panel for its name.");
    expect(g.shown).toBeNull();
  });
  it("shows the player's own result on the visible copy", () => {
    const g = grade(QUERY);
    expect(g.shown.columns).toEqual(["name", "bushels"]);
    expect(g.shown.rowCount).toBe(g.shown.rows.length);
  });
});

function nodeWorker() {
  const worker = new Worker(new URL("./fixtures/sqlNodeWorker.mjs", import.meta.url));
  const api = {
    onmessage: null,
    onerror: null,
    postMessage: (message) => worker.postMessage(message),
    terminate: () => worker.terminate(),
  };
  worker.on("message", (data) => api.onmessage?.({ data }));
  worker.on("error", (error) => api.onerror?.({ message: error.message }));
  return api;
}

describe("the runner and its 2 s limit", () => {
  let runner;
  afterAll(() => runner?.dispose());
  const runRequest = (query) => ({ kind: "run", mode: "read", setup: generateDatabase(database, database.visibleSeed), query });

  it("runs a query on a real worker", async () => {
    runner = createSqlRunner({ createWorker: nodeWorker, wasmUrl: "unused" });
    const result = await runner.run(runRequest("SELECT name FROM patch ORDER BY name"));
    expect(result.status).toBe("ok");
    expect(result.response.ok).toBe(true);
    expect(result.response.columns).toEqual(["name"]);
  }, 15_000);

  it("kills a query that never ends at 2 s, says so, and runs the next query on a fresh worker", async () => {
    const forever = "WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n) SELECT count(*) FROM n";
    const started = Date.now();
    const result = await runner.run(runRequest(forever));
    const took = Date.now() - started;
    expect(result.status).toBe("time_limit");
    expect(result.message).toContain("more than 2 seconds");
    expect(took).toBeGreaterThanOrEqual(1900);
    expect(took).toBeLessThan(3500);
    const after = await runner.run(runRequest("SELECT 1 AS one"));
    expect(after.status).toBe("ok");
    expect(after.response.rows).toEqual([[1]]);
  }, 20_000);

  it("takes requests one at a time, in order", async () => {
    const results = await Promise.all([1, 2, 3].map((n) => runner.run(runRequest(`SELECT ${n} AS n`))));
    expect(results.map((r) => r.response.rows[0][0])).toEqual([1, 2, 3]);
  }, 15_000);

  it("reports a worker that fails to start as an engine error, not as a result", async () => {
    const broken = createSqlRunner({
      createWorker: () => ({ onmessage: null, onerror: null, postMessage() { queueMicrotask(() => this.onerror?.({ message: "no wasm" })); }, terminate() {} }),
      wasmUrl: "x",
    });
    const result = await broken.run(runRequest("SELECT 1"));
    expect(result).toEqual({ status: "engine_error", message: "no wasm" });
  });
});

describe("the A3.3.2 content", () => {
  it("passes content:lint", () => {
    expect(sqlLintProblems(ROOT, ISLAND)).toEqual([]);
  });
  it("passes content:verify, and its answer keys equal the committed lock", async () => {
    const result = await sqlVerify(ROOT, ISLAND);
    expect(result.problems).toEqual([]);
    expect(result.keys).toEqual(readKeys(ROOT, ISLAND));
    expect(result.keys.steps["A3.3.2/predict"].answer).toBe(4);
  }, 30_000);
  it("renders the generated file the same way twice, with 7 steps in walk order (watch-2 before fill) and a challenge", () => {
    const text = renderSqlGenerated(ROOT, ISLAND);
    expect(renderSqlGenerated(ROOT, ISLAND)).toBe(text);
    const generated = JSON.parse(text);
    const concept = generated.concepts.find((c) => c.code === "A3.3.2");
    expect(concept.steps.map((s) => s.id)).toEqual(["watch", "predict", "tweak", "watch-2", "fill", "fix", "write"].map((k) => `A3.3.2/${k}`));
    expect(concept.challenge.id).toBe("harvest-report");
    expect(concept.steps[1].answer).toBe(4);
    expect(concept.steps[2].scaffold).not.toContain("<edit>");
  });
  it("names the table patch, never field", () => {
    const generated = JSON.parse(renderSqlGenerated(ROOT, ISLAND));
    expect(generated.database.tables.map((t) => t.name)).toEqual(["patch", "harvest"]);
    expect(JSON.stringify(generated.concepts.filter((c) => c.code === "A3.3.2"))).not.toMatch(/\bfield\b/i);
  });

  describe("lint and verify refuse broken content", { timeout: 60_000 }, () => {
    let copy;
    beforeAll(() => {
      copy = mkdtempSync(join(tmpdir(), "sql-content-"));
      cpSync(join(ROOT, "content/islands", ISLAND), join(copy, "content/islands", ISLAND), { recursive: true });
    });
    afterAll(() => rmSync(copy, { recursive: true, force: true }));
    const edit = (rel, change) => {
      const file = join(copy, "content/islands", ISLAND, "sql/A3.3.2", rel);
      const before = readFileSync(file, "utf8");
      writeFileSync(file, change(before));
      return () => writeFileSync(file, before);
    };
    it("lint: bugLines that do not match the real diff", () => {
      const undo = edit("steps/fix/step.json", (t) => t.replace('"bugLines": [3]', '"bugLines": [2]'));
      expect(sqlLintProblems(copy, ISLAND).join("\n")).toContain("bugLines is [2] but the real changed lines are [3]");
      undo();
    });
    it("lint: a tweak with no edit marker, and a goal that says I", () => {
      const undo1 = edit("steps/tweak/scaffold.sql", (t) => t.replace("/*<edit>*/", "").replace("/*</edit>*/", ""));
      const undo2 = edit("steps/write/step.json", (t) => t.replace("Write a query", "I want a query"));
      const text = sqlLintProblems(copy, ISLAND).join("\n");
      expect(text).toContain("A3.3.2/tweak: scaffold.sql and reference.sql each need exactly 1 edit marker pair");
      expect(text).toContain('A3.3.2/write: goal says "I"');
      undo1();
      undo2();
    });
    it("lint: a blank that is not 8 underscores", () => {
      const undo = edit("steps/write/step.json", (t) => t.replace("patch.________", "patch.____"));
      expect(sqlLintProblems(copy, ISLAND).join("\n")).toContain("blank that is not exactly 8 underscores");
      undo();
    });
    it("verify: a reference that returns no rows, a starter that passes, and a predict with 2 right choices", async () => {
      const undo1 = edit("steps/fix/reference.sql", (t) => t.replace("'Pumpkin'", "'Nothing'"));
      const undo2 = edit("steps/predict/step.json", (t) => t.replace('"value": 7', '"value": 4'));
      const undo3 = edit("challenge/starter.sql", () => readFileSync(join(ROOT, "content/islands", ISLAND, "sql/A3.3.2/challenge/reference.sql"), "utf8"));
      const { problems } = await sqlVerify(copy, ISLAND);
      const text = problems.join("\n");
      expect(text).toContain("A3.3.2/fix: the reference returns no rows");
      expect(text).toContain("A3.3.2/predict: the real answer is 4, and 2 choices equal it");
      expect(text).toContain("A3.3.2/challenge: the starter passes and must fail");
      undo1();
      undo2();
      undo3();
    });
  });
});
