// @vitest-environment node
// The rows a read query used (lib/runtimes/sql/used.mjs): exact answers on a small database, null where it cannot be told, and, for every
// read query of the 14 database topics (references, step queries and challenge references, each on the topic's own visible database):
// it is known, the query gives the same result on a copy that keeps only the used rows, and, for plain select-join-where queries, deleting
// any one row changes the result exactly when that row is in `used`.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { generateDatabase, handleRequest, openDatabase, runText } from "../../lib/runtimes/sql/core.mjs";
import { usedRows } from "../../lib/runtimes/sql/used.mjs";
import { gradeRequest, loadSql, loadSqlJs } from "../../scripts/content/sql.mjs";

const ROOT = new URL("../../", import.meta.url).pathname;
let SQL;
beforeAll(async () => { SQL = await loadSqlJs(ROOT); });

const SMALL = [
  "CREATE TABLE patch (id INTEGER PRIMARY KEY, name TEXT NOT NULL, acres INTEGER NOT NULL)",
  "CREATE TABLE harvest (id INTEGER PRIMARY KEY, patch_id INTEGER NOT NULL REFERENCES patch(id), crop TEXT NOT NULL, day INTEGER NOT NULL, bushels INTEGER NOT NULL)",
  "INSERT INTO patch VALUES (1,'North',12),(2,'Creek',8),(3,'Hill',15),(4,'Low',6)",
  "INSERT INTO harvest VALUES (1,2,'Wheat',3,24),(2,1,'Corn',5,41),(3,3,'Carrot',6,18),(4,4,'Corn',8,27),(5,2,'Pumpkin',9,12),(6,3,'Corn',12,55),(7,1,'Potato',14,33)",
  "CREATE VIEW big AS SELECT crop, bushels, patch_id FROM harvest WHERE bushels > 30",
  "CREATE VIEW bigp AS SELECT patch.name AS pname, big.bushels AS b FROM big JOIN patch ON big.patch_id = patch.id",
  "CREATE VIEW tot AS SELECT patch_id, SUM(bushels) AS total FROM harvest GROUP BY patch_id",
];
const small = () => openDatabase(SQL, SMALL);
const used = (query) => usedRows(small(), query);

