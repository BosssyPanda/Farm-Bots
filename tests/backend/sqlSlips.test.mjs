// @vitest-environment node
// The natural slips of a beginner in the database tasks: each one gets the reason that names its cause (the slips sprint).
import { beforeAll, describe, expect, it, vi } from "vitest";
import { friendlyError, generateDatabase, handleRequest, openDatabase, runText, translateTypes } from "../../lib/runtimes/sql/core.mjs";
import { gradeRequest, loadSqlJs } from "../../scripts/content/sql.mjs";

vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });
const ROOT = new URL("../../", import.meta.url).pathname;
const col = (name, kind, rest = {}) => ({ name, kind, ...rest });
const tiny = {
  v: 1,
  visibleSeed: 1,
  variantPool: [2, 3, 4, 5, 6, 7, 8, 9],
  tables: [
    {
      name: "patch",
      ddl: "CREATE TABLE patch (id INTEGER PRIMARY KEY, name TEXT NOT NULL, acres INTEGER NOT NULL)",
      count: 4,
      columns: [col("id", "seq"), col("name", "unique", { pool: ["North Field", "Creek Bend", "Hill Top", "Low Meadow", "Orchard Row", "Mill Corner"] }), col("acres", "int", { min: 2, max: 20 })],
    },
    {
      name: "harvest",
      ddl: "CREATE TABLE harvest (id INTEGER PRIMARY KEY, patch_id INTEGER NOT NULL REFERENCES patch(id), crop TEXT NOT NULL, bushels INTEGER NOT NULL)",
      count: 6,
      columns: [col("id", "seq"), col("patch_id", "ref", { table: "patch", column: "id" }), col("crop", "pick", { pool: ["Wheat", "Corn", "Carrot"] }), col("bushels", "int", { min: 3, max: 60 })],
    },
  ],
};
let SQL;
beforeAll(async () => { SQL = await loadSqlJs(ROOT); });
const grade = (reference, query, mode = "write", orderBy = []) => handleRequest(SQL, gradeRequest(tiny, 3, reference, orderBy, query, mode));
const failureOf = (reference, query, mode, orderBy) => grade(reference, query, mode, orderBy).failure?.message;
const NO_COLUMN = (word) => `There is no column named ${word} here. If it is text, write '${word}'. If it is a column, check the Tables panel for its name.`;
const REF_VIEW = "CREATE VIEW big AS SELECT name, acres FROM patch WHERE acres > 6";

describe("a view with a mistake inside it", () => {
  it("names the cause instead of crashing the grader", () => {
    expect(failureOf(REF_VIEW, "CREATE VIEW big AS SELECT name, acre FROM patch WHERE acres > 6")).toBe(NO_COLUMN("acre"));
    expect(failureOf(REF_VIEW, "CREATE VIEW big AS SELECT name, acres FROM patch WHERE crop = Corn")).toBe(NO_COLUMN("crop"));
    expect(failureOf(REF_VIEW, "CREATE VIEW big AS SELECT name, acres FROM patches WHERE acres > 6")).toMatch(/^There is no table named patches/);
  });
  it("answers a plain Run in the same way", () => {
    const run = handleRequest(SQL, { kind: "run", mode: "write", setup: generateDatabase(tiny, 1), query: "CREATE VIEW big AS SELECT name, acre FROM patch" });
    expect(run.ok).toBe(false);
    expect(run.error.message).toBe(NO_COLUMN("acre"));
  });
  it("leaves a right view alone, however its name is written", () => {
    expect(grade(REF_VIEW, REF_VIEW).passed).toBe(true);
    for (const name of ['"big"', "[big]", "`big`", "main.big", 'main."big"', "BIG"]) expect(grade(REF_VIEW, REF_VIEW.replace("big", name)).passed, name).toBe(true);
    expect(failureOf(REF_VIEW, REF_VIEW.replace("big", '"big"').replace("acres FROM", "acre FROM"))).toBe(NO_COLUMN("acre"));
  });
});

describe("NOT NULL is not asked for", () => {
  it("a table written with or without NOT NULL passes alike", () => {
    const withIt = "CREATE TABLE helper (id INTEGER PRIMARY KEY, name TEXT NOT NULL, wage REAL NOT NULL)";
    const without = "CREATE TABLE helper (id INTEGER PRIMARY KEY, name TEXT, wage REAL)";
    expect(grade(without, withIt).passed).toBe(true);
    expect(grade(withIt, without).passed).toBe(true);
  });
});

describe("a job that is never ended", () => {
  const job = "UPDATE patch SET acres = acres - 1 WHERE id = 1; UPDATE patch SET acres = acres + 1 WHERE id = 2;";
  it("a BEGIN without COMMIT or ROLLBACK is refused", () => {
    expect(grade(`BEGIN; ${job} COMMIT;`, `BEGIN; ${job}`).passed).toBe(false);
    expect(failureOf(`BEGIN; ${job} COMMIT;`, `BEGIN; ${job}`)).toBe("A BEGIN is still open. End it with COMMIT or ROLLBACK.");
  });
  it("a job ended with COMMIT or ROLLBACK passes", () => {
    expect(grade(`BEGIN; ${job} COMMIT;`, `BEGIN; ${job} COMMIT;`).passed).toBe(true);
    expect(grade(`BEGIN; ${job} ROLLBACK;`, `BEGIN; ${job} ROLLBACK;`).passed).toBe(true);
  });
});

