// LocalRunner (lib/runner/local.ts, M1 step 6) on this machine's real JDK 17 and a freshly built farmbots.jar:
// every engine status a run can reach, end to end through the runner's contract checks (parseEnvelope and the
// exit mapping). tests/api-run.test.ts covers the runner's own logic on a fake JDK.
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isPassingRunResponse } from "../../lib/runner/contract.ts";
import { runNote } from "../../lib/client/runNote.ts";
import { LocalRunner } from "../../lib/runner/local.ts";
import { buildEngine } from "../../scripts/engine-build.mjs";
import { jdk17Available } from "./production-flags.mjs";

const SLOW_TEST_MS = 60_000;
const BUILD_MS = 180_000;
const FREE_PLOT_START = { width: 12, height: 8, x: 0, y: 0, d: {}, shelf: null, ledger: null };

const scratch = mkdtempSync(join(tmpdir(), "farm-bots-engine-local-runner-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const runJdkTests = jdk17Available() || process.env.ALLOW_NO_JDK !== "1";

// Built from this file's path: Vite rewrites some `new URL(..., import.meta.url)` forms as asset URLs.
const HOME_FARM_OBJECTIVES = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "content", "islands", "home-farm", "objectives");

/** A home-farm objective's Strategy.java from its starter or solution folder. */
function objectiveSource(objectiveId, folder) {
  return readFileSync(join(HOME_FARM_OBJECTIVES, objectiveId, folder, "Strategy.java"), "utf8");
}

/** A valid v2 run request for a strategy body; `overrides` replace top-level fields. */
function request(body, overrides = {}) {
  return {
    v: 2,
    runId: "run-local-smoke",
    mode: "run",
    objectiveId: "free-plot",
    wrapper: "strategy-body",
    files: [{ name: "Strategy.java", content: body }],
    save: null,
    ...overrides,
  };
}

describe.runIf(runJdkTests)("LocalRunner on the real JDK 17 and farmbots.jar", () => {
  let runner;
  let engineHash;
  let tempRoot;

  beforeAll(() => {
    const build = buildEngine({ outDir: join(scratch, "build") });
    engineHash = build.engineHash;
    tempRoot = join(scratch, "runs");
    mkdirSync(tempRoot);
    runner = new LocalRunner({ jarPath: build.jar, tempRoot });
  }, BUILD_MS);

  it("runs harvest-til-done's reference: the visible field with frames, plus the hidden verdict, and it passes", async () => {
    const response = await runner.run(request(objectiveSource("harvest-til-done", "solution"), { objectiveId: "harvest-til-done" }));
    expect(response).toMatchObject({ v: 2, status: "ok", runId: "run-local-smoke", objectiveId: "harvest-til-done", diagnostics: [] });
    expect(response.meta.engineHash).toBe(engineHash);
    expect(isPassingRunResponse(response)).toBe(true);
    expect(response.verdict.cases).toEqual({ passed: 24, total: 24 });
    expect(Object.keys(response.run.start.d).length, "the visible field starts with ripe crops").toBeGreaterThan(0);
    expect(response.run.frames.map((frame) => frame.a)).toContain("harvest");
    expect(readdirSync(tempRoot), "the run folder is gone").toEqual([]);
  }, SLOW_TEST_MS);

  it("answers harvest-til-done's starter with ok and a failing verdict, which is not a pass", async () => {
    const response = await runner.run(request(objectiveSource("harvest-til-done", "starter"), { objectiveId: "harvest-til-done" }));
    expect(response.status).toBe("ok");
    expect(response.verdict.passed).toBe(false);
    expect(isPassingRunResponse(response)).toBe(false);
  }, SLOW_TEST_MS);

  it("answers a drill for a step the engine does not have with infra_error (no step exists in content/ yet)", async () => {
    const response = await runner.run(request("drone.moveEast();\n", { objectiveId: "Z9.9/tweak", mode: "drill" }));
    expect(response).toMatchObject({ status: "infra_error", run: null, verdict: null });
    expect(response.diagnostics[0].code).toBe("infra-request");
  }, SLOW_TEST_MS);

  it("runs a free-plot program from the empty 12 x 8 field, with output and no verdict", async () => {
    const response = await runner.run(request('drone.moveEast();\nSystem.out.println("hi");\n'));
    expect(response).toMatchObject({ status: "ok", objectiveId: "free-plot", verdict: null });
    expect(response.run.start).toEqual(FREE_PLOT_START);
    expect(response.run.frames.map((frame) => frame.a)).toEqual(["move", "end"]);
    expect(response.run.stdout).toBe("hi\n");
  }, SLOW_TEST_MS);

  it("answers javac's errors as compile_error in editor coordinates, a Gate refusal as gate_error, a throw as runtime_error", async () => {
    const compile = await runner.run(request("int x = ;\n"));
    expect(compile).toMatchObject({ status: "compile_error", run: null, verdict: null });
    expect(compile.diagnostics[0]).toMatchObject({ file: "Strategy.java", line: 1 });
    const gate = await runner.run(request("System.exit(0);\n"));
    expect(gate).toMatchObject({ status: "gate_error", run: null });
    expect(gate.diagnostics.length).toBeGreaterThan(0);
    const thrown = await runner.run(request("drone.moveNorth();\n"));
    expect(thrown.status).toBe("runtime_error");
    expect(thrown.run.runtimeError).toMatchObject({ type: "IllegalStateException", file: "Strategy.java", line: 1 });
  }, SLOW_TEST_MS);

  it("turns javac's common mistakes into one plain line at the player's line, and a missing run method into a line with no place (runNote)", async () => {
    const plain = (line, codeLine) => ({ kind: "not-yet", reason: "compile-error", line, file: codeLine === null ? null : "Strategy.java", codeLine });
    const noteOf = async (source, overrides) => runNote(await runner.run(request(source, overrides)));
    // A forgotten ; is repaired, run and told as a fix (owner, 2026-12-23, "Bossy fixes it"); what a repair would have to guess stays a line of help.
    const slip = await runner.run(request("drone.plant(Crop.WHEAT)\ndrone.moveEast();\n"));
    expect(runNote(slip)).toEqual({ kind: "ran" });
    expect(slip.fixes).toEqual([expect.objectContaining({ line: 1, from: "", to: ";" })]);
    expect(await noteOf("int y = (1 + 2;\n")).toEqual(plain("Line 1 is missing a )", 1));
    expect(await noteOf("drone.moveEst();\n")).toEqual(plain("Line 1 calls moveEst, which Java does not know. Check the spelling", 1));
    expect(await noteOf("int n = \"five\";\n")).toEqual(plain("Line 1 uses a String where an int is needed", 1));
    expect(await noteOf("int n = 2.5;\n")).toEqual(plain("Line 1 turns a double into an int and could lose part of it", 1));
    expect(await noteOf("drone.moveEast();\nString s = \"abc;\n")).toEqual(plain("Line 2 opens a \" but never closes it", 2));
    expect(await noteOf("int x;\nx++;\n")).toEqual(plain("Line 2 uses x before it has a value", 2));
    const opened = "public class Strategy {\n    public void run(Drone drone, Farm farm) {\n        drone.plant(Crop.WHEAT);\n    }\n";
    expect(await noteOf(`${opened}\n    private int count() {\n    }\n}\n`, { wrapper: "none" }))
      .toEqual(plain("The method that ends on line 7 must return a value", 7));
    // The last } is a slip too: repaired and run.
    const closed = await runner.run(request(opened, { wrapper: "none" }));
    expect(runNote(closed)).toEqual({ kind: "ran" });
    expect(closed.fixes).toEqual([expect.objectContaining({ from: "", to: "}" })]);
    const noRun = await runner.run(request("public class Strategy {\n    public void go(Drone drone, Farm farm) {\n    }\n}\n", { wrapper: "none" }));
    expect(noRun.diagnostics).toEqual([expect.objectContaining({ code: "entry-point", file: null, line: 0, col: 0, endLine: 0, endCol: 0 })]);
    expect(runNote(noRun)).toEqual(plain("The code needs public class Strategy with the method public void run(Drone drone, Farm farm)", null));
  }, SLOW_TEST_MS);

  it("maps the heap running out after the marker line (exit 3) to memory_limit", async () => {
    const body = "int[][] hog = new int[100000][];\nfor (int i = 0; i < hog.length; i++) {\n    hog[i] = new int[100000];\n}\n";
    const response = await runner.run(request(body));
    expect(response).toMatchObject({ status: "memory_limit", runId: "run-local-smoke", objectiveId: "free-plot", run: null, verdict: null });
    expect(response.diagnostics.map((diagnostic) => diagnostic.code)).toEqual(["memory-limit"]);
    expect(response.meta.engineHash).toBe(engineHash);
    expect(readdirSync(tempRoot), "the run folder is gone").toEqual([]);
  }, SLOW_TEST_MS);
});
