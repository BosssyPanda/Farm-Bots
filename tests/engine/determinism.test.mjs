// @vitest-environment node
// Verdict determinism across JVMs (M1 step 5a, build item 6; S4-Q6 as amended): the real farmbots.jar,
// started with the production flags, runs a real objective twice in two separate JVMs, the second with
// another default locale and time zone. The verdict bytes (the envelope from "verdict": up to ,"meta":,
// which holds the timing) must be identical: the seed comes from the run id, and checks read only
// engine-owned state, return values and operation counts.
// Fix round 1 item 4 (finding 14): harvest-til-done too, with a failure message that names a pumpkin. Its "i"
// is the letter a Turkish default locale lowercases differently, so a message that followed the host would differ.
// The JDK 17 tests run (and fail) when no JDK 17 is installed; ALLOW_NO_JDK=1 skips them instead.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildEngine } from "../../scripts/engine-build.mjs";
import { resolveJava17 } from "../../scripts/java-env.mjs";
import { PRODUCTION_FLAGS, jdk17Available } from "./production-flags.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OBJECTIVES_DIR = join(REPO_ROOT, "content", "islands", "home-farm", "objectives");
const OTHER_PLACE = ["-Duser.language=tr", "-Duser.country=TR", "-Duser.timezone=Asia/Kathmandu"];
const SLOW_TEST_MS = 120_000;
const scratch = mkdtempSync(join(tmpdir(), "farm-bots-determinism-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const runJdkTests = jdk17Available() || process.env.ALLOW_NO_JDK !== "1";

describe.runIf(runJdkTests)("verdict bytes across JVMs", () => {
  let jar;
  beforeAll(() => {
    jar = buildEngine({ outDir: join(scratch, "build") }).jar;
  }, 90_000);

  /** Runs the objective's program in a new JVM; returns the envelope's raw verdict bytes and the parsed verdict. */
  function runObjective(objective, program, runId, extraFlags) {
    const file = join(scratch, `${objective}-${program.replaceAll("/", "-")}-${runId}.json`);
    const content = readFileSync(join(OBJECTIVES_DIR, objective, program, "Strategy.java"), "utf8");
    const request = { v: 2, runId, mode: "run", objectiveId: objective, wrapper: "strategy-body", files: [{ name: "Strategy.java", content }], save: null };
    writeFileSync(file, JSON.stringify(request));
    const java = join(resolveJava17(), "bin", "java");
    const child = spawnSync(java, [...PRODUCTION_FLAGS, ...extraFlags, "-p", jar, "-m", "farmbots/farmbots.cli.Main", "run", file], {
      encoding: "utf8",
      timeout: 30_000,
    });
    expect(child.status, child.stderr).toBe(0);
    const start = child.stdout.indexOf('"verdict":');
    const end = child.stdout.indexOf(',"meta":');
    expect(start, child.stdout.slice(0, 300)).toBeGreaterThan(0);
    return { bytes: child.stdout.slice(start, end), verdict: JSON.parse(child.stdout).verdict };
  }

  it("gives byte-identical verdict bytes for the reference in two JVMs, and the reference passes every case", () => {
    const first = runObjective("sweep-the-field", "solution", "determinism-run-1", []);
    const second = runObjective("sweep-the-field", "solution", "determinism-run-1", OTHER_PLACE);
    expect(second.bytes).toBe(first.bytes);
    expect(first.verdict.passed).toBe(true);
    expect(first.verdict.cases).toEqual({ passed: 20, total: 20 });
  }, SLOW_TEST_MS);

  it("gives byte-identical failure messages for a fake in two JVMs", () => {
    const first = runObjective("sweep-the-field", "fakes/dead-branch", "determinism-run-2", []);
    const second = runObjective("sweep-the-field", "fakes/dead-branch", "determinism-run-2", OTHER_PLACE);
    expect(second.bytes).toBe(first.bytes);
    const nested = first.verdict.checks.find((check) => check.id === "nested-loops-used");
    expect(nested.passed).toBe(false);
    expect(nested.message).toMatch(/^Loops not nested\. For the 3 by 2 field your code called drone\.plant 6 times, but none of those calls /);
  }, SLOW_TEST_MS);

  it("gives byte-identical messages that name a pumpkin, harvest-til-done's replant fake, in two JVMs", () => {
    // determinism-run-14: case 0's first crop past the gap is a pumpkin (found by drilling run ids 3 to 14).
    const first = runObjective("harvest-til-done", "fakes/replant", "determinism-run-14", []);
    const second = runObjective("harvest-til-done", "fakes/replant", "determinism-run-14", OTHER_PLACE);
    expect(second.bytes).toBe(first.bytes);
    const gap = first.verdict.checks.find((check) => check.id === "stopped-at-the-gap");
    expect(gap.passed).toBe(false);
    expect(gap.message).toContain("your code harvested the pumpkin on (2, 0), past the empty tile at (1, 0)");
  }, SLOW_TEST_MS);
});

describe.skipIf(runJdkTests)("verdict bytes across JVMs", () => {
  it("SKIPPED: no JDK 17 on this machine and ALLOW_NO_JDK=1", () => {});
});