describe("used rows on a small database", () => {
  it.each([
    ["a filter", "SELECT crop FROM harvest WHERE crop = 'Corn'", { harvest: [1, 3, 5] }],
    ["a join and a filter", "SELECT patch.name, harvest.bushels FROM harvest JOIN patch ON harvest.patch_id = patch.id WHERE harvest.crop = 'Corn' ORDER BY harvest.bushels DESC", { harvest: [1, 3, 5], patch: [0, 2, 3] }],
    ["aliases and a comma join", "SELECT h.crop FROM harvest AS h, patch p WHERE h.patch_id = p.id AND p.acres > 10", { harvest: [1, 2, 5, 6], patch: [0, 2] }],
    ["a left join keeps the unmatched side out", "SELECT patch.name, harvest.crop FROM patch LEFT JOIN harvest ON harvest.patch_id = patch.id AND harvest.crop = 'Pumpkin'", { harvest: [4], patch: [0, 1, 2, 3] }],
    ["GROUP BY with HAVING", "SELECT patch_id, SUM(bushels) FROM harvest GROUP BY patch_id HAVING SUM(bushels) > 50", { harvest: [1, 2, 5, 6] }],
    ["an aggregate that finds no row", "SELECT COUNT(*) FROM harvest WHERE crop = 'Nothing'", { harvest: [] }],
    ["ORDER BY with LIMIT", "SELECT crop FROM harvest ORDER BY bushels DESC LIMIT 2", { harvest: [1, 5] }],
    ["ORDER BY with LIMIT and OFFSET", "SELECT crop FROM harvest ORDER BY bushels DESC LIMIT 2 OFFSET 1", { harvest: [1, 6] }],
    ["DISTINCT", "SELECT DISTINCT crop FROM harvest WHERE bushels > 20", { harvest: [0, 1, 3, 5, 6] }],
    ["an IN subquery", "SELECT name FROM patch WHERE id IN (SELECT patch_id FROM harvest WHERE crop = 'Corn')", { harvest: [1, 3, 5], patch: [0, 2, 3] }],
    ["a scalar subquery", "SELECT crop FROM harvest WHERE bushels > (SELECT AVG(bushels) FROM harvest)", { harvest: [0, 1, 2, 3, 4, 5, 6] }],
    ["UNION", "SELECT name FROM patch UNION SELECT crop FROM harvest WHERE bushels > 50", { harvest: [5], patch: [0, 1, 2, 3] }],
    ["WITH", "WITH c AS (SELECT * FROM harvest WHERE crop = 'Corn') SELECT patch.name, c.bushels FROM c JOIN patch ON c.patch_id = patch.id", { harvest: [1, 3, 5], patch: [0, 2, 3] }],
    ["a view", "SELECT * FROM big", { harvest: [1, 5, 6] }],
    ["a view of a view", "SELECT pname FROM bigp WHERE b > 40", { harvest: [1, 5], patch: [0, 2] }],
    ["a grouped view, filtered", "SELECT * FROM tot WHERE total > 40", { harvest: [1, 2, 5, 6] }],
    ["a grouped view joined", "SELECT patch.name, tot.total FROM patch JOIN tot ON tot.patch_id = patch.id WHERE tot.total > 50", { harvest: [1, 2, 5, 6], patch: [0, 2] }],
    ["NATURAL JOIN", "SELECT * FROM harvest NATURAL JOIN patch", { harvest: [0, 1, 2, 3], patch: [0, 1, 2, 3] }],
    ["a comment at the end", "SELECT crop FROM harvest ORDER BY bushels DESC LIMIT 1 -- the biggest", { harvest: [5] }],
    ["a query without a table", "SELECT 1 + 1", {}],
    ["the layout of a table", "SELECT name FROM pragma_table_info('patch')", {}],
    ["the list of tables", "SELECT name FROM sqlite_master WHERE type = 'table'", {}],
  ])("%s", (_name, query, expected) => {
    expect(used(query)).toEqual(expected);
  });

  it.each([
    ["a window function", "SELECT crop, ROW_NUMBER() OVER (ORDER BY bushels) FROM harvest"],
    ["INTERSECT", "SELECT name FROM patch INTERSECT SELECT crop FROM harvest"],
    ["EXCEPT", "SELECT name FROM patch EXCEPT SELECT crop FROM harvest"],
    ["a correlated subquery", "SELECT name FROM patch WHERE EXISTS (SELECT 1 FROM harvest WHERE harvest.patch_id = patch.id AND crop = 'Corn')"],
    ["a correlated subquery in the list", "SELECT name, (SELECT COUNT(*) FROM harvest WHERE harvest.patch_id = patch.id) FROM patch"],
    ["a tie at the LIMIT", "SELECT crop, day FROM harvest ORDER BY crop LIMIT 2"],
    ["LIMIT without ORDER BY", "SELECT crop FROM harvest LIMIT 2"],
    ["DISTINCT with LIMIT", "SELECT DISTINCT crop FROM harvest ORDER BY crop LIMIT 2"],
    ["a statement that is not a query", "DELETE FROM harvest"],
    ["2 statements", "SELECT 1; SELECT 2"],
    ["a query that fails", "SELECT nothing FROM harvest"],
  ])("is null for %s", (_name, query) => {
    expect(used(query)).toBeNull();
  });

  it("changes nothing in the database", () => {
    const db = small();
    const before = JSON.stringify(db.exec("SELECT * FROM harvest")[0].values);
    usedRows(db, "SELECT patch.name FROM patch JOIN harvest ON harvest.patch_id = patch.id GROUP BY patch.name");
    expect(JSON.stringify(db.exec("SELECT * FROM harvest")[0].values)).toBe(before);
    expect(db.exec("SELECT count(*) FROM sqlite_master")[0].values[0][0]).toBe(SMALL.filter((s) => /^CREATE/.test(s)).length);
  });

  it("numbers rows by their place in the table, not by id", () => {
    const db = openDatabase(SQL, ["CREATE TABLE t (id INTEGER PRIMARY KEY, v INTEGER)", "INSERT INTO t VALUES (10, 1), (20, 2), (30, 3)"]);
    expect(usedRows(db, "SELECT v FROM t WHERE v >= 2")).toEqual({ t: [1, 2] });
  });
});

describe("used rows in the answers of the runtime", () => {
  const spec = JSON.parse(readFileSync(join(ROOT, "content/islands/archive-tower/sql/database.json"), "utf8"));
  const setup = () => generateDatabase(spec, spec.visibleSeed);
  const QUERY = "SELECT patch.name, harvest.bushels FROM harvest JOIN patch ON harvest.patch_id = patch.id WHERE harvest.crop = 'Corn' ORDER BY harvest.bushels DESC";

  it("a read run carries them", () => {
    const answer = handleRequest(SQL, { kind: "run", setup: setup(), query: QUERY });
    expect(answer.ok).toBe(true);
    expect(answer.used.harvest.length).toBe(answer.rowCount);
    expect(Object.keys(answer.used).sort()).toEqual(["harvest", "patch"]);
  });

  it("a read grade carries them, from the visible database", () => {
    const answer = handleRequest(SQL, gradeRequest(spec, 5, QUERY, [{ col: 1, dir: "desc" }], QUERY));
    expect(answer.passed).toBe(true);
    expect(answer.used.harvest.length).toBe(answer.shown.rowCount);
  });

  it("a write run does not (the screen diffs the tables)", () => {
    const answer = handleRequest(SQL, { kind: "run", mode: "write", setup: setup(), query: "DELETE FROM harvest WHERE crop = 'Wheat'" });
    expect(answer.ok).toBe(true);
    expect("used" in answer).toBe(false);
  });
});