describe("the reasons of a refused answer", () => {
  it("says the columns are right when only their order differs (a view and a query)", () => {
    expect(failureOf(REF_VIEW, "CREATE VIEW big AS SELECT acres, name FROM patch WHERE acres > 6")).toBe("The view big has the right columns, but not in the order of the task.");
    const ref = "SELECT name, acres FROM patch";
    expect(failureOf(ref, "SELECT acres, name FROM patch", "read")).toBe("The columns are right, but not in the order of the task.");
    expect(failureOf(ref, "SELECT name, id FROM patch", "read")).toBe("The number of rows is right, but some rows hold other values than the goal needs.");
  });
  it("says a row that should stay was changed", () => {
    const ref = "UPDATE patch SET acres = 99 WHERE id = 1";
    const message = failureOf(ref, "UPDATE patch SET acres = 99");
    expect(message).toMatch(/^In the table patch, the row .+ must stay as it was, but your statement changed it\. Check the WHERE line\.$/);
  });
  it("says a view must be a view, and that a table must go", () => {
    expect(failureOf(REF_VIEW, "CREATE TABLE big AS SELECT name, acres FROM patch WHERE acres > 6")).toBe("big must be a view, not a table. Start with CREATE VIEW.");
    expect(failureOf("DROP TABLE harvest", "DELETE FROM harvest")).toBe("The table harvest must be gone, not only empty. DROP TABLE removes it.");
  });
  it("the other-copy reason has no Java advice", () => {
    const db = openDatabase(SQL, generateDatabase(tiny, tiny.visibleSeed));
    const ids = runText(db, "SELECT id FROM patch WHERE acres > 6", "read").rows.map((r) => r[0]);
    db.close();
    const message = failureOf("UPDATE patch SET acres = 1 WHERE acres > 6", `UPDATE patch SET acres = 1 WHERE id IN (${ids.join(", ")})`);
    expect(message).toContain("another copy of the data");
    expect(message).not.toContain(">=");
    expect(message).toContain("Do not type ids or values from this copy.");
  });
  it("names a missing FROM line", () => {
    expect(failureOf("SELECT name FROM patch", "SELECT name\nWHERE acres > 10", "read")).toBe("The query has no FROM line. Add FROM and the name of the table.");
  });
  it("names the table of a DROP COLUMN that has no such column", () => {
    expect(failureOf("ALTER TABLE patch DROP COLUMN acres", "ALTER TABLE patch DROP COLUMN price")).toBe("The table patch has no column named price, so it cannot be dropped.");
    expect(failureOf("ALTER TABLE patch DROP COLUMN acres", 'ALTER TABLE "patch" DROP COLUMN "price"')).toBe("The table patch has no column named price, so it cannot be dropped.");
  });
  it("says that a view still uses the column, not that the column is missing", () => {
    expect(failureOf("ALTER TABLE patch DROP COLUMN acres", "CREATE VIEW v AS SELECT acres FROM patch; ALTER TABLE patch DROP COLUMN acres")).toBe("The view v still uses the column acres, so the column has to stay.");
  });
  it("a column behind LIKE is no pattern", () => {
    expect(failureOf("SELECT name FROM patch", "SELECT crop FROM harvest WHERE crop LIKE harvest.patch_id AND ORDER BY crop", "read")).not.toContain("needs quotes");
  });
  it("says a LIKE pattern needs quotes", () => {
    const message = failureOf("SELECT name FROM patch WHERE name LIKE 'N%'\nORDER BY name", "SELECT name FROM patch WHERE name LIKE N%\nORDER BY name", "read");
    expect(message).toBe("The pattern N% needs quotes: 'N%'.");
  });
  it("friendlyError keeps the old line for other no-column errors", () => {
    expect(friendlyError(new Error("no such column: acre"), "SELECT acre FROM patch")).toBe(NO_COLUMN("acre"));
  });
});

describe("type names", () => {
  it("BOOL, BIGINT, DOUBLE and NUMERIC are stored like their school cousins", () => {
    const { statement } = translateTypes("CREATE TABLE t (a BOOL, b BIGINT, c DOUBLE, d NUMERIC)");
    expect(statement).toBe("CREATE TABLE t (a INTEGER, b INTEGER, c REAL, d REAL)");
  });
  it("an unknown type says what a type may be", () => {
    const db = openDatabase(SQL, generateDatabase(tiny, 1));
    expect(runText(db, "CREATE TABLE t (a BANANA)", "write").error.message).toBe('t.a: "BANANA" needs a type, such as INTEGER, REAL, TEXT or BOOLEAN.');
    db.close();
  });
});
