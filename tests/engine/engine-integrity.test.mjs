// @vitest-environment node
// M1 step 3 review outcomes (2026-12-07) through the real farmbots.jar, started the way the sandbox
// starts it (production JVM flags, `-m farmbots/farmbots.cli.Main run <request>`). Hostile programs
// calibrate a StackOverflowError to land inside engine code and swallow it with `finally { return; }`
// (try/catch/finally stays: it is IB B2.1). They must not turn a reached limit into ok, leave the world
// and the replay disagreeing, or poison a class the engine needs. A compile-time memory bomb exits 3
// before the player-code marker, so a runner can tell it from a run-time one. Run mode pins
// Locale.ROOT and UTC whatever the machine's settings.
// The JDK 17 tests run (and fail) when no JDK 17 is installed; ALLOW_NO_JDK=1 skips them instead.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { cpus, loadavg, tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildEngine } from "../../scripts/engine-build.mjs";
import { resolveJava17 } from "../../scripts/java-env.mjs";
import { PLAYER_CODE_MARKER_LINE, PRODUCTION_FLAGS, jdk17Available } from "./production-flags.mjs";

const EXIT_OK = 0;
const EXIT_OUT_OF_MEMORY = 3; // -XX:+ExitOnOutOfMemoryError
const STEP_LIMIT = 1_000_000;
const SLOW_TEST_MS = 60_000;
/** Recursion depths a sweep tries below the measured stack limit. */
const SWEEP_SPAN = 300;

