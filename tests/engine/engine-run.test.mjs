// @vitest-environment node
// M1 step 2 acceptance (AGENTS.md §8 row 2): the real farmbots.jar, started the way the sandbox
// starts it (production JVM flags, `-m farmbots/farmbots.cli.Main run <request>`), with no
// --add-exports. Proves: engine mutators do not compile; catch (Exception) cannot swallow the budget
// stop; a tick-free loop ends as time_limit with partial frames within 6.5 s; a 50,000-frame attempt
// still yields a valid envelope of at most 2 MB; player output never reaches fd 1 (stderr carries only
// the player-code marker); the envelope is written exactly once; malformed requests give infra_error.
// The JDK 17 tests run (and fail) when no JDK 17 is installed; ALLOW_NO_JDK=1 skips them instead.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { cpus, loadavg, tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildEngine } from "../../scripts/engine-build.mjs";
import { loadContent } from "../../scripts/content/gen.mjs";
import { resolveJava17 } from "../../scripts/java-env.mjs";
// The sandbox's run flags; the "production flags" test below keeps them equal to AGENTS.md §5.2 step 3.
import { PLAYER_CODE_MARKER_LINE, PRODUCTION_FLAGS, jdk17Available } from "./production-flags.mjs";

const ENVELOPE_KEYS = ["v", "runId", "objectiveId", "status", "diagnostics", "run", "verdict", "meta"];
const RUN_KEYS = [
  "start",
  "frames",
  "frameCount",
  "framesTruncated",
  "ticks",
  "ops",
  "tickLimit",
  "stdout",
  "stdoutTruncated",
  "runtimeError",
  "watchNamesDropped",
  "call",
  "wrongTiles",
];
const MAX_ENVELOPE_BYTES = 2_000_000;
const MAX_STDOUT_BYTES = 16 * 1024;
const TIME_LIMIT_WALL_MS = 6_500;
const RUN_DEADLINE_MS = 6_000;

/**
 * Context for a wall-clock bound. The deadline paths finish in 6.0-6.4 s with the machine below its
 * core count; a load average above it can push a run past 6.5 s without an engine fault.
 */
function timingNote(result) {
  return `wall ${result.wallMs} ms; 1-min load ${loadavg()[0].toFixed(1)} on ${cpus().length} cores`;
}
const EXIT_OK = 0;
const EXIT_INFRA = 2;
const EXIT_OUT_OF_MEMORY = 3; // -XX:+ExitOnOutOfMemoryError
const SLOW_TEST_MS = 60_000;

