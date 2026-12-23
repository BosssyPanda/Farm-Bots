// node scripts/autocorrect/check-repaired.mjs <jar> <file with CHK lines from TypoSet "wrong">
// Runs the step's own checks (drill for a step, run for a challenge) on each wrong program and on its repaired text:
// a repair must never make a wrong program pass. Capital-only changes are listed apart.
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const [jar, input] = process.argv.slice(2);
const home = spawnSync("/usr/libexec/java_home", ["-v", "17"], { encoding: "utf8" }).stdout.trim();
function run(c, files, n) {
  const dir = mkdtempSync(path.join(tmpdir(), "fb-chk-"));
  const req = path.join(dir, "request.json");
  const drill = c.kind !== "challenge";
  writeFileSync(req, JSON.stringify({ v: 2, runId: `chk-${n}`, mode: drill ? "drill" : "run", objectiveId: c.id, wrapper: c.wrapper, files, save: null }));
  const r = spawnSync(path.join(home, "bin/java"), ["-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-Xmx384m", "-p", jar, "-m", "farmbots/farmbots.cli.Main", drill ? "drill" : "run", req], { encoding: "utf8", timeout: 40000 });
  rmSync(dir, { recursive: true });
  try {
    const e = JSON.parse(r.stdout);
    return { status: e.status, passed: e.verdict?.passed === true };
  } catch {
    return { status: "no envelope", passed: false };
  }
}
const text = (files) => files.map((f) => f.content).join("\u0000");
let n = 0, bad = 0, capsOnly = 0, other = 0;
for (const line of readFileSync(input, "utf8").split("\n")) {
  if (!line.startsWith("CHK ")) continue;
  const c = JSON.parse(line.slice(4));
  n++;
  const before = run(c, c.wrong, n);
  const after = run(c, c.repaired, n + 100000);
  const caps = text(c.wrong).toLowerCase() === text(c.repaired).toLowerCase();
  if (after.passed && !before.passed) {
    if (caps) { capsOnly++; console.log(`CAPS-ONLY PASSES ${c.tag}`); } else { bad++; console.log(`PASSES BECAUSE OF REPAIR ${c.tag}`); }
  } else other++;
}
console.log(`checked ${n} repaired wrong programs: ${bad} pass because of a repair, ${capsOnly} pass with capitals only changed, ${other} do not pass`);
