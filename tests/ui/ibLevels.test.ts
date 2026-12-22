/**
 * The SL or HL on the lesson sign's IB tag comes from fixtures/engine/first-pass/concepts.json (a FIXTURE: lib/ui/concepts.ts).
 * This holds all 112 codes of the fixture to the two written sources: docs/content/first-pass-coverage.md (its island headings
 * and its "(HL)" row marks) and content/ib/SOURCES.md (its totals, which still say 77: 44 and 33). A disagreement fails here, naming the codes.
 *
 * What the docs can and cannot say: every island but two names its levels in the heading ("13 HL") or marks each HL row. Harbor
 * Warehouse ("2 SL + 6 HL") and Clockwork Workshop ("5 SL + 5 HL") give only counts, so for those two the check is the count
 * per island, and the per-code split of those 8 and 10 codes rests on the fixture alone.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import conceptsJson from "@/fixtures/engine/first-pass/concepts.json";
import type { IbCode } from "@/fixtures/engine/first-pass/types";
import { getConcept } from "@/lib/ui/concepts";
import { islandLessons } from "@/lib/ui/islandLessons";

const HOME_FARM = await islandLessons("home-farm");
const ROOT = process.cwd();
const COVERAGE = readFileSync(join(ROOT, "docs/content/first-pass-coverage.md"), "utf8");
const SOURCES = readFileSync(join(ROOT, "content/ib/SOURCES.md"), "utf8");

interface DocIsland {
  readonly id: string;
  readonly spec: string;
  readonly rows: readonly { readonly code: string; readonly marked: boolean }[];
}

/** The "## Island (spec)" sections of the coverage doc and the code rows under each. */
function docIslands(): readonly DocIsland[] {
  const islands: { id: string; spec: string; rows: { code: string; marked: boolean }[] }[] = [];
  let open: (typeof islands)[number] | null = null;
  for (const line of COVERAGE.split("\n")) {
    const heading = /^## (.+?) \((\d{1,2}(?: HL|: \d+ SL \+ \d+ HL)?)\)$/.exec(line);
    if (heading !== null) {
      open = { id: (heading[1] ?? "").toLowerCase().replace(/ /g, "-"), spec: heading[2] ?? "", rows: [] };
      islands.push(open);
      continue;
    }
    if (line.startsWith("## ")) open = null;
    const row = /^\| ([AB]\d\.\d\.\d+) \|(.*)$/.exec(line);
    if (open !== null && row !== null) open.rows.push({ code: row[1] ?? "", marked: /\(HL\)/.test(row[2] ?? "") });
  }
  return islands;
}

/** The 35 theory topics that joined on 2026-12-22 (no lesson yet); SOURCES.md counts the other 77. */
const NEW_THEORY = new Set([
  "A1.1.1", "A1.1.2", "A1.1.3", "A1.1.4", "A1.1.5", "A1.1.6", "A1.1.7",
  "A1.3.1", "A1.3.2", "A1.3.4", "A1.3.5", "A1.4.1", "A2.4.1",
  "A1.1.9", "A2.1.1", "A2.1.2", "A2.1.3", "A2.1.4", "A2.1.5", "A2.2.1", "A2.2.2", "A2.2.3", "A2.2.4", "A2.3.1", "A2.3.2", "A2.3.3", "A2.3.4",
  "A3.4.1", "A3.4.2", "A3.4.3", "A3.4.4", "A4.1.1", "A4.1.2", "A4.4.1", "A4.4.2",
]);

const fixture = (conceptsJson as unknown as readonly { code: string; island: string; hl: boolean }[]);

describe("SL and HL of the 112 concepts (the lesson sign's IB tag)", () => {
  const islands = docIslands();

  it("the doc names the 9 islands and the same 112 codes as the fixture", () => {
    expect(islands.map((island) => island.id).sort()).toEqual([...new Set(fixture.map((entry) => entry.island))].sort());
    for (const island of islands) {
      expect(island.rows.map((row) => row.code).sort(), island.id).toEqual(fixture.filter((entry) => entry.island === island.id).map((entry) => entry.code).sort());
    }
    expect(fixture).toHaveLength(112);
  });

  it("every code the doc can place agrees with the fixture; the two count-only islands agree on their counts", () => {
    const disagree: string[] = [];
    for (const island of islands) {
      const counts = /^\d+: (\d+) SL \+ (\d+) HL$/.exec(island.spec);
      const allHl = /^\d+ HL$/.test(island.spec);
      const marked = island.rows.filter((row) => row.marked).length;
      const placed = counts === null || marked === Number(counts[2]);
      for (const row of island.rows) {
        const actual = getConcept(row.code as IbCode).hl;
        if (allHl && !actual) disagree.push(`${row.code}: doc says HL (island ${island.id}), fixture says SL`);
        else if (!allHl && counts === null && actual) disagree.push(`${row.code}: doc says SL (island ${island.id}), fixture says HL`);
        else if (counts !== null && placed && actual !== row.marked) disagree.push(`${row.code}: doc says ${row.marked ? "HL" : "SL"}, fixture says ${actual ? "HL" : "SL"}`);
      }
      if (counts !== null) {
        const hlCount = island.rows.filter((row) => getConcept(row.code as IbCode).hl).length;
        if (hlCount !== Number(counts[2]) || island.rows.length - hlCount !== Number(counts[1])) disagree.push(`${island.id}: doc says ${island.spec}, fixture has ${island.rows.length - hlCount} SL + ${hlCount} HL`);
      }
    }
    expect(disagree).toEqual([]);
  });

  it("the totals are 112 codes: 68 SL and HL, 44 HL only (content/ib/SOURCES.md still says 77: 44 and 33, the 35 theory topics are not counted there yet)", () => {
    const totals = /\| In scope for Farm Bots \| (\d+): (\d+) SL\+HL and (\d+) HL-only/.exec(SOURCES);
    expect(totals).not.toBeNull();
    const hl = fixture.filter((entry) => entry.hl).length;
    expect([fixture.length, fixture.length - hl, hl]).toEqual([112, 68, 44]);
    const first77 = fixture.filter((entry) => !NEW_THEORY.has(entry.code));
    const hl77 = first77.filter((entry) => entry.hl).length;
    expect([first77.length, first77.length - hl77, hl77]).toEqual([Number(totals?.[1]), Number(totals?.[2]), Number(totals?.[3])]);
  });

  it("the lessons carry the concept's level from the same fixture", () => {
    for (const [concept, lesson] of Object.entries(HOME_FARM)) expect(lesson.hl, concept).toBe(getConcept(concept as IbCode).hl);
    expect(Object.values(HOME_FARM).every((lesson) => !lesson.hl)).toBe(true);
  });
});