const scratch = mkdtempSync(join(tmpdir(), "farm-bots-engine-run-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const runJdkTests = jdk17Available() || process.env.ALLOW_NO_JDK !== "1";

/** A valid v2 run request for a strategy body; `overrides` replace top-level fields. */
function request(body, overrides = {}) {
  return {
    v: 2,
    runId: "run-test-1",
    mode: "run",
    objectiveId: "free-plot",
    wrapper: "strategy-body",
    files: [{ name: "Strategy.java", content: body }],
    save: null,
    ...overrides,
  };
}

let requestCounter = 0;

/** The free plot's start keyframe (M1 step 6): 12 x 8, drone at (0, 0), no tiles, no shelf, no ledger. */
const FREE_PLOT_START = { width: 12, height: 8, x: 0, y: 0, d: {}, shelf: null, ledger: null };

function isEmptyTile(tile) {
  return tile.crop === "NONE" && tile.plantedAt === -1 && tile.moisture === 0;
}

/**
 * Replays a run part the way the browser does (contract v2): the start keyframe, then each frame in order. A
 * tile entry sets that tile (an empty state clears it), the drone goes to the frame's x and y, a swap reorders
 * the shelf, and the end frame (a keyframe) sets the shelf's final order. Returns the end state.
 */
function replay(start, frames) {
  const tiles = new Map(Object.entries(start.d));
  let shelf = start.shelf === null ? null : [...start.shelf];
  let at = { x: start.x, y: start.y };
  for (const frame of frames) {
    for (const [key, tile] of Object.entries(frame.d)) {
      if (isEmptyTile(tile)) {
        tiles.delete(key);
      } else {
        tiles.set(key, tile);
      }
    }
    at = { x: frame.x, y: frame.y };
    if (frame.a === "swap") {
      [shelf[frame.i], shelf[frame.j]] = [shelf[frame.j], shelf[frame.i]];
    }
    if (frame.a === "end") {
      shelf = frame.shelf === null ? null : [...frame.shelf];
    }
  }
  return { tiles: Object.fromEntries(tiles), ...at, shelf };
}

/** The replay oracle: the start, any prefix of the stored frames and the end frame give the full replay's end state. */
function expectReplayOracle(run) {
  const frames = run.frames;
  const end = frames[frames.length - 1];
  expect(end.a).toBe("end");
  const full = replay(run.start, frames);
  for (let kept = 0; kept < frames.length - 1; kept++) {
    expect(replay(run.start, [...frames.slice(0, kept), end]), `start + ${kept} frames + end`).toEqual(full);
  }
  return full;
}

describe("production flags", () => {
  it("equal the java command in AGENTS.md §5.2 step 3, so spec and tests cannot drift", () => {
    const agents = readFileSync(new URL("../../AGENTS.md", import.meta.url), "utf8");
    const section = agents.slice(agents.indexOf("### 5.2 "), agents.indexOf("### 5.3 "));
    const command = /^3\. Run `java ((?:-\S+ )+)-m farmbots\/farmbots\.cli\.Main <mode>`/m.exec(section);
    expect(command, "AGENTS.md §5.2 step 3 names the java command").not.toBeNull();
    expect(command[1].trim().split(/\s+/)).toEqual(PRODUCTION_FLAGS);
  });
});

describe.runIf(runJdkTests)("farmbots.jar run mode", () => {
  let jar;
  beforeAll(() => {
    jar = buildEngine({ outDir: join(scratch, "build") }).jar;
  }, 90_000);

  /**
   * Writes the request (an object, a string or raw bytes) to its own file and runs the engine on it.
   * Returns the exit code, raw stdout/stderr, wall time from spawn to exit, and the parsed envelope
   * when stdout holds exactly one JSON line.
   */
  function runEngine(payload, mode = "run") {
    const file = join(scratch, `request-${++requestCounter}.json`);
    const bytes = typeof payload === "object" && !(payload instanceof Uint8Array) ? JSON.stringify(payload) : payload;
    writeFileSync(file, bytes);
    return runEngineOnPath(file, mode);
  }

  function runEngineOnPath(file, mode = "run") {
    const java = join(resolveJava17(), "bin", "java");
    const started = performance.now();
    const child = spawnSync(java, [...PRODUCTION_FLAGS, "-p", jar, "-m", "farmbots/farmbots.cli.Main", mode, file], {
      encoding: "buffer",
      maxBuffer: 64 * 1024 * 1024,
      timeout: 30_000,
    });
    const wallMs = Math.round(performance.now() - started);
    const stdout = child.stdout.toString("utf8");
    return { code: child.status, signal: child.signal, stdout, stdoutBytes: child.stdout.length, stderr: child.stderr.toString("utf8"), wallMs };
  }

  /** stdout must be exactly one JSON document on one line: the envelope, written once. */
  function envelopeOf(result) {
    expect(result.stdout.endsWith("\n"), `stdout: ${result.stdout.slice(0, 300)} stderr: ${result.stderr}`).toBe(true);
    expect(result.stdout.indexOf("\n")).toBe(result.stdout.length - 1);
    return JSON.parse(result.stdout);
  }

  it("runs a strategy body and answers with envelope v2", () => {
    const result = runEngine(request("drone.moveEast();\ndrone.plant(Crop.WHEAT);\ndrone.watch(\"planted\", 1);\n"));
    expect(result.code, result.stderr).toBe(EXIT_OK);
    expect(result.stderr).toBe(PLAYER_CODE_MARKER_LINE);
    const envelope = envelopeOf(result);
    expect(Object.keys(envelope)).toEqual(ENVELOPE_KEYS);
    expect(envelope).toMatchObject({ v: 2, runId: "run-test-1", objectiveId: "free-plot", status: "ok", diagnostics: [], verdict: null });
    expect(Object.keys(envelope.run)).toEqual(RUN_KEYS);
    expect(envelope.run.start).toEqual(FREE_PLOT_START);
    expect(Object.keys(envelope.run.start)).toEqual(["width", "height", "x", "y", "d", "shelf", "ledger"]);
    expect(envelope.run).toMatchObject({ ticks: 3, tickLimit: 5_000, framesTruncated: false, runtimeError: null, watchNamesDropped: 0 });
    expect(envelope.run.frames.map((frame) => frame.a)).toEqual(["move", "plant", "end"]);
    expect(envelope.run.frameCount).toBe(3);
    expect(envelope.run.frames[0]).toEqual({ t: 1, a: "move", x: 1, y: 0, d: {}, w: {} });
    expect(envelope.run.frames[1]).toEqual({ t: 3, a: "plant", x: 1, y: 0, d: { "1,0": { crop: "WHEAT", plantedAt: 3, moisture: 0 } }, w: {} });
    expect(envelope.run.frames[2]).toMatchObject({ a: "end", x: 1, y: 0, w: { planted: 1 }, shelf: null });
    expect(Object.keys(envelope.run.frames[2])).toEqual(["t", "a", "x", "y", "d", "w", "shelf"]);
    expect(expectReplayOracle(envelope.run)).toEqual({ tiles: { "1,0": { crop: "WHEAT", plantedAt: 3, moisture: 0 } }, x: 1, y: 0, shelf: null });
    expect(envelope.meta.engineHash).toMatch(/^[0-9a-f]{16}$/);
    expect(Object.keys(envelope.meta)).toEqual(["engineHash", "elapsedMs", "frameBytes"]);
  }, SLOW_TEST_MS);

  describe("sealed module: engine mutators do not compile", () => {
    it("rejects farm.setSignal(...) as a compile error on the editor line", () => {
      const result = runEngine(request("int[] tokens = {1, 2, 3};\nfarm.setSignal(tokens);\n"));
      expect(result.code, result.stderr).toBe(EXIT_OK);
      const envelope = envelopeOf(result);
      expect(envelope.status).toBe("compile_error");
      expect(envelope.run).toBeNull();
      expect(envelope.diagnostics[0]).toMatchObject({ file: "Strategy.java", line: 2, col: 5 });
      expect(envelope.diagnostics[0].code).toMatch(/^compiler\.err\.cant\.resolve/);
      expect(envelope.diagnostics[0].message).toMatch(/setSignal/);
    }, SLOW_TEST_MS);

    it("rejects a cast to the engine's FarmWorld: package farmbots.core is not visible", () => {
      const result = runEngine(request("((farmbots.core.FarmWorld) farm).advance(10);\n"));
      const envelope = envelopeOf(result);
      expect(envelope.status).toBe("compile_error");
      expect(envelope.diagnostics[0]).toMatchObject({ code: "compiler.err.package.not.visible", line: 1 });
    }, SLOW_TEST_MS);

    it("rejects importing engine internals in a full source file", () => {
      const source = "import farmbots.core.Budget;\npublic class Strategy {\n    public void run(Drone drone, Farm farm) {\n    }\n}\n";
      const result = runEngine(request("", { wrapper: "none", files: [{ name: "Strategy.java", content: source }] }));
      const envelope = envelopeOf(result);
      expect(envelope.status).toBe("compile_error");
      expect(envelope.diagnostics[0]).toMatchObject({ code: "compiler.err.package.not.visible", file: "Strategy.java", line: 1 });
    }, SLOW_TEST_MS);
  });

  describe("catch (Exception) cannot swallow the budget stop", () => {
    it("ends a tick-spending loop at the 5,000-tick budget although every call is wrapped in catch (Exception)", () => {
      const body = [
        "while (true) {",
        "    try {",
        "        drone.moveEast();",
        "        drone.moveWest();",
        "    } catch (Exception e) {",
        "        System.out.println(\"swallowed \" + e);",
        "    }",
        "}",
      ].join("\n");
      const result = runEngine(request(body));
      const envelope = envelopeOf(result);
      expect(envelope.status, timingNote(result)).toBe("ok");
      expect(envelope.run.ticks).toBe(5_000);
      expect(envelope.run.stdout).not.toMatch(/swallowed/);
      expect(envelope.run.runtimeError).toBeNull();
    }, SLOW_TEST_MS);

    it("ends a tick-free engine-call loop at the step limit although it catches RuntimeException", () => {
      const body = "while (true) {\n    try {\n        drone.x();\n    } catch (RuntimeException e) {\n        System.out.println(\"swallowed\");\n    }\n}\n";
      const result = runEngine(request(body));
      const envelope = envelopeOf(result);
      expect(envelope.status, timingNote(result)).toBe("time_limit");
      expect(envelope.run.stdout).toBe("");
    }, SLOW_TEST_MS);
  });

  describe("time limit", () => {
    it("ends a tick-free while (true) as time_limit with partial frames within 6.5 s, end to end", () => {
      const body = "drone.moveEast();\ndrone.moveEast();\ndrone.watch(\"before\", 2);\nwhile (true) {\n}\n";
      const result = runEngine(request(body));
      console.log(`tick-free while (true): wall ${result.wallMs} ms (limit ${TIME_LIMIT_WALL_MS} ms)`);
      expect(result.code, result.stderr).toBe(EXIT_OK);
      expect(result.wallMs, timingNote(result)).toBeLessThanOrEqual(TIME_LIMIT_WALL_MS);
      const envelope = envelopeOf(result);
      expect(envelope.status, timingNote(result)).toBe("time_limit");
      expect(envelope.run.frames.map((frame) => frame.a)).toEqual(["move", "move", "end"]);
      expect(envelope.run.frames.at(-1)).toMatchObject({ x: 2, y: 0, w: { before: 2 } });
      expect(envelope.run.ticks).toBe(2);
      expect(envelope.meta.elapsedMs).toBeGreaterThanOrEqual(RUN_DEADLINE_MS);
    }, SLOW_TEST_MS);

    it("stops a loop that still calls the engine at the deadline, before the watchdog has to", () => {
      const body = "while (true) {\n    for (int i = 0; i < 2000000; i++) {\n    }\n    drone.x();\n}\n";
      const result = runEngine(request(body));
      console.log(`cooperative deadline: wall ${result.wallMs} ms`);
      expect(result.wallMs, timingNote(result)).toBeLessThanOrEqual(TIME_LIMIT_WALL_MS);
      const envelope = envelopeOf(result);
      expect(envelope.status, timingNote(result)).toBe("time_limit");
      expect(envelope.run.frames.map((frame) => frame.a)).toEqual(["end"]);
    }, SLOW_TEST_MS);

    it("writes one envelope when a finally block spins after the deadline stop", () => {
      const body = "try {\n    while (true) {\n        drone.scan();\n        for (int i = 0; i < 2000000; i++) {\n        }\n    }\n} finally {\n    while (true) {\n    }\n}\n";
      const result = runEngine(request(body));
      console.log(`finally spin after deadline: wall ${result.wallMs} ms`);
      expect(result.wallMs, timingNote(result)).toBeLessThanOrEqual(TIME_LIMIT_WALL_MS);
      const envelope = envelopeOf(result);
      expect(envelope.status, timingNote(result)).toBe("time_limit");
      expect(envelope.run.frames.length).toBeGreaterThan(1);
      expect(envelope.run.frames.at(-1).a).toBe("end");
    }, SLOW_TEST_MS);
  });

  describe("envelope size", () => {
    it("keeps the first 4,999 frames plus the final one when a program attempts 50,000 frames", () => {
      const result = runEngine(request("for (int i = 0; i < 50000; i++) {\n    drone.scan();\n}\n"));
      const envelope = envelopeOf(result);
      expect(envelope.status, timingNote(result)).toBe("ok");
      expect(envelope.run.frameCount).toBe(50_001);
      expect(envelope.run.frames).toHaveLength(5_000);
      expect(envelope.run.framesTruncated).toBe(true);
      expect(envelope.run.frames.at(-1).a).toBe("end");
    }, SLOW_TEST_MS);

    it("stays a valid envelope of at most 2 MB when 50,000 frames each carry 6 changed 120-character watches", () => {
      const body = [
        "String big = \"\";",
        "for (int i = 0; i < 200; i++) {",
        "    big = big + \"x\";",
        "}",
        "for (int i = 0; i < 50000; i++) {",
        "    for (int k = 0; k < 6; k++) {",
        "        drone.watch(\"w\" + ((i * 6 + k) % 40), i + big);",
        "    }",
        "    drone.scan();",
        "}",
      ].join("\n");
      const result = runEngine(request(body));
      console.log(`50,000-frame attempt: envelope ${result.stdoutBytes - 1} bytes, wall ${result.wallMs} ms`);
      expect(result.code, result.stderr).toBe(EXIT_OK);
      expect(result.stdoutBytes - 1).toBeLessThanOrEqual(MAX_ENVELOPE_BYTES);
      const envelope = envelopeOf(result);
      expect(envelope.status, timingNote(result)).toBe("ok");
      expect(envelope.run.frameCount).toBe(50_001);
      expect(envelope.run.framesTruncated).toBe(true);
      expect(envelope.run.frames.length).toBeLessThan(5_000);
      expect(envelope.run.watchNamesDropped).toBe(8);
      const last = envelope.run.frames.at(-1);
      expect(last.a).toBe("end");
      expect(Object.keys(last.w)).toHaveLength(32);
      for (const value of Object.values(last.w)) {
        expect([...value]).toHaveLength(120);
        expect(value.endsWith("…")).toBe(true);
      }
    }, SLOW_TEST_MS);
  });

  describe("output isolation", () => {
    it("captures System.out and System.err in run.stdout, capped at 16 KB, and never writes them to fd 1", () => {
      const body = [
        "for (int i = 0; i < 2000; i++) {",
        "    System.out.println(\"out line \" + i);",
        "    System.err.println(\"err line \" + i);",
        "}",
      ].join("\n");
      const result = runEngine(request(body));
      const envelope = envelopeOf(result);
      expect(envelope.status, timingNote(result)).toBe("ok");
      expect(envelope.run.stdout.startsWith("out line 0\nerr line 0\nout line 1\n")).toBe(true);
      expect(Buffer.byteLength(envelope.run.stdout)).toBeLessThanOrEqual(MAX_STDOUT_BYTES);
      expect(envelope.run.stdoutTruncated).toBe(true);
      expect(result.stderr).toBe(PLAYER_CODE_MARKER_LINE);
    }, SLOW_TEST_MS);

    it("treats System.err output from a passing program as output, not as a runtime error (bug C8)", () => {
      const envelope = envelopeOf(runEngine(request("System.err.println(\"just a note\");\ndrone.moveEast();\n")));
      expect(envelope.status).toBe("ok");
      expect(envelope.run.runtimeError).toBeNull();
      expect(envelope.run.stdout).toBe("just a note\n");
    }, SLOW_TEST_MS);
  });

  describe("runtime errors and memory", () => {
    it("reports an exception's type, message and editor line, with the frames before it", () => {
      const body = "drone.moveEast();\nint zero = 0;\nint result = 5 / zero;\ndrone.moveEast();\n";
      const envelope = envelopeOf(runEngine(request(body)));
      expect(envelope.status).toBe("runtime_error");
      expect(envelope.run.runtimeError).toEqual({ type: "ArithmeticException", message: "/ by zero", file: "Strategy.java", line: 3 });
      expect(envelope.run.frames.map((frame) => frame.a)).toEqual(["move", "end"]);
    }, SLOW_TEST_MS);

    it("reports an illegal drone move as a runtime error on the player's line", () => {
      const envelope = envelopeOf(runEngine(request("drone.moveNorth();\n")));
      expect(envelope.status).toBe("runtime_error");
      expect(envelope.run.runtimeError).toMatchObject({ type: "IllegalStateException", file: "Strategy.java", line: 1 });
    }, SLOW_TEST_MS);

    it("exits 3 with no envelope when the heap runs out under -XX:+ExitOnOutOfMemoryError (the runner maps it to memory_limit)", () => {
      const body = "int[][] hog = new int[100000][];\nfor (int i = 0; i < hog.length; i++) {\n    hog[i] = new int[100000];\n}\n";
      const result = runEngine(request(body));
      expect(result.code).toBe(EXIT_OUT_OF_MEMORY);
      // -XX:+ExitOnOutOfMemoryError ends the JVM before any envelope exists, and
      // -XX:+DisplayVMOutputToStderr sends HotSpot's "Terminating due to java.lang.OutOfMemoryError" line
      // to stderr, so stdout stays empty (AGENTS.md §5.2 step 3). The marker comes first: the heap ran out
      // while player code ran, so the runner keeps this exit 3 as memory_limit.
      expect(result.stdout).toBe("");
      expect(result.stderr.startsWith(PLAYER_CODE_MARKER_LINE), result.stderr).toBe(true);
      expect(result.stderr).toContain("OutOfMemoryError");
    }, SLOW_TEST_MS);
  });

  describe("malformed requests give infra_error", () => {
    const valid = JSON.stringify(request("drone.moveEast();\n"));
    const withFiles = (files, extra = {}) => JSON.stringify(request("", { files, ...extra }));
    const nested = "[".repeat(1_000) + "]".repeat(1_000);
    const cases = [
      ["an empty file", ""],
      ["only whitespace", " \n\t "],
      ["text that is not JSON", "hello"],
      ["a truncated object", '{"v":2,'],
      ["a top-level array", "[]"],
      ["a top-level string", '"run"'],
      ["trailing garbage", `${valid}x`],
      ["two documents", `${valid}${valid}`],
      ["invalid UTF-8", Buffer.from([0x7b, 0x22, 0xc3, 0x28, 0x22, 0x3a, 0x31, 0x7d])],
      ["a byte order mark", Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(valid)])],
      ["a duplicate key", valid.replace('"v":2', '"v":2,"v":2')],
      ["an unknown key", valid.replace('"v":2', '"v":2,"extra":1')],
      ["a missing key", JSON.stringify({ ...request(""), files: undefined })],
      ["version 1", valid.replace('"v":2', '"v":1')],
      ["version as a string", valid.replace('"v":2', '"v":"2"')],
      ["version 2.0", valid.replace('"v":2', '"v":2.0')],
      ["a debug request sent to run mode", valid.replace('"mode":"run"', '"mode":"debug"')],
      ["an unknown mode", valid.replace('"mode":"run"', '"mode":"sprint"')],
      ["an unknown wrapper", valid.replace('"wrapper":"strategy-body"', '"wrapper":"full"')],
      ["no files", withFiles([])],
      ["13 files", withFiles(Array.from({ length: 13 }, (_, i) => ({ name: `F${i}.java`, content: "" })), { wrapper: "none" })],
      ["a lowercase file name", withFiles([{ name: "strategy.java", content: "" }])],
      ["a path in the file name", withFiles([{ name: "../Strategy.java", content: "" }], { wrapper: "none" })],
      ["a non-Java file name", withFiles([{ name: "Strategy.txt", content: "" }], { wrapper: "none" })],
      ["two files for a strategy body", withFiles([{ name: "Strategy.java", content: "" }, { name: "Helper.java", content: "" }])],
      ["a strategy body not named Strategy.java", withFiles([{ name: "Main.java", content: "" }])],
      ["duplicate file names", withFiles([{ name: "A.java", content: "" }, { name: "A.java", content: "" }], { wrapper: "none" })],
      ["file content that is not a string", withFiles([{ name: "Strategy.java", content: 42 }])],
      ["a file with an extra key", withFiles([{ name: "Strategy.java", content: "", path: "x" }])],
      ["40 KB + 1 byte of sources in total", withFiles([{ name: "A.java", content: "a".repeat(20_480) }, { name: "B.java", content: "b".repeat(20_481) }], { wrapper: "none" })],
      ["a run id with a space", valid.replace('"runId":"run-test-1"', '"runId":"run test"')],
      ["an uppercase objective id", valid.replace('"objectiveId":"free-plot"', '"objectiveId":"Free-Plot"')],
      ["a save that is a number", valid.replace('"save":null', '"save":42')],
      ["nesting 1,000 levels deep", valid.replace('"save":null', `"save":{"deep":${nested}}`)],
      ["an unterminated string", '{"v":2,"runId":"abc'],
      ["a raw newline inside a string", valid.replace("drone.moveEast();\\n", "drone.moveEast();\n")],
      ["a bad escape", valid.replace("drone.moveEast();\\n", "drone.moveEast();\\x")],
      ["a bad unicode escape", valid.replace("drone.moveEast();\\n", "drone.moveEast();\\u12G4")],
      ["a number with a leading zero", valid.replace('"v":2', '"v":02')],
      ["a NaN literal", valid.replace('"save":null', '"save":NaN')],
      ["a 250,000-digit number", valid.replace('"save":null', `"save":{"n":${"7".repeat(250_000)}}`)],
      ["a request over 256 KB", valid.replace('"save":null', `"save":{"pad":"${"p".repeat(256 * 1024)}"}`)],
    ];

    it("covers at least 20 malformed inputs", () => {
      expect(cases.length).toBeGreaterThanOrEqual(20);
    });

    it.each(cases)("%s", (_label, payload) => {
      const result = runEngine(payload);
      expect(result.code, result.stderr).toBe(EXIT_INFRA);
      const envelope = envelopeOf(result);
      expect(Object.keys(envelope)).toEqual(ENVELOPE_KEYS);
      expect(envelope).toMatchObject({ v: 2, status: "infra_error", run: null, verdict: null, runId: null, objectiveId: null });
      expect(envelope.diagnostics[0].code).toBe("infra-request");
      expect(result.stderr.trim().split("\n")).toHaveLength(1);
    }, SLOW_TEST_MS);

    it.each([
      ["a request path that does not exist", (dir) => join(dir, "missing.json")],
      ["a request path that is a folder", (dir) => dir],
    ])("%s", (_label, pathOf) => {
      const dir = join(scratch, `paths-${++requestCounter}`);
      mkdirSync(dir, { recursive: true });
      const result = runEngineOnPath(pathOf(dir));
      expect(result.code).toBe(EXIT_INFRA);
      expect(envelopeOf(result)).toMatchObject({ status: "infra_error", run: null });
    }, SLOW_TEST_MS);
  });

  // Main's drill mode is a lesson step's run (U2 stage 2): it looks the id up in the generated StepIndex, so an id it
  // has no step for is a request error. The repo's own steps (the pilot since 2026-12-13) run below; the Java suite
  // (DrillCommandTests, StepTests) runs the whole step run on fixture steps.
  describe("drill mode", () => {
    it.each([
      ["a step id the engine has no run for", "Z9.9/tweak"],
      ["an objective id, which a drill never takes", "first-sprout"],
      ["free-plot, which a drill never takes", "free-plot"],
    ])("answers a drill for %s with infra_error: exit 2, one stderr line, no id echoed", (_label, objectiveId) => {
      const result = runEngine(request("drone.moveEast();\n", { mode: "drill", objectiveId }), "drill");
      expect(result.code, result.stderr).toBe(EXIT_INFRA);
      const envelope = envelopeOf(result);
      expect(Object.keys(envelope)).toEqual(ENVELOPE_KEYS);
      expect(envelope).toMatchObject({ v: 2, status: "infra_error", run: null, verdict: null, runId: null, objectiveId: null });
      expect(envelope.diagnostics[0].code).toBe("infra-request");
      expect(result.stderr.trim().split("\n")).toHaveLength(1);
      expect(result.stderr).not.toContain(objectiveId);
      expect(result.stderr).not.toContain(PLAYER_CODE_MARKER_LINE.trim());
    }, SLOW_TEST_MS);

    // The repo's own steps, when it has any: each step's reference passes its own drill and the program the player first
    // sees does not (the Java suite runs the same on fixture steps; content:verify runs 50 seeds). A given program that
    // compiles fails with the case 0 replay, by a wrong result or by a crash (B2.1.3/tweak's divides by 0 on case 0 by
    // design: the crash is what the player fixes), and a crash comes with run.runtimeError. A Write's given program may
    // not compile (its gap is the player's to write: docs/design/u2-step-runs.md), and then the drill answers
    // compile_error with no verdict and no replay.
    it.each(loadContent(process.cwd()).steps.map((step) => [step.id, step]))("drills %s: the reference passes with the case 0 replay, the given program does not pass", (_id, step) => {
      const submit = (files) => {
        const body = { ...request("x"), mode: "drill", objectiveId: step.id, wrapper: step.spec.wrapper, files: files.map((file) => ({ name: file.name, content: file.text })) };
        const result = runEngine(body, "drill");
        expect(result.code, result.stderr).toBe(EXIT_OK);
        return envelopeOf(result);
      };
      const reference = submit(step.reference.files);
      expect(reference).toMatchObject({ status: "ok", objectiveId: step.id, verdict: { passed: true, cases: { passed: 3, total: 3 } } });
      expect(reference.run).not.toBeNull();
      const given = submit(step.scaffold.files);
      if (given.status === "compile_error") {
        // A Write's gap, or a Tweak whose one wrong word is a compile error (B3.1.2/tweak: void where the box says int).
        expect(["write", "tweak"]).toContain(step.kind);
        expect(given).toMatchObject({ verdict: null, run: null });
      } else {
        expect(["ok", "runtime_error"]).toContain(given.status);
        expect(given.verdict.passed).toBe(false);
        expect(given.run).not.toBeNull();
        expect(given.run.runtimeError === null).toBe(given.status === "ok");
      }
    }, SLOW_TEST_MS);

    it("refuses a run request in drill mode with infra_error", () => {
      const result = runEngine(request("drone.moveEast();\n"), "drill");
      expect(result.code, result.stderr).toBe(EXIT_INFRA);
      expect(envelopeOf(result)).toMatchObject({ status: "infra_error", run: null, verdict: null });
      expect(result.stderr.trim().split("\n")).toHaveLength(1);
    }, SLOW_TEST_MS);
  });

  // M1 step 6: a run request for a registered objective answers the visible field's replay (a typical case one
  // past the hidden ones, from the objective's fixed visible seed and its start keyframe) plus the hidden cases'
  // verdict, in one JVM.
  describe("objective runs", () => {
    const harvestReference = () =>
      readFileSync(new URL("../../content/islands/home-farm/objectives/harvest-til-done/solution/Strategy.java", import.meta.url), "utf8");

    it("runs harvest-til-done's reference on the visible field from its start keyframe and returns the hidden verdict", () => {
      const result = runEngine(request(harvestReference(), { objectiveId: "harvest-til-done" }));
      expect(result.code, result.stderr).toBe(EXIT_OK);
      expect(result.stderr).toBe(PLAYER_CODE_MARKER_LINE);
      const envelope = envelopeOf(result);
      expect(envelope).toMatchObject({ v: 2, runId: "run-test-1", objectiveId: "harvest-til-done", status: "ok", diagnostics: [] });
      expect(Object.keys(envelope.run)).toEqual(RUN_KEYS);
      expect(envelope.verdict).toMatchObject({ passed: true, cases: { passed: 24, total: 24 } });
      const start = envelope.run.start;
      expect(start).toMatchObject({ x: 0, y: 0, shelf: null, ledger: null });
      expect(start.width).toBeGreaterThanOrEqual(5);
      expect(start.height).toBeGreaterThanOrEqual(1);
      const tiles = Object.entries(start.d);
      expect(tiles.length, "the visible field starts with ripe crops").toBeGreaterThan(0);
      for (const [, tile] of tiles) {
        expect(tile.crop).not.toBe("NONE");
        expect(tile.plantedAt, "planted before tick 0").toBeLessThan(0);
      }
      expect(envelope.run.frames.map((frame) => frame.a)).toContain("harvest");
      const end = expectReplayOracle(envelope.run);
      expect(end.tiles["0,0"], "the first ripe crop was harvested").toBeUndefined();
      expect(envelope.run.frames.at(-1).t).toBe(envelope.run.ticks);
    }, SLOW_TEST_MS);

    // M1 step 10: run.call is the visible call of a method challenge, null for a strategy body.
    it("carries the visible call of a method challenge: split-the-harvest's reference shows fullBaskets and its return value", () => {
      const reference = readFileSync(new URL("../../content/islands/home-farm/objectives/split-the-harvest/solution/Strategy.java", import.meta.url), "utf8");
      const result = runEngine(request(reference, { objectiveId: "split-the-harvest", wrapper: "none" }));
      expect(result.code, result.stderr).toBe(EXIT_OK);
      const envelope = envelopeOf(result);
      expect(envelope).toMatchObject({ status: "ok", verdict: { passed: true } });
      expect(Object.keys(envelope.run)).toEqual(RUN_KEYS);
      const { call } = envelope.run;
      expect(Object.keys(call)).toEqual(["method", "args", "returned", "expected"]);
      expect(call.method).toBe("fullBaskets");
      expect(call.args).toHaveLength(2);
      for (const arg of call.args) {
        expect(arg).toMatch(/^\d+$/);
      }
      const [crops, size] = call.args.map(Number);
      expect(call.returned).toBe(String(Math.floor(crops / size)));
      // The checks' one right value (the results board's "what was expected"): the reference returns it.
      expect(call.expected).toBe(call.returned);
    }, SLOW_TEST_MS);

    it("has a null call for a strategy-body objective and for the free plot", () => {
      const reference = readFileSync(new URL("../../content/islands/home-farm/objectives/first-sprout/solution/Strategy.java", import.meta.url), "utf8");
      const sprout = envelopeOf(runEngine(request(reference, { objectiveId: "first-sprout" })));
      expect(sprout.status).toBe("ok");
      expect(Object.keys(sprout.run)).toEqual(RUN_KEYS);
      expect(sprout.run.call).toBeNull();
      const free = envelopeOf(runEngine(request("drone.moveEast();\n")));
      expect(free.run.call).toBeNull();
    }, SLOW_TEST_MS);

    it("shows the same visible field on every run; the run id changes only the hidden seed", () => {
      const first = envelopeOf(runEngine(request(harvestReference(), { objectiveId: "harvest-til-done", runId: "run-visible-a" })));
      const second = envelopeOf(runEngine(request(harvestReference(), { objectiveId: "harvest-til-done", runId: "run-visible-b" })));
      expect(second.run.start).toEqual(first.run.start);
      expect(second.run.frames).toEqual(first.run.frames);
      expect(second.verdict.seed).not.toBe(first.verdict.seed);
    }, SLOW_TEST_MS);

    it("answers the starter on the visible field with a failing verdict, not a pass", () => {
      const starter = readFileSync(new URL("../../content/islands/home-farm/objectives/harvest-til-done/starter/Strategy.java", import.meta.url), "utf8");
      const envelope = envelopeOf(runEngine(request(starter, { objectiveId: "harvest-til-done" })));
      expect(envelope.status).toBe("ok");
      expect(envelope.verdict.passed).toBe(false);
      expect(envelope.run.start.d).not.toEqual({});
    }, SLOW_TEST_MS);
  });
});

describe.skipIf(runJdkTests)("farmbots.jar run mode", () => {
  it("SKIPPED: no JDK 17 on this machine and ALLOW_NO_JDK=1", () => {});
});