const scratch = mkdtempSync(join(tmpdir(), "farm-bots-engine-integrity-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const runJdkTests = jdk17Available() || process.env.ALLOW_NO_JDK !== "1";

/** A deadline-bound status can change under heavy load; the note says how loaded the machine was. */
function timingNote(result) {
  return `wall ${result.wallMs} ms; 1-min load ${loadavg()[0].toFixed(1)} on ${cpus().length} cores; stderr: ${result.stderr.slice(0, 300)}`;
}

/**
 * The shared skeleton of the stack-edge probes: warm the recursion up so the JIT compiles it, measure how
 * deep it can go, then run `bottom` at the end of a recursion from 2 calls past that limit down to
 * SWEEP_SPAN below it. Every level swallows whatever is thrown with `finally { return; }`.
 * `prime` runs `bottom` 3 times at a shallow depth before the sweep. Without it, the first runs of a
 * bottom that names a class (Crop.WHEAT) overflow while the JVM resolves that name, which loads classes
 * and needs far more stack than any engine call, so the sweep never reaches inside the engine.
 */
function edgeProgram({ fields = "", bottom, after = "", methods = "", prime = false }) {
  return `public class Strategy {
    private int deepest;
    private boolean armed;
    private int attempts;
${fields}
    public void run(Drone drone, Farm farm) {
        for (int i = 0; i < 40000; i++) {
            go(drone, 8, 0);
        }
        deepest = 0;
        go(drone, 1 << 30, 0);
        deepest = 0;
        go(drone, 1 << 30, 0);
        int max = deepest;
        armed = true;
${prime ? "        for (int i = 0; i < 3; i++) {\n            go(drone, 8, 0);\n        }\n" : ""}        for (int remaining = max + 2; remaining > max - ${SWEEP_SPAN}; remaining--) {
            attempts++;
            go(drone, remaining, 0);
        }
        armed = false;
        System.out.println("swept " + attempts + " depths below " + max);
${after}    }

    private void go(Drone drone, int remaining, int depth) {
        try {
            if (depth > deepest) {
                deepest = depth;
            }
            if (remaining > 0) {
                go(drone, remaining - 1, depth + 1);
            } else if (armed) {
                ${bottom}
            }
        } finally {
            return;
        }
    }
${methods}}
`;
}

/**
 * Finds the deepest recursion at which drone.x() still returns, then calls it there until a call fails.
 * The step that passes the limit needs more stack than the steps before it did (a stop is thrown), so
 * an engine that builds its stop on the spot loses it to the overflow and never records it.
 */
function stopSuppressProgram(burn) {
  return `public class Strategy {
    private int deepest;
    private boolean armed;
    private int successes;
    private boolean failed;
    private int bottomDepth = -1;
    private int burn;

    public void run(Drone drone, Farm farm) {
        for (int i = 0; i < 40000; i++) {
            go(drone, 8, 0);
        }
        deepest = 0;
        go(drone, 1 << 30, 0);
        int max = deepest;
        armed = true;
        for (int remaining = max + 2; remaining > 0 && bottomDepth < 0; remaining--) {
            go(drone, remaining, 0);
        }
        System.out.println("engine calls that returned: " + successes);
    }

    private void go(Drone drone, int remaining, int depth) {
        try {
            if (depth > deepest) {
                deepest = depth;
            }
            if (remaining > 0) {
                go(drone, remaining - 1, depth + 1);
            } else if (armed) {
                hammer(drone, depth);
            }
        } finally {
            return;
        }
    }

    private void hammer(Drone drone, int depth) {
        while (true) {
            for (int i = 0; i < ${burn}; i++) {
                burn += i;
            }
            failed = true;
            poke(drone);
            if (failed) {
                return;
            }
            successes++;
            if (bottomDepth < 0) {
                bottomDepth = depth;
            }
        }
    }

    private void poke(Drone drone) {
        try {
            drone.x();
            failed = false;
        } finally {
            return;
        }
    }
}
`;
}

/** javac folds these constants into a 16 GiB string: it runs out of heap while compiling. */
function constantDoublingProgram() {
  const lines = ['    static final String A0 = "0123456789abcdef";'];
  for (let i = 1; i <= 30; i++) lines.push(`    static final String A${i} = A${i - 1} + A${i - 1};`);
  return `public class Strategy {\n${lines.join("\n")}\n\n    public void run(Drone drone, Farm farm) {\n        System.out.println(A0.length());\n    }\n}\n`;
}

describe.runIf(runJdkTests)("engine integrity against hostile programs", () => {
  let jar;
  let counter = 0;
  beforeAll(() => {
    jar = buildEngine({ outDir: join(scratch, "build") }).jar;
  }, 90_000);

  /** Runs one request through the jar; env adds variables to the JVM's environment. */
  function runEngine(files, { wrapper = "none", env = {} } = {}) {
    const file = join(scratch, `request-${++counter}.json`);
    writeFileSync(file, JSON.stringify({ v: 2, runId: `integrity-${counter}`, mode: "run", objectiveId: "free-plot", wrapper, files, save: null }));
    const java = join(resolveJava17(), "bin", "java");
    const started = performance.now();
    const child = spawnSync(java, [...PRODUCTION_FLAGS, "-p", jar, "-m", "farmbots/farmbots.cli.Main", "run", file], {
      encoding: "utf8",
      env: { ...process.env, ...env },
      maxBuffer: 64 * 1024 * 1024,
      timeout: 30_000,
    });
    const wallMs = Math.round(performance.now() - started);
    return { code: child.status, stdout: child.stdout, stderr: child.stderr, wallMs };
  }

  function strategy(source) {
    return [{ name: "Strategy.java", content: source }];
  }

  function envelopeOf(result) {
    expect(result.code, timingNote(result)).toBe(EXIT_OK);
    expect(result.stdout.endsWith("\n") && result.stdout.indexOf("\n") === result.stdout.length - 1, result.stdout.slice(0, 300)).toBe(true);
    return JSON.parse(result.stdout);
  }

  describe("a budget stop is recorded before it is thrown", () => {
    it("a step-limit stop that the stack overflow would have lost still ends the run as time_limit", () => {
      const result = runEngine(strategy(stopSuppressProgram(0)));
      const envelope = envelopeOf(result);
      console.log(`stop suppression, steps: ${envelope.status}, ${envelope.run.stdout.trim()}; wall ${result.wallMs} ms`);
      expect(envelope.status, timingNote(result)).toBe("time_limit");
      const returned = Number(/returned: (\d+)/.exec(envelope.run.stdout)?.[1]);
      expect(returned).toBeLessThanOrEqual(STEP_LIMIT);
    }, SLOW_TEST_MS);

    it("a time-limit stop that the stack overflow would have lost still ends the run as time_limit", () => {
      const result = runEngine(strategy(stopSuppressProgram(40_000)));
      const envelope = envelopeOf(result);
      console.log(`stop suppression, time: ${envelope.status}, ${envelope.run.stdout.trim()}; wall ${result.wallMs} ms`);
      expect(envelope.status, timingNote(result)).toBe("time_limit");
    }, SLOW_TEST_MS);
  });

  describe("an overflow inside an engine call ends the run as runtime_error", () => {
    it("drone moves at the stack's edge: a swallowed overflow is still a StackOverflowError", () => {
      const program = edgeProgram({
        fields: "    private boolean east = true;\n",
        bottom: "if (east) {\n                    drone.moveEast();\n                } else {\n                    drone.moveWest();\n                }\n                east = !east;",
      });
      const result = runEngine(strategy(program));
      const envelope = envelopeOf(result);
      console.log(`move sweep: ${envelope.status} ${JSON.stringify(envelope.run.runtimeError)}; ticks ${envelope.run.ticks}; wall ${result.wallMs} ms`);
      expect(envelope.status, timingNote(result)).toBe("runtime_error");
      expect(envelope.run.runtimeError.type).toBe("StackOverflowError");
      expect(envelope.run.runtimeError.file).toBe("Strategy.java");
    }, SLOW_TEST_MS);

    it("plant, move and harvest at the stack's edge: a swallowed overflow is still a StackOverflowError", () => {
      const program = edgeProgram({
        bottom: "cycle(drone);",
        prime: true,
        methods: `
    private void cycle(Drone drone) {
        try {
            drone.plant(Crop.WHEAT);
        } catch (IllegalStateException e) {
            attempts++;
        }
        drone.moveEast();
        drone.moveWest();
        drone.harvest();
    }
`,
      });
      const result = runEngine(strategy(program));
      const envelope = envelopeOf(result);
      console.log(`plant sweep: ${envelope.status} ${JSON.stringify(envelope.run.runtimeError)}; wall ${result.wallMs} ms`);
      expect(envelope.status, timingNote(result)).toBe("runtime_error");
      expect(envelope.run.runtimeError.type).toBe("StackOverflowError");
    }, SLOW_TEST_MS);

    it("an overflow inside watch(double) cannot poison a JDK class the engine needs: a shallow call afterwards still works", () => {
      const program = edgeProgram({
        bottom: 'drone.watch("w", 1.5);',
        after: '        drone.watch("w", 1.5);\n        System.out.println("shallow call ok");\n',
      });
      const result = runEngine(strategy(program));
      const envelope = envelopeOf(result);
      console.log(`watch(double) sweep: ${envelope.status} ${JSON.stringify(envelope.run.runtimeError)}; wall ${result.wallMs} ms`);
      expect(envelope.run.stdout).toContain("shallow call ok");
      expect(envelope.status, timingNote(result)).toBe("runtime_error");
      expect(envelope.run.runtimeError.type).toBe("StackOverflowError");
    }, SLOW_TEST_MS);
  });

  describe("the player-code marker", () => {
    it("is absent when javac runs out of memory compiling, so the runner maps that exit 3 to compile_error", () => {
      const result = runEngine(strategy(constantDoublingProgram()));
      console.log(`constant doubling: exit ${result.code}; wall ${result.wallMs} ms; stderr ${result.stderr.trim().slice(0, 120)}`);
      expect(result.code).toBe(EXIT_OUT_OF_MEMORY);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain("OutOfMemoryError");
      expect(result.stderr).not.toContain(PLAYER_CODE_MARKER_LINE.trim());
    }, SLOW_TEST_MS);
  });

  describe("run mode pins the locale and the time zone", () => {
    it("prints UTC, ROOT case mapping and ROOT digit grouping whatever TZ, LC_ALL and LANG say", () => {
      const body = 'System.out.println(String.format("%tZ", 0L));\nSystem.out.println("TITLE".toLowerCase());\n'
        + 'System.out.println(String.format("%,d", 1234567));\nSystem.out.println(drone);\n';
      const env = { TZ: "Pacific/Auckland", LC_ALL: "tr_TR.UTF-8", LANG: "tr_TR.UTF-8" };
      const envelope = envelopeOf(runEngine(strategy(body), { wrapper: "strategy-body", env }));
      expect(envelope.status).toBe("ok");
      expect(envelope.run.stdout).toBe("UTC\ntitle\n1,234,567\nDrone\n");
    }, SLOW_TEST_MS);
  });
});

describe.skipIf(runJdkTests)("engine integrity against hostile programs", () => {
  it("SKIPPED: no JDK 17 on this machine and ALLOW_NO_JDK=1", () => {});
});
