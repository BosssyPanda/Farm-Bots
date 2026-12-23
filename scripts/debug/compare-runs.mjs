// node scripts/debug/compare-runs.mjs <jar> <island> [island...]
// A probe never changes what the program does: every objective's reference solution runs in run mode and in debug mode with
// the same run id; the replies must match byte for byte once the trace and the engine's own time are taken out.
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const [jar, ...islands] = process.argv.slice(2);
const home = spawnSync("/usr/libexec/java_home", ["-v", "17"], { encoding: "utf8" }).stdout.trim();
function run(mode, id, wrapper, files) {
  const dir = mkdtempSync(path.join(tmpdir(), "fb-dbg-"));
  const req = path.join(dir, "request.json");
  writeFileSync(req, JSON.stringify({ v: 2, runId: "compare-1", mode, objectiveId: id, wrapper, files, save: null }));
  const t = Date.now();
  const r = spawnSync(path.join(home, "bin/java"), ["-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-Xmx384m", "-p", jar, "-m", "farmbots/farmbots.cli.Main", mode, req], { encoding: "utf8", timeout: 60000 });
  rmSync(dir, { recursive: true });
  try { return { e: JSON.parse(r.stdout), ms: Date.now() - t }; } catch { return { e: null, ms: Date.now() - t, err: r.stderr.slice(0, 200) }; }
}
const strip = (e) => { const c = JSON.parse(JSON.stringify(e)); delete c.trace; delete c.meta; return JSON.stringify(c); };
let same = 0, differ = 0, noTrace = 0, steps = 0, ratio = [];
for (const island of islands) {
  const base = path.join("content/islands", island, "objectives");
  for (const id of readdirSync(base).sort()) {
    const dir = path.join(base, id);
    if (!existsSync(path.join(dir, "spec.json"))) continue;
    const spec = JSON.parse(readFileSync(path.join(dir, "spec.json"), "utf8"));
    const files = readdirSync(path.join(dir, "solution")).filter((f) => f.endsWith(".java")).sort().map((f) => ({ name: f, content: readFileSync(path.join(dir, "solution", f), "utf8") }));
    const a = run("run", id, spec.wrapper ?? "none", files);
    const b = run("debug", id, spec.wrapper ?? "none", files);
    if (!a.e || !b.e) { console.log("NO ENVELOPE", id, a.err ?? b.err); differ++; continue; }
    if (!b.e.trace) { noTrace++; console.log("NO TRACE", id); }
    else steps += b.e.trace.steps.length;
    if (strip(a.e) === strip(b.e)) same++; else { differ++; console.log("DIFFERS", id); }
    ratio.push([id, a.ms, b.ms]);
  }
}
console.log(`same ${same}, differ ${differ}, without trace ${noTrace}, trace steps ${steps}`);
const sum = ratio.reduce((x, r) => [x[0] + r[1], x[1] + r[2]], [0, 0]);
console.log(`wall time (JVM start included): run ${sum[0]} ms, debug ${sum[1]} ms, ratio ${(sum[1] / sum[0]).toFixed(2)}`);
