// @vitest-environment node
// scripts/engine-test.mjs (M1 step 2): compiles engine/test/** against farmbots.jar with test-only
// --add-exports, runs farmbots.test.AllTests and exits 1 on any FAIL; with --coverage it runs under
// JaCoCo and enforces 80% line coverage on farmbots.core, farmbots.verify, farmbots.cli and farmbots.harness
// (blueprint D6; the harness package arrived in M1 step 4).
// The JDK 17 tests run (and fail) when no JDK 17 is installed; ALLOW_NO_JDK=1 skips them instead.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { COVERAGE_PACKAGES, COVERAGE_TARGET, checkCoverage, engineTest, lineCoverage, summarizeRun } from "../../scripts/engine-test.mjs";
import { resolveJava17 } from "../../scripts/java-env.mjs";

const scratch = mkdtempSync(join(tmpdir(), "farm-bots-engine-test-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

function jdk17Available() {
  try {
    resolveJava17();
    return true;
  } catch {
    return false;
  }
}

const runJdkTests = jdk17Available() || process.env.ALLOW_NO_JDK !== "1";

const CSV = [
  "GROUP,PACKAGE,CLASS,INSTRUCTION_MISSED,INSTRUCTION_COVERED,BRANCH_MISSED,BRANCH_COVERED,LINE_MISSED,LINE_COVERED,COMPLEXITY_MISSED,COMPLEXITY_COVERED,METHOD_MISSED,METHOD_COVERED",
  "engine,farmbots.core,Budget,0,40,0,6,0,12,0,8,0,5",
  "engine,farmbots.core,Watchdog,10,30,2,2,4,8,2,3,1,3",
  "engine,farmbots.cli,Main,30,10,4,0,9,3,4,1,2,1",
  "engine,farmbots.verify,PlayerCompiler,5,95,1,9,1,19,1,9,0,6",
  "engine,farmbots.harness,Harness,2,98,0,10,1,9,0,9,0,5",
].join("\n");

describe("lineCoverage", () => {
  it("sums JaCoCo CSV line counters per package", () => {
    expect(lineCoverage(CSV)).toEqual({
      "farmbots.core": { missed: 4, covered: 20, ratio: 20 / 24 },
      "farmbots.cli": { missed: 9, covered: 3, ratio: 3 / 12 },
      "farmbots.verify": { missed: 1, covered: 19, ratio: 19 / 20 },
      "farmbots.harness": { missed: 1, covered: 9, ratio: 9 / 10 },
    });
  });

  it("refuses a CSV without the JaCoCo header", () => {
    expect(() => lineCoverage("a,b,c\n1,2,3")).toThrow(/LINE_COVERED/);
  });
});

describe("checkCoverage", () => {
  it("targets 80% on farmbots.core, farmbots.verify, farmbots.cli and farmbots.harness", () => {
    expect(COVERAGE_TARGET).toBe(0.8);
    expect(COVERAGE_PACKAGES).toEqual(["farmbots.core", "farmbots.verify", "farmbots.cli", "farmbots.harness"]);
  });

  it("names every package below the target and every package with no data", () => {
    const coverage = lineCoverage(CSV);
    expect(checkCoverage(coverage)).toEqual(["farmbots.cli: 25.0% of lines covered, below 80%"]);
    expect(checkCoverage({ "farmbots.core": coverage["farmbots.core"] })).toEqual([
      "farmbots.verify: no coverage data",
      "farmbots.cli: no coverage data",
      "farmbots.harness: no coverage data",
    ]);
  });
});

describe("summarizeRun", () => {
  it("fails on a FAIL line even when the JVM exits 0, and on a run with no tests", () => {
    expect(summarizeRun({ status: 0, stdout: "PASS a\nPASS b\n" })).toEqual({ passed: 2, failed: 0, ok: true });
    expect(summarizeRun({ status: 0, stdout: "PASS a\nFAIL b: boom\n" })).toEqual({ passed: 1, failed: 1, ok: false });
    expect(summarizeRun({ status: 1, stdout: "PASS a\n" })).toEqual({ passed: 1, failed: 0, ok: false });
    expect(summarizeRun({ status: 0, stdout: "" })).toEqual({ passed: 0, failed: 0, ok: false });
  });
});

describe.runIf(runJdkTests)("engineTest with the pinned JDK 17", () => {
  /** A one-class test tree whose AllTests prints the given lines and exits with the given status. */
  function fixtureTests(name, lines, exitStatus) {
    const testRoot = join(scratch, name);
    mkdirSync(join(testRoot, "farmbots", "test"), { recursive: true });
    const prints = lines.map((line) => `        System.out.println(${JSON.stringify(line)});`).join("\n");
    writeFileSync(
      join(testRoot, "farmbots", "test", "AllTests.java"),
      `package farmbots.test;\n\npublic final class AllTests {\n    public static void main(String[] args) {\n${prints}\n        System.exit(${exitStatus});\n    }\n}\n`,
    );
    return testRoot;
  }

  it("returns 0 when every test passes", async () => {
    const testRoot = fixtureTests("passing", ["PASS fixture one", "PASS fixture two"], 0);
    const result = await engineTest({ testRoot, outDir: join(scratch, "out-pass"), stdio: "pipe" });
    expect(result.exitCode).toBe(0);
    expect(result.summary).toEqual({ passed: 2, failed: 0, ok: true });
  }, 120_000);

  it("returns 1 when a test fails", async () => {
    const testRoot = fixtureTests("failing", ["PASS fixture one", "FAIL fixture two: expected 1 but was 2"], 1);
    const result = await engineTest({ testRoot, outDir: join(scratch, "out-fail"), stdio: "pipe" });
    expect(result.exitCode).toBe(1);
    expect(result.summary.failed).toBe(1);
  }, 120_000);

  it("returns 1 when the tests do not compile", async () => {
    const testRoot = join(scratch, "broken");
    mkdirSync(join(testRoot, "farmbots", "test"), { recursive: true });
    writeFileSync(join(testRoot, "farmbots", "test", "AllTests.java"), "package farmbots.test;\nclass AllTests { int x = ; }\n");
    const result = await engineTest({ testRoot, outDir: join(scratch, "out-broken"), stdio: "pipe" });
    expect(result.exitCode).toBe(1);
    expect(result.error).toMatch(/javac/);
  }, 120_000);
});

describe.skipIf(runJdkTests)("engineTest with the pinned JDK 17", () => {
  it("SKIPPED: no JDK 17 on this machine and ALLOW_NO_JDK=1", () => {});
});
