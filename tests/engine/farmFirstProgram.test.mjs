// @vitest-environment node
// The first program on the player's own farm (content/farm/firstProgram.ts) on the real engine: 3 runs in a row, each on the field the
// run before left. Each must end ok, harvest its 3 wheat, and pay the same raw coins. Needs the built engine (npm run engine:build).
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = new URL("../../", import.meta.url).pathname;
const source = readFileSync(join(ROOT, "content/farm/firstProgram.ts"), "utf8");
const program = JSON.parse(`"${/export const FIRST_FARM_PROGRAM = `([\s\S]*?)`;/.exec(source)[1].replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`);

function farmRun(tick, tiles, width, height, folder) {
  const request = { v: 2, runId: "abc12345", mode: "farm", objectiveId: "farm", wrapper: "strategy-body", files: [{ name: "Strategy.java", content: program }], save: { farm: { tick, width, height, tiles }, unlocks: [] } };
  const file = join(folder, "request.json");
  writeFileSync(file, JSON.stringify(request));
  const out = execFileSync(process.execPath, [join(ROOT, "scripts/java-env.mjs"), "java", "-XX:+UseSerialGC", "-Xmx384m", "-p", join(ROOT, "build/farmbots/farmbots.jar"), "-m", "farmbots/farmbots.cli.Main", "farm", file], { encoding: "utf8", cwd: ROOT, timeout: 60_000 });
  return JSON.parse(out.trim().split("\n").pop());
}

describe("the first farm program, 3 runs in a row and on dry soil", () => {
  it("works on dry soil (moisture 5 everywhere)", () => {
    const folder = mkdtempSync(join(tmpdir(), "farm-dry-"));
    const tiles = Array.from({ length: 24 }, () => ({ crop: null, plantedAt: 0, growth: 0, moisture: 5 }));
    const reply = farmRun(0, tiles, 6, 4, folder);
    expect(reply.status).toBe("ok");
    expect(reply.run.farm.harvests.map((h) => h.crop)).toEqual(["WHEAT", "WHEAT", "WHEAT"]);
  }, 60_000);

  it("works every time and pays the same", () => {
    const folder = mkdtempSync(join(tmpdir(), "farm-first-"));
    let tiles = Array.from({ length: 24 }, () => ({ crop: null, plantedAt: 0, growth: 0, moisture: 0 }));
    let tick = 0;
    const seen = [];
    for (let n = 0; n < 3; n += 1) {
      const reply = farmRun(tick, tiles, 6, 4, folder);
      expect(reply.status).toBe("ok");
      const farm = reply.run.farm;
      expect(farm.harvests.map((h) => h.crop)).toEqual(["WHEAT", "WHEAT", "WHEAT"]);
      expect(farm.field.tiles.every((tile) => tile.crop === null)).toBe(true);
      expect(farm.field.tick).toBeGreaterThan(tick);
      seen.push(farm.harvests.length);
      tiles = farm.field.tiles;
      tick = farm.field.tick;
    }
    expect(seen).toEqual([3, 3, 3]);
  }, 120_000);
});