// ---- every read query of the 14 topics
const fill = (query, picks) => { let n = 0; return query.replace(/(?<![A-Za-z0-9])_{8}(?![A-Za-z0-9_])/g, () => picks[n++]); };
const topicQueries = () => {
  const island = loadSql(ROOT, "archive-tower");
  const out = [];
  for (const c of island.concepts) {
    const spec = c.database ?? island.database;
    const add = (id, query, mode) => { if (mode !== "write") out.push({ id, query: query.replace(/\/\*<\/?edit>\*\//g, ""), spec }); };
    for (const s of c.steps) {
      const f = s.files;
      if (s.kind === "fill") add(`${c.code}/fill`, fill(f["query.sql"], s.blanks.map((b) => b.accepted[0])), s.mode);
      else if (f["reference.sql"]) add(`${c.code}/${s.key}.reference`, f["reference.sql"], s.mode);
      else if (f["query.sql"]) add(`${c.code}/${s.key}.query`, f["query.sql"], s.mode);
      if (f["scaffold.sql"] && !/^\s*--/.test(f["scaffold.sql"])) add(`${c.code}/${s.key}.scaffold`, f["scaffold.sql"], s.mode);
    }
    if (c.challenge) add(`${c.code}/challenge.reference`, c.challenge.reference, c.challenge.mode);
  }
  return out;
};
const sameRows = (a, b) => JSON.stringify(a.rows.map((r) => JSON.stringify(r)).sort()) === JSON.stringify(b.rows.map((r) => JSON.stringify(r)).sort());
const without = (spec, keep) => {
  const db = openDatabase(SQL, generateDatabase(spec, spec.visibleSeed));
  db.run("PRAGMA foreign_keys = OFF");
  for (const [table, indexes] of Object.entries(keep)) {
    const ids = db.exec(`SELECT rowid FROM "${table}" ORDER BY rowid`)[0]?.values.map((r) => r[0]) ?? [];
    const gone = ids.filter((_, i) => !indexes.includes(i));
    if (gone.length > 0) db.run(`DELETE FROM "${table}" WHERE rowid IN (${gone.join(",")})`);
  }
  return db;
};

describe("used rows for every read query of the 14 topics", () => {
  const queries = topicQueries();

  it("finds the queries", () => {
    expect(queries.length).toBeGreaterThanOrEqual(40);
  });

  it("knows the used rows of every one of them", () => {
    const unknown = [];
    for (const { id, query, spec } of queries) {
      const db = openDatabase(SQL, generateDatabase(spec, spec.visibleSeed));
      if (runText(db, query, "read").error) continue; // a scaffold that is wrong on purpose
      if (usedRows(db, query) === null) unknown.push(id);
    }
    expect(unknown).toEqual([]);
  });

  it("gives the same result on a copy with only the used rows", () => {
    for (const { id, query, spec } of queries) {
      const db = openDatabase(SQL, generateDatabase(spec, spec.visibleSeed));
      const full = runText(db, query, "read");
      if (full.error) continue;
      const kept = runText(without(spec, usedRows(db, query)), query, "read");
      expect(sameRows(full, kept), id).toBe(true);
    }
  });

  it("marks exactly the rows whose removal changes a plain select-join-where query", () => {
    const plain = queries.filter((q) => !/\b(COUNT|SUM|AVG|MIN|MAX|GROUP|DISTINCT|LIMIT|UNION|pragma_|sqlite_)/i.test(q.query));
    expect(plain.length).toBeGreaterThanOrEqual(15);
    for (const { id, query, spec } of plain) {
      const db = openDatabase(SQL, generateDatabase(spec, spec.visibleSeed));
      const full = runText(db, query, "read");
      if (full.error) continue;
      const marked = usedRows(db, query);
      const counts = Object.fromEntries(Object.keys(marked).map((t) => [t, db.exec(`SELECT count(*) FROM "${t}"`)[0].values[0][0]]));
      for (const [table, count] of Object.entries(counts)) {
        const changing = [];
        for (let i = 0; i < count; i++) {
          const keep = Object.fromEntries(Object.entries(counts).map(([t, n]) => [t, t === table ? [...Array(n).keys()].filter((k) => k !== i) : [...Array(n).keys()]]));
          if (!sameRows(full, runText(without(spec, keep), query, "read"))) changing.push(i);
        }
        expect(marked[table], `${id} ${table}`).toEqual(changing);
      }
    }
  });
});
