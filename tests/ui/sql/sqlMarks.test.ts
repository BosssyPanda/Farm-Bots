import { describe, expect, it } from "vitest";
import type { ScreenState } from "@/lib/runtimes/sql/core.mjs";
import { changedSheet, stageView, usedSheet } from "@/lib/ui/sqlMarks";
import { missingWord } from "@/lib/ui/sqlTask";

function table(name: string, rows: (string | number)[][]): ScreenState["tables"][number] {
  return { name, columns: [{ name: "id", type: "INTEGER", notNull: true, primary: true }, { name: "crop", type: "TEXT", notNull: false, primary: false }], foreignKeys: [], rows, rowCount: rows.length };
}
const state = (...tables: ScreenState["tables"]): ScreenState => ({ tables, views: [] });
const marks = (sheet: ReturnType<typeof changedSheet>, name: string): (string | null)[] => sheet.tables.find((t) => t.name === name)?.rows.map((r) => r.mark) ?? [];

describe("the Tables sheet marks what a run did", () => {
  const start = state(table("harvest", [[1, "Corn"], [2, "Wheat"], [3, "Carrot"]]));
  it("marks removed rows in place, changed rows by key, and added rows at the end", () => {
    const after = state(table("harvest", [[1, "Corn"], [2, "Rye"], [4, "Pumpkin"]]));
    const sheet = changedSheet(start, after);
    expect(marks(sheet, "harvest")).toEqual([null, "changed", "removed", "added"]);
    expect(sheet.tables[0]?.rows[1]?.changed).toEqual([1]);
    expect(sheet.marked).toBe(true);
  });
  it("shows a new table with every row added, and a dropped table with every row removed", () => {
    const added = changedSheet(start, state(table("harvest", [[1, "Corn"], [2, "Wheat"], [3, "Carrot"]]), table("shed", [[1, "Hoe"]])));
    expect(marks(added, "shed")).toEqual(["added"]);
    const dropped = changedSheet(start, state());
    expect(marks(dropped, "harvest")).toEqual(["removed", "removed", "removed"]);
    expect(dropped.tables[0]?.dropped).toBe(true);
  });
  it("marks nothing when nothing changed", () => {
    expect(changedSheet(start, start).marked).toBe(false);
  });
  it("marks the used rows by their position, and nothing when the engine cannot tell", () => {
    expect(marks(usedSheet(start, { harvest: [0, 2] }), "harvest")).toEqual(["used", null, "used"]);
    const unknown = usedSheet(start, null);
    expect(unknown.marked).toBe(false);
    expect(marks(unknown, "harvest")).toEqual([null, null, null]);
  });
  it("hands the island at most 8 rows a table, keeping the marked ones", () => {
    const many = state(table("harvest", Array.from({ length: 12 }, (_, i) => [i + 1, "Corn"])));
    const sheet = usedSheet(many, { harvest: [10] });
    const view = stageView(1, sheet.tables, "none");
    expect(view.tables[0]?.rows).toHaveLength(8);
    expect(view.tables[0]?.marks).toContain("used");
    expect(view.run).toBe(1);
  });

  it("asks for a word a challenge needs: comments and quotes do not count, small letters do", () => {
    expect(missingWord("BEGIN;\nUPDATE barn SET name = 'ROLLBACK';\n-- ROLLBACK\nCOMMIT;", ["ROLLBACK"])).toBe("ROLLBACK");
    // SQL reads rollback as ROLLBACK: a right answer in small letters is right (it was refused until 2026-12-24).
    expect(missingWord("begin;\nrollback;", ["ROLLBACK"])).toBeNull();
    expect(missingWord("BEGIN;\nUPDATE barn SET bushels = 1;\nROLLBACK;", ["ROLLBACK"])).toBeNull();
    expect(missingWord("anything", undefined)).toBeNull();
  });
});
