// node scripts/debug/compare-farm.mjs <jar> [out-trace.json]
// Step by step on the own farm: a debug request with objectiveId "farm" and the save of the farm run just played gives the same
// frames, ticks and operations as the farm run, a trace, and no run.farm (a look back: the browser never saves or pays from it).
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const [jar, out] = process.argv.slice(2);
const home = spawnSync("/usr/libexec/java_home", ["-v", "17"], { encoding: "utf8" }).stdout.trim();
const tiles = Array.from({ length: 96 }, () => ({ crop: null, plantedAt: 0, growth: 0, moisture: 60 }));
const save = { farm: { tick: 0, width: 12, height: 8, tiles }, unlocks: ["crop:corn"] };
const program = [
  "int planted = 0;",
  "for (int y = 0; y < 8; y++) {",
  "    for (int x = 0; x < 12; x++) {",
  "        if (drone.scan().moisture() > 20) {",
  "            drone.plant(Crop.WHEAT);",
  "            planted++;",
  "        }",
  "        if (x < 11) {",
  "            drone.moveEast();",
  "        }",
  "    }",
  "    for (int back = 0; back < 11; back++) {",
  "        drone.moveWest();",
  "    }",
  "    if (y < 7) {",
  "        drone.moveSouth();",
  "    }",
  "}",
  "",
].join("\n");
function run(mode) {
  const dir = mkdtempSync(path.join(tmpdir(), "fb-farm-"));
  const req = path.join(dir, "request.json");
  writeFileSync(req, JSON.stringify({ v: 2, runId: "farm-compare-1", mode, objectiveId: "farm", wrapper: "strategy-body", files: [{ name: "Strategy.java", content: program }], save }));
  const t = Date.now();
  const r = spawnSync(path.join(home, "bin/java"), ["-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-Xmx384m", "-p", jar, "-m", "farmbots/farmbots.cli.Main", mode, req], { encoding: "utf8", timeout: 60000 });
  rmSync(dir, { recursive: true });
  const e = JSON.parse(r.stdout);
  return { e, text: r.stdout, ms: Date.now() - t };
}
const plain = run("farm");
const debug = run("debug");
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
console.log("status", plain.e.status, debug.e.status, "| ticks", plain.e.run.ticks, debug.e.run.ticks, "| frames", plain.e.run.frameCount, debug.e.run.frameCount);
console.log("frames equal:", same(plain.e.run.frames, debug.e.run.frames), "| ticks equal:", plain.e.run.ticks === debug.e.run.ticks, "| ops equal:", same(plain.e.run.ops, debug.e.run.ops));
console.log("farm member: plain", plain.e.run.farm !== undefined, "debug", debug.e.run.farm !== undefined, "| harvests in plain", plain.e.run.farm?.harvests?.length);
console.log("trace steps", debug.e.trace?.steps?.length, "more", debug.e.trace?.more, "| bytes", JSON.stringify(debug.e.trace).length, "| wall ms plain", plain.ms, "debug", debug.ms);
if (out) writeFileSync(out, debug.text);
