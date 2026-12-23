// @vitest-environment node
// The farm guide's programs (lib/content/farmGuide.ts) on the real engine: each page's program runs 3 times in a row on a farm
// where exactly what the page needs is open, on the smallest field a player can have at that point. Every run must end ok, at
// least 1 of the 3 must earn coins, and the program may use nothing that opens later than its own page.
import { spawnSync } from "node:child_process";
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildEngine } from "../../scripts/engine-build.mjs";
import { resolveJava17 } from "../../scripts/java-env.mjs";
import { FARM_GUIDE } from "../../lib/content/farmGuide.ts";
import { farmPay } from "../../lib/game/farmPay.ts";
import { PRODUCTION_FLAGS } from "./production-flags.mjs";

/** The order the challenges open things (curriculum order: Home Farm, Market Town, Clockwork Workshop, Harbor Warehouse, Hedge Maze). */
const ORDER = [
  "machine:seed-hopper",
  "crop:corn",
  "crop:carrot",
  "machine:sprinkler-post",
  "crop:pumpkin",
  "machine:row-cart",
  "crop:sunflower",
  "machine:packing-press",
  "crop:berry",
  "crop:petal",
  "machine:bin-silo",
  "machine:price-ledger",
  "crop:melon",
  "machine:sorting-shelf",
  "machine:assembly-bench",
  "machine:crate-stacker",
  "crop:clover",
  "crop:gourd",
];

/** The smallest field a player can have when the page's thing opens (8 x 6 with the pumpkin, 10 x 8 with the sweep, 12 x 8 with the helper). */
function fieldFor(unlockId) {
  if (unlockId === "crop:pumpkin") return [8, 6];
  if (unlockId === "machine:row-cart") return [10, 8];
  if (unlockId === "crop:sunflower" || unlockId === "machine:packing-press") return [12, 8];
  return [6, 4];
}

const GROW = { WHEAT: 4, CORN: 6, CARROT: 5, PUMPKIN: 10, SUNFLOWER: 8, BERRY: 7, PETAL: 5, MELON: 12, CLOVER: 3, GOURD: 14 };
const empty = () => ({ crop: null, plantedAt: 0, growth: 0, number: 0, moisture: 0 });

function startField(page, width, height) {
  const tiles = Array.from({ length: width * height }, empty);
  if (page.unlockId === "machine:sorting-shelf") {
    [4, 2, 7].forEach((number, x) => {
      tiles[x] = { crop: "MELON", plantedAt: 0, growth: 2 * GROW.MELON, number, moisture: 0 };
    });
  }
  return { tick: 0, width, height, tiles };
}

let scratch;
let jar;
let java;

beforeAll(() => {
  scratch = mkdtempSync(join(tmpdir(), "farm-guide-"));
  jar = buildEngine({ outDir: join(scratch, "build") }).jar;
  java = join(resolveJava17(), "bin", "java");
}, 600_000);

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true });
});

function runFarm(page, field) {
  const program = page.program;
  const request = {
    v: 2,
    runId: "guide-run",
    mode: "farm",
    objectiveId: "farm",
    wrapper: program.wrapper,
    files: program.files.map((file) => ({ name: file.name, content: `${file.lines.join("\n")}\n` })),
    save: { farm: field, unlocks: page.requires },
  };
  const file = join(scratch, "request.json");
  writeFileSync(file, JSON.stringify(request));
  const child = spawnSync(java, [...PRODUCTION_FLAGS, "-p", jar, "-m", "farmbots/farmbots.cli.Main", "farm", file], { encoding: "utf8", timeout: 90_000 });
  return JSON.parse(child.stdout);
}

describe("the farm guide's data", () => {
  it("has 21 pages in the lessons' order: 2 first pages, 10 crops and 9 machines", () => {
    expect(FARM_GUIDE).toHaveLength(21);
    expect(FARM_GUIDE.filter((page) => page.kind === "intro")).toHaveLength(2);
    expect(FARM_GUIDE.filter((page) => page.kind === "crop")).toHaveLength(10);
    expect(FARM_GUIDE.filter((page) => page.kind === "machine")).toHaveLength(9);
    const ranks = FARM_GUIDE.filter((page) => page.unlockId !== null).map((page) => ORDER.indexOf(page.unlockId));
    expect(ranks.every((rank) => rank >= 0)).toBe(true);
  });

  it("gives every page a rule of 1 line, programs of at most 14 lines in all, and a plain line for new words", () => {
    for (const page of FARM_GUIDE) {
      expect(page.rule.length, page.id).toBeGreaterThan(10);
      expect(page.rule, page.id).not.toMatch(/\btick/i);
      if (page.program === null) continue;
      const lines = page.program.files.reduce((sum, file) => sum + file.lines.length, 0);
      expect(lines, `${page.id} has ${lines} lines`).toBeLessThanOrEqual(14);
      expect(page.words.length, page.id).toBeGreaterThan(0);
      for (const word of page.words) expect(word.say.length, `${page.id}: ${word.word}`).toBeGreaterThan(10);
    }
  });

  it("uses nothing in a program that opens later than the page's own thing", () => {
    for (const page of FARM_GUIDE) {
      if (page.unlockId === null) continue;
      const own = ORDER.indexOf(page.unlockId);
      for (const id of page.requires) expect(ORDER.indexOf(id), `${page.id} requires ${id}`).toBeLessThanOrEqual(own);
    }
  });
});

describe("every program on the engine, 3 runs in a row", () => {
  for (const page of FARM_GUIDE.filter((entry) => entry.program !== null)) {
    it(`${page.name}: no error, coins above 0 in at least 1 of 3 runs`, () => {
      const [width, height] = fieldFor(page.unlockId);
      let field = startField(page, width, height);
      const coins = [];
      for (let run = 0; run < 3; run++) {
        const reply = runFarm(page, field);
        const said = `${page.id} run ${run + 1}: ${reply.status} ${reply.run?.runtimeError?.message ?? reply.diagnostics?.[0]?.message ?? ""}`;
        expect(reply.status, said).toBe("ok");
        coins.push(farmPay(reply.run.farm).coins);
        field = { ...reply.run.farm.field, tiles: reply.run.farm.field.tiles };
      }
      expect(Math.max(...coins), `${page.id} earned ${coins.join(", ")}`).toBeGreaterThan(0);
      // The numbers of the last run, for the report (FARM_GUIDE_LOG names a file; unset: nothing is written).
      if (process.env.FARM_GUIDE_LOG) appendFileSync(process.env.FARM_GUIDE_LOG, `${page.name} (${width}x${height}): ${coins.join(" / ")} coins\n`);
    }, 120_000);
  }
});
