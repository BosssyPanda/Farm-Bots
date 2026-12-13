// @vitest-environment node
// LocalRunner (lib/runner/local.ts, M1 step 6) on a fake JDK: a shell script stands in for <home>/bin/java. It
// answers `-version` with the version in bin/version, records its arguments, environment, working folder and
// request, then runs bin/behaviour, which each test writes. tests/engine/local-runner.test.mjs runs LocalRunner
// on the real JDK 17 and the real jar.
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { type Frame, PLAYER_CODE_MARKER, type RunRequestV2, type RunResponseV2, utf8Length } from "@/lib/runner/contract";
import {
  ENGINE_MODULE,
  LocalRunner,
  type LocalRunnerOptions,
  PRODUCTION_FLAGS,
  RUN_FOLDER_PREFIX,
  STALE_RUN_FOLDER_MS,
  parseJavaMajor,
  resolveJdk17,
  sweepStaleRunFolders,
} from "@/lib/runner/local";
import { NO_OPS } from "./backend/fixtures/runOps";

const root = mkdtempSync(join(tmpdir(), "farm-bots-local-runner-test-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const FAKE_JAVA = `#!/bin/sh
bin=$(cd "$(dirname "$0")" && pwd)
if [ "$1" = "-version" ]; then
  printf 'openjdk version "%s" 2025-10-21 LTS\\n' "$(cat "$bin/version")" >&2
  exit 0
fi
for arg in "$@"; do printf '%s\\n' "$arg"; done > "$bin/last-args"
env > "$bin/last-env"
pwd -P > "$bin/last-cwd"
for arg in "$@"; do request="$arg"; done
cp "$request" "$bin/last-request"
. "$bin/behaviour"
`;

/** A fake Java home: bin/java (the script above) reporting this version, plus bin/javac unless it is a JRE. */
function fakeHome(name: string, version: string, withJavac: boolean): string {
  const home = join(root, name);
  mkdirSync(join(home, "bin"), { recursive: true });
  writeFileSync(join(home, "bin", "java"), FAKE_JAVA);
  chmodSync(join(home, "bin", "java"), 0o755);
  writeFileSync(join(home, "bin", "version"), version);
  writeFileSync(join(home, "bin", "behaviour"), "exit 1\n");
  if (withJavac) {
    writeFileSync(join(home, "bin", "javac"), "#!/bin/sh\nexit 0\n");
    chmodSync(join(home, "bin", "javac"), 0o755);
  }
  return home;
}

const JDK17 = fakeHome("jdk-17", "17.0.21", true);
const JRE17 = fakeHome("jre-17", "17.0.21", false);
const JDK11 = fakeHome("jdk-11", "11.0.25", true);
const HOMES = [JDK17, JRE17, JDK11];
const HASH = "0123456789abcdef";
const JAR = join(root, "build", "farmbots.jar");
mkdirSync(dirname(JAR), { recursive: true });
writeFileSync(JAR, "");
writeFileSync(join(dirname(JAR), "engine-hash.json"), JSON.stringify({ engineHash: HASH }));

const REQUEST: RunRequestV2 = {
  v: 2,
  runId: "run-local-1",
  mode: "run",
  objectiveId: "free-plot",
  wrapper: "strategy-body",
  files: [{ name: "Strategy.java", content: "drone.move(Direction.EAST);\n" }],
  save: null,
};

function okEnvelope(request: RunRequestV2 = REQUEST): RunResponseV2 {
  const frames: Frame[] = [
    { t: 1, a: "move", x: 1, y: 0, d: {}, w: {} },
    { t: 1, a: "end", x: 1, y: 0, d: {}, w: {}, shelf: null },
  ];
  return {
    v: 2,
    runId: request.runId,
    objectiveId: request.objectiveId,
    status: "ok",
    diagnostics: [],
    run: {
      start: { width: 12, height: 8, x: 0, y: 0, d: {}, shelf: null, ledger: null },
      frames,
      frameCount: 2,
      framesTruncated: false,
      ticks: 1,
      ops: NO_OPS,
      tickLimit: 5000,
      stdout: "hello\n",
      stdoutTruncated: false,
      runtimeError: null,
      watchNamesDropped: 0,
      call: null,
    },
    verdict: null,
    meta: { engineHash: HASH, elapsedMs: 412, frameBytes: utf8Length(JSON.stringify(frames)) },
  };
}

const ENGINE_INFRA: RunResponseV2 = {
  v: 2,
  runId: null,
  objectiveId: null,
  status: "infra_error",
  diagnostics: [{ code: "infra-engine", file: null, line: 0, col: 0, endLine: 0, endCol: 0, message: "The engine failed: a test fault." }],
  run: null,
  verdict: null,
  meta: { engineHash: HASH, elapsedMs: 5, frameBytes: 0 },
};

let tempRoot = "";
let testIndex = 0;

beforeEach(() => {
  testIndex += 1;
  tempRoot = join(root, `temp-${testIndex}`);
  mkdirSync(tempRoot);
  for (const home of HOMES) {
    for (const file of ["last-args", "last-env", "last-cwd", "last-request", "envelope"]) {
      rmSync(join(home, "bin", file), { force: true });
    }
  }
});

function runner(options: Partial<LocalRunnerOptions> = {}): LocalRunner {
  return new LocalRunner({ env: { JAVA_HOME: JDK17 }, findMacJavaHome: () => null, jarPath: JAR, tempRoot, ...options });
}

/** What the fake java does on a run: a shell snippet, and the text it may print as bin/envelope. */
function behave(script: string, envelope?: unknown, home: string = JDK17): void {
  writeFileSync(join(home, "bin", "behaviour"), `${script}\n`);
  if (envelope !== undefined) {
    writeFileSync(join(home, "bin", "envelope"), typeof envelope === "string" ? envelope : `${JSON.stringify(envelope)}\n`);
  }
}

function recorded(file: string, home: string = JDK17): string {
  return readFileSync(join(home, "bin", file), "utf8");
}

function diagnosticCodes(response: RunResponseV2): string[] {
  return response.diagnostics.map((diagnostic) => diagnostic.code);
}

describe("LocalRunner on a fake JDK 17", () => {
  it("starts only <JDK home>/bin/java with the production flags, the jar, the module and the request, and answers the envelope", async () => {
    behave('cat "$bin/envelope"; exit 0', okEnvelope());
    const response = await runner().run(REQUEST);
    expect(response).toEqual(okEnvelope());
    const args = recorded("last-args").trimEnd().split("\n");
    const requestPath = args[args.length - 1];
    expect(args).toEqual([...PRODUCTION_FLAGS, "-p", JAR, "-m", ENGINE_MODULE, "run", requestPath]);
    expect(basename(requestPath)).toBe("request.json");
    expect(dirname(dirname(requestPath))).toBe(tempRoot);
    expect(basename(dirname(requestPath)).startsWith(RUN_FOLDER_PREFIX)).toBe(true);
    expect(recorded("last-request")).toBe(JSON.stringify(REQUEST));
    expect(recorded("last-cwd").trim()).toBe(join(realpathSync(tempRoot), basename(dirname(requestPath))));
  });

  it("C8: stderr text decides nothing: an ok envelope with noisy stderr stays ok", async () => {
    behave(
      [
        'echo "Picked up JAVA_TOOL_OPTIONS: -Xss1m" >&2',
        'echo "Exception in thread \\"main\\" java.lang.Error: noise" >&2',
        'echo "error: not a real error" >&2',
        'cat "$bin/envelope"',
        "exit 0",
      ].join("\n"),
      okEnvelope(),
    );
    expect(await runner().run(REQUEST)).toEqual(okEnvelope());
  });

  it("C8: the engine starts with an empty environment: no JVM options, no secrets, its run folder as TMPDIR", async () => {
    behave('cat "$bin/envelope"; exit 0', okEnvelope());
    const env = {
      JAVA_HOME: JDK17,
      JAVA_TOOL_OPTIONS: "-Xss1m",
      _JAVA_OPTIONS: "-Xmx2g",
      JDK_JAVA_OPTIONS: "-Dfarm=1",
      CLASSPATH: "/elsewhere",
      VERCEL_OIDC_TOKEN: "not-a-real-token-value",
      LANG: "en_US.UTF-8",
    };
    expect((await runner({ env }).run(REQUEST)).status).toBe("ok");
    const text = recorded("last-env");
    const seen = new Map(text.trimEnd().split("\n").map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]));
    for (const name of ["JAVA_HOME", "JAVA_TOOL_OPTIONS", "_JAVA_OPTIONS", "JDK_JAVA_OPTIONS", "CLASSPATH", "VERCEL_OIDC_TOKEN"]) {
      expect(seen.has(name), name).toBe(false);
    }
    expect(text).not.toContain("not-a-real-token-value");
    expect(seen.get("PATH")).toBe("/usr/bin:/bin");
    expect(seen.get("LANG")).toBe("en_US.UTF-8");
    expect(seen.get("TMPDIR")?.startsWith(join(tempRoot, RUN_FOLDER_PREFIX))).toBe(true);
  });

  it("maps exit 3 after the marker line to memory_limit, echoing the request", async () => {
    behave(`printf '%s\\n' "${PLAYER_CODE_MARKER}" >&2; exit 3`);
    const response = await runner().run(REQUEST);
    expect(response).toMatchObject({ status: "memory_limit", runId: REQUEST.runId, objectiveId: REQUEST.objectiveId, run: null, verdict: null });
    expect(diagnosticCodes(response)).toEqual(["memory-limit"]);
    expect(response.meta.engineHash).toBe(HASH);
  });

  it("maps exit 3 without the marker line (javac out of heap) to compile_error; the marker must be the whole line", async () => {
    behave("exit 3");
    const plain = await runner().run(REQUEST);
    expect(plain).toMatchObject({ status: "compile_error", runId: REQUEST.runId, objectiveId: REQUEST.objectiveId, run: null });
    expect(diagnosticCodes(plain)).toEqual(["compiler.crash"]);
    behave(`printf 'x%s\\n' "${PLAYER_CODE_MARKER}" >&2; exit 3`);
    expect((await runner().run(REQUEST)).status).toBe("compile_error");
  });

  it("passes the engine's own infra_error (exit 2) through", async () => {
    behave('cat "$bin/envelope"; exit 2', ENGINE_INFRA);
    expect(await runner().run(REQUEST)).toEqual(ENGINE_INFRA);
  });

  it("answers infra_error when the exit code and the envelope disagree", async () => {
    behave('cat "$bin/envelope"; exit 2', okEnvelope());
    const response = await runner().run(REQUEST);
    expect(response).toMatchObject({ status: "infra_error", runId: null, objectiveId: null, run: null, verdict: null });
    expect(diagnosticCodes(response)).toEqual(["infra-runner"]);
    expect(response.diagnostics[0].message).toMatch(/exited with code 2 but answered ok/);
  });

  it("answers infra_error for a malformed envelope or one written for another run", async () => {
    behave("printf '{\"v\":2}\\n'; exit 0");
    const malformed = await runner().run(REQUEST);
    expect(diagnosticCodes(malformed)).toEqual(["infra-runner"]);
    expect(malformed.diagnostics[0].message).toMatch(/malformed/);
    behave('cat "$bin/envelope"; exit 0', okEnvelope({ ...REQUEST, runId: "someone-else" }));
    const foreign = await runner().run(REQUEST);
    expect(foreign.status).toBe("infra_error");
    expect(foreign.diagnostics[0].message).toMatch(/runId/);
  });

  it("answers infra_error naming the exit for an exit without an envelope and for a signal", async () => {
    behave("exit 1");
    expect((await runner().run(REQUEST)).diagnostics[0].message).toMatch(/exited with code 1 without an answer/);
    behave("kill -9 $$");
    expect((await runner().run(REQUEST)).diagnostics[0].message).toMatch(/stopped by SIGKILL/);
  });

  it("S2: stops a JVM still running at the kill timeout and says why, never an empty detail", async () => {
    behave("exec sleep 30");
    const started = performance.now();
    const response = await runner({ runKillMs: 300 }).run(REQUEST);
    expect(performance.now() - started).toBeLessThan(5_000);
    expect(response).toMatchObject({ status: "infra_error", run: null, verdict: null });
    expect(diagnosticCodes(response)).toEqual(["infra-runner"]);
    expect(response.diagnostics[0].message).toBe("The engine was still running after 0.3 s, so the runner stopped it.");
    expect(readdirSync(tempRoot)).toEqual([]);
  });

  it("gives drill mode its own, shorter kill timeout", async () => {
    behave("exec sleep 30");
    const response = await runner({ runKillMs: 20_000, drillKillMs: 300 }).run({ ...REQUEST, mode: "drill" });
    expect(response.diagnostics[0].message).toMatch(/still running after 0\.3 s/);
    expect(recorded("last-args").trimEnd().split("\n").slice(-2)[0]).toBe("drill");
  });

  it("stops an engine that writes more than one envelope's worth", async () => {
    behave("exec head -c 2100000 /dev/zero");
    const response = await runner().run(REQUEST);
    expect(response.status).toBe("infra_error");
    expect(response.diagnostics[0].message).toMatch(/more than 2000000 bytes/);
  });

  it("stops the engine when the run is cancelled, and starts none for a signal already aborted", async () => {
    behave("exec sleep 30");
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 200);
    const started = performance.now();
    const cancelled = await runner().run(REQUEST, { signal: controller.signal });
    expect(performance.now() - started).toBeLessThan(5_000);
    expect(cancelled.diagnostics[0].message).toBe("The run was cancelled.");
    rmSync(join(JDK17, "bin", "last-args"), { force: true });
    const early = await runner().run(REQUEST, { signal: AbortSignal.abort() });
    expect(early.diagnostics[0].message).toMatch(/cancelled before the engine started/);
    expect(existsSync(join(JDK17, "bin", "last-args"))).toBe(false);
  });

  it("answers debug runs with infra_error and starts no engine: the engine has no debug mode until M2 step 5", async () => {
    const response = await runner().run({ ...REQUEST, mode: "debug" });
    expect(response).toMatchObject({ status: "infra_error", runId: null, objectiveId: null });
    expect(response.diagnostics[0].message).toMatch(/M2 step 5/);
    expect(existsSync(join(JDK17, "bin", "last-args"))).toBe(false);
  });

  it("C13: every run removes its run folder, whatever the outcome", async () => {
    behave('cat "$bin/envelope"; exit 0', okEnvelope());
    await runner().run(REQUEST);
    expect(readdirSync(tempRoot)).toEqual([]);
    behave("exit 1");
    await runner().run(REQUEST);
    expect(readdirSync(tempRoot)).toEqual([]);
    behave("printf 'not json\\n'; exit 0");
    await runner().run(REQUEST);
    expect(readdirSync(tempRoot)).toEqual([]);
  });

  it("C13: the first run sweeps run folders older than an hour, and nothing else", async () => {
    const hoursAgo = (hours: number): Date => new Date(Date.now() - hours * 60 * 60 * 1000);
    const make = (name: string, age: Date, directory = true): void => {
      const target = join(tempRoot, name);
      if (directory) {
        mkdirSync(target);
        writeFileSync(join(target, "request.json"), "{}");
      } else {
        writeFileSync(target, "");
      }
      utimesSync(target, age, age);
    };
    make(`${RUN_FOLDER_PREFIX}stale`, hoursAgo(2));
    make(`${RUN_FOLDER_PREFIX}fresh`, hoursAgo(0.5));
    make(`${RUN_FOLDER_PREFIX}file`, hoursAgo(2), false);
    make("farm-bots-engine-stale", hoursAgo(2));
    make("farm-bots-engine-run-stale", hoursAgo(2));
    behave('cat "$bin/envelope"; exit 0', okEnvelope());
    const local = runner();
    await local.run(REQUEST);
    const kept = ["farm-bots-engine-run-stale", "farm-bots-engine-stale", `${RUN_FOLDER_PREFIX}file`, `${RUN_FOLDER_PREFIX}fresh`];
    expect(readdirSync(tempRoot).sort()).toEqual(kept);
  });

  it("sweepStaleRunFolders returns the names it removed and tolerates a missing folder", async () => {
    const stale = join(tempRoot, `${RUN_FOLDER_PREFIX}abc`);
    mkdirSync(stale);
    const now = Date.now() + STALE_RUN_FOLDER_MS + 1_000;
    expect(await sweepStaleRunFolders(tempRoot, now)).toEqual([`${RUN_FOLDER_PREFIX}abc`]);
    expect(await sweepStaleRunFolders(join(tempRoot, "missing"))).toEqual([]);
  });
});

describe("LocalRunner's JDK and engine build", () => {
  it("S3: refuses a JRE (no javac) as JAVA_HOME, naming why, and starts nothing from it", async () => {
    const response = await runner({ env: { JAVA_HOME: JRE17 } }).run(REQUEST);
    expect(response).toMatchObject({ status: "infra_error", runId: null, objectiveId: null });
    expect(diagnosticCodes(response)).toEqual(["infra-runner"]);
    expect(response.diagnostics[0].message).toMatch(/JRE without javac/);
    expect(existsSync(join(JRE17, "bin", "last-args"))).toBe(false);
  });

  it("S3: with a JRE as JAVA_HOME, runs only on the JDK 17 that java_home names", async () => {
    behave('cat "$bin/envelope"; exit 0', okEnvelope());
    const response = await runner({ env: { JAVA_HOME: JRE17 }, findMacJavaHome: () => JDK17 }).run(REQUEST);
    expect(response.status).toBe("ok");
    expect(existsSync(join(JDK17, "bin", "last-args"))).toBe(true);
    expect(existsSync(join(JRE17, "bin", "last-args"))).toBe(false);
    expect(resolveJdk17({ JAVA_HOME: JRE17 }, () => JDK17)).toBe(JDK17);
  });

  it("refuses another Java version, naming it", async () => {
    const response = await runner({ env: { JAVA_HOME: JDK11 } }).run(REQUEST);
    expect(response.diagnostics[0].message).toMatch(/JAVA_HOME=.*\(Java 11\)/);
    expect(existsSync(join(JDK11, "bin", "last-args"))).toBe(false);
  });

  it("C2: no JDK at all is a typed infra_error naming the fix, never a compile error", async () => {
    const response = await runner({ env: {}, findMacJavaHome: () => null }).run(REQUEST);
    expect(response).toMatchObject({ status: "infra_error", runId: null, objectiveId: null, run: null, verdict: null });
    expect(diagnosticCodes(response)).toEqual(["infra-runner"]);
    expect(response.diagnostics[0].message).toMatch(/needs a JDK 17 \(Amazon Corretto 17\)/);
    expect(response.meta.engineHash).toBe("");
  });

  it("C2: an engine that is not built is a typed infra_error naming npm run engine:build", async () => {
    const noJar = await runner({ jarPath: join(root, "missing", "farmbots.jar") }).run(REQUEST);
    expect(noJar.status).toBe("infra_error");
    expect(noJar.diagnostics[0].message).toMatch(/npm run engine:build/);
    const noHash = await runner({ hashPath: join(root, "missing", "engine-hash.json") }).run(REQUEST);
    expect(noHash.diagnostics[0].message).toMatch(/engine-hash\.json is missing or unreadable\. Run npm run engine:build/);
  });

  it("reads Java major versions in both numbering schemes", () => {
    expect(parseJavaMajor('openjdk version "17.0.21" 2025-10-21 LTS')).toBe(17);
    expect(parseJavaMajor('java version "1.8.0_392"')).toBe(8);
    expect(parseJavaMajor('openjdk version "21" 2023-09-19')).toBe(21);
    expect(parseJavaMajor("no version here")).toBeNull();
  });
});

describe("LocalRunner's production flags", () => {
  it("equal the java command in AGENTS.md §5.2 step 3, so spec and runner cannot drift", () => {
    const agents = readFileSync("AGENTS.md", "utf8");
    const section = agents.slice(agents.indexOf("### 5.2 "), agents.indexOf("### 5.3 "));
    const command = /^3\. Run `java ((?:-\S+ )+)-m farmbots\/farmbots\.cli\.Main <mode>`/m.exec(section);
    expect(command, "AGENTS.md §5.2 step 3 names the java command").not.toBeNull();
    expect(command?.[1].trim().split(/\s+/)).toEqual([...PRODUCTION_FLAGS]);
    expect(ENGINE_MODULE).toBe("farmbots/farmbots.cli.Main");
  });
});
