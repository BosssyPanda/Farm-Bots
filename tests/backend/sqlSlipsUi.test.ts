// @vitest-environment node
// The slips sprint, the page side: no word nobody taught is offered by autocorrect, a query hidden behind -- is found for every
// statement word, and a challenge can ask for a word and a name together.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SQL_NOTE } from "../../components/screens/sql/copy";
import { codeInNote } from "../../lib/client/codeInNote";
import { planRepair, repairWord, sqlVocab } from "../../lib/ui/sqlRepair";
import { missingWord, type SqlIslandDef } from "../../lib/ui/sqlTask";

const island = JSON.parse(readFileSync(join(new URL("../../", import.meta.url).pathname, "lib/content/sql/archive-tower.generated.json"), "utf8")) as SqlIslandDef;
const vocab = sqlVocab(island.database, ["Show the name of every patch with more than 10 acres.", "-- Use 3 lines: SELECT, FROM and WHERE."]);

describe("autocorrect offers only words the lessons teach", () => {
  it("WHER becomes WHERE, and is not asked about against WHEN", () => {
    const plan = planRepair("SELECT name\nFROM patch\nWHER acres > 10", "read", vocab, "Query.sql");
    expect(plan.ask).toBeNull();
    expect(plan.variants[0]?.query).toBe("SELECT name\nFROM patch\nWHERE acres > 10");
  });
  it("a typed word near crop is not offered cross", () => {
    const decision = repairWord("crpp", vocab, "");
    expect(decision.kind === "ask" ? decision.options : []).not.toContain("cross");
    const plan = planRepair("SELECT crap FROM harvest", "read", vocab, "Query.sql");
    expect(JSON.stringify(plan)).not.toContain("cross");
  });
  it("a word that is known but never taught is left alone when typed", () => {
    expect(repairWord("when", vocab, "")).toEqual({ kind: "none" });
  });
});

describe("a query behind -- is found", () => {
  const start = "-- Count the rows of each crop.\n";
  it.each(["GROUP BY crop", "ORDER BY day", "ALTER TABLE crop_info DROP COLUMN crop_price", "DROP TABLE trial", "JOIN patch ON harvest.patch_id = patch.id", "SET price = 5", "VALUES (1, 2)"])("%s", (typed) => {
    expect(codeInNote(`${start}-- ${typed}`, start, SQL_NOTE)).toBe(2);
  });
  it("a plan in words is not a query", () => {
    for (const plan of ["group by name later", "order by biggest first", "select the rows of today", "from the patch table take the name", "then join both tables", "update it at the end of the day"]) expect(codeInNote(`${start}-- ${plan}`, start, SQL_NOTE), plan).toBeNull();
    for (const typed of ["SELECT name, acres FROM patch WHERE acres > 10;", "SELECT crop, COUNT(*) AS total", "FROM patch", "WHERE acres > 10", "ORDER BY acres DESC", "BEGIN;", "CREATE VIEW big AS SELECT name FROM patch"]) expect(codeInNote(`${start}-- ${typed}`, start, SQL_NOTE), typed).toBe(2);
  });
  it("a plain sentence is not code", () => {
    expect(codeInNote(`${start}-- the group is large and the order is short`, start, SQL_NOTE)).toBeNull();
  });
});

describe("a challenge may need a word and a name together", () => {
  const two = "CREATE VIEW harvest_report AS SELECT name FROM patch;\nCREATE VIEW patch_total AS\nSELECT name FROM\n  harvest_report";
  it("holds when the view is read, not when it is only made", () => {
    expect(missingWord("CREATE VIEW harvest_report AS SELECT name FROM patch;\nCREATE VIEW patch_total AS SELECT name FROM patch", ["FROM harvest_report"])).toBe("FROM harvest_report");
    expect(missingWord(two, ["FROM harvest_report"])).toBeNull();
    const made = 'CREATE VIEW IF NOT EXISTS "harvest_report" AS SELECT name FROM patch;\nCREATE VIEW patch_total AS SELECT patch.name FROM patch ';
    for (const read of ["JOIN harvest_report ON patch.name = harvest_report.name", 'JOIN "harvest_report" h ON patch.name = h.name', ", harvest_report", "JOIN main.harvest_report ON 1 = 1"]) expect(missingWord(made + read, ["FROM harvest_report"]), read).toBeNull();
    for (const none of ["", "; DROP VIEW harvest_report", "-- FROM harvest_report"]) expect(missingWord(made + none, ["FROM harvest_report"]), none).toBe("FROM harvest_report");
  });
});
