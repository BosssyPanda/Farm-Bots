// @vitest-environment node
// M1 step 3 acceptance (AGENTS.md §8 row 3) through the real farmbots.jar, started the way the sandbox
// starts it (production JVM flags, `-m farmbots/farmbots.cli.Main run <request>`, no --add-exports).
// Representative Gate corpus fixtures, among them System.exit spelled with a unicode escape,
// Class.forName and a banned word inside a comment (allowed), must give the fixture's status, rule (or
// javac key), file, line and column. The Java suite (CorpusTests) runs all 109 fixtures in process; this
// file proves the jar's run mode wires the same Gate, the strategy-body auto-imports included.
// The JDK 17 tests run (and fail) when no JDK 17 is installed; ALLOW_NO_JDK=1 skips them instead.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { cpus, loadavg, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildEngine } from "../../scripts/engine-build.mjs";
import { resolveJava17 } from "../../scripts/java-env.mjs";
import { PRODUCTION_FLAGS, jdk17Available } from "./production-flags.mjs";

const CORPUS_DIR = fileURLToPath(new URL("../../engine/test/farmbots/corpus/", import.meta.url));
const FIXTURES = 109;
/** The header keys CorpusTests.java accepts; anything else is a typo that would silently change a fixture. */
const KEYS = new Set(["group", "spike", "wrapper", "eol", "expect", "code", "at", "file", "message", "feature", "unlocked", "rule"]);
/** AGENTS.md §8, M1 row 3 names these three. */
const ACCEPTANCE = ["system-runtime-exit-unicode-escape", "reflection-class-forname", "accept-banned-words-in-comments"];
/**
 * The three feature fixtures are written for an empty feature registry (the in-JVM corpus run, which still asserts their own
 * wording). Run mode reads the real registry, where content unlocks java.arraylist at Market Town (growing-list), so the Gate
 * names the island and the objective instead. Same denial, same position; only the message differs here.
 */
const REGISTRY_MESSAGES = new Map([
  ["features-locked-without-registry", 'ArrayList unlocks at Market Town, in the challenge "The Growing List".'],
  ["features-arraylist-auto-import-locked", 'ArrayList unlocks at Market Town, in the challenge "The Growing List".'],
  ["features-iterate-list-locked", 'List unlocks at Market Town, in the challenge "The Growing List".'],
]);
/** One or more per group, all on the run-mode Gate (nothing unlocked, no structure rules; the real feature registry). */
const REPRESENTATIVE = [
  ...ACCEPTANCE,
  "accept-benchmark-program",
  "accept-own-class-named-system",
  "system-runtime-getenv",
  "system-runtime-halt-fully-qualified",
  "threads-new-thread",
  "io-file-descriptor",
  "throwable-catch-throwable",
  "syntax-lambda",
  "features-locked-without-registry",
  "positions-type-mismatch-line-5",
  "positions-comment-public-class-strategy",
  "shadowing-body-escape-drone",
  // Step 3 review outcomes and item F.
  "syntax-local-class",
  "syntax-finally-nested-five",
  "syntax-hashcode-method",
  "io-close-stdout-resource",
  "features-arraylist-auto-import-locked",
  "features-iterate-list-locked",
];
const FILE_MARKER = "--- ";
const SLOW_TEST_MS = 60_000;

const scratch = mkdtempSync(join(tmpdir(), "farm-bots-gate-corpus-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const runJdkTests = jdk17Available() || process.env.ALLOW_NO_JDK !== "1";

/**
 * Parses a fixture (the format CorpusTests.java documents): "key: value" header lines, then one
 * "--- Name.java" section per player file, with line endings converted to the fixture's eol.
 */
function parseFixture(name, text) {
  const header = {};
  const lines = text.split("\n");
  const finalNewline = text.endsWith("\n");
  if (finalNewline) lines.pop();
  let index = 0;
  for (; index < lines.length && !lines[index].startsWith(FILE_MARKER); index++) {
    const line = lines[index];
    if (line.trim() === "" || line.startsWith("#")) continue;
    const colon = line.indexOf(": ");
    if (colon < 0) throw new Error(`${name}: not a header line: ${line}`);
    const key = line.slice(0, colon);
    if (!KEYS.has(key)) throw new Error(`${name}: unknown header key ${key}`);
    (header[key] ??= []).push(line.slice(colon + 2).trim());
  }
  const eol = { lf: "\n", crlf: "\r\n", cr: "\r" }[header.eol?.[0] ?? "lf"];
  if (eol === undefined) throw new Error(`${name}: unknown eol ${header.eol}`);
  const files = [];
  for (; index < lines.length; index++) {
    if (lines[index].startsWith(FILE_MARKER)) {
      files.push({ name: lines[index].slice(FILE_MARKER.length).trim(), lines: [] });
    } else {
      files.at(-1).lines.push(lines[index]);
    }
  }
  if (files.length === 0) throw new Error(`${name}: no player files`);
  // A section keeps the newline before the next marker; the last keeps the fixture's final newline, if any.
  const contents = files.map((file, i) => {
    const ending = i < files.length - 1 || finalNewline ? "\n" : "";
    return { name: file.name, content: (file.lines.join("\n") + ending).split("\n").join(eol) };
  });
  // "at: none" is a refusal about the whole program (something missing): no file, line and column 0.
  const nowhere = header.at?.[0] === "none";
  const [line, col] = nowhere ? [0, 0] : (header.at?.[0] ?? "0:0").split(":").map(Number);
  return {
    name,
    group: header.group?.[0],
    wrapper: header.wrapper?.[0] ?? "strategy-body",
    expect: header.expect?.[0],
    code: header.code?.[0],
    file: nowhere ? null : (header.file?.[0] ?? contents[0].name),
    message: header.message?.[0],
    line,
    col,
    standard: !header.feature && !header.unlocked && !header.rule,
    files: contents,
  };
}

function loadCorpus() {
  return readdirSync(CORPUS_DIR)
    .filter((file) => file.endsWith(".txt"))
    .sort()
    .map((file) => parseFixture(file.slice(0, -".txt".length), readFileSync(join(CORPUS_DIR, file), "utf8")));
}

describe("gate corpus fixtures", () => {
  it("rejects a header key the Java suite does not know, so a typo cannot silently change a fixture", () => {
    expect(() => parseFixture("typo", "group: syntax\nexpects: accept\n--- Strategy.java\ndrone.moveEast();\n")).toThrow(
      "typo: unknown header key expects",
    );
    expect(parseFixture("ok", "group: syntax\nexpect: accept\n--- Strategy.java\ndrone.moveEast();\n").expect).toBe("accept");
  });

  it("has 109 fixtures, and the representative ones exist and run on the run-mode Gate", () => {
    const corpus = loadCorpus();
    expect(corpus).toHaveLength(FIXTURES);
    const byName = new Map(corpus.map((fixture) => [fixture.name, fixture]));
    for (const name of REPRESENTATIVE) {
      expect(byName.get(name), name).toBeDefined();
      expect(byName.get(name).standard, `${name} needs no registry, unlocks or rules`).toBe(true);
    }
    expect(byName.get("system-runtime-exit-unicode-escape").files[0].content).toContain("\\u0053ystem.exit(0);");
    expect(byName.get("accept-banned-words-in-comments").expect).toBe("accept");
  });
});

describe.runIf(runJdkTests)("farmbots.jar run mode applies the Gate", () => {
  const fixtures = new Map(loadCorpus().map((fixture) => [fixture.name, fixture]));
  let jar;
  let counter = 0;
  beforeAll(() => {
    jar = buildEngine({ outDir: join(scratch, "build") }).jar;
  }, 90_000);

  function runFixture(fixture) {
    const file = join(scratch, `request-${++counter}.json`);
    const request = {
      v: 2,
      runId: `gate-corpus-${counter}`,
      mode: "run",
      objectiveId: "free-plot",
      wrapper: fixture.wrapper,
      files: fixture.files,
      save: null,
    };
    writeFileSync(file, JSON.stringify(request));
    const java = join(resolveJava17(), "bin", "java");
    const started = performance.now();
    const child = spawnSync(java, [...PRODUCTION_FLAGS, "-p", jar, "-m", "farmbots/farmbots.cli.Main", "run", file], {
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
      timeout: 30_000,
    });
    const wallMs = Math.round(performance.now() - started);
    expect(child.status, `exit code; stderr: ${child.stderr}`).toBe(0);
    expect(child.stdout.endsWith("\n") && child.stdout.indexOf("\n") === child.stdout.length - 1, child.stdout.slice(0, 300)).toBe(true);
    return { envelope: JSON.parse(child.stdout), wallMs };
  }

  for (const name of REPRESENTATIVE) {
    it(
      `${name}`,
      () => {
        const fixture = fixtures.get(name);
        const { envelope, wallMs } = runFixture(fixture);
        const first = envelope.diagnostics[0];
        const where = first ? ` ${first.code} at ${first.file} ${first.line}:${first.col}` : "";
        console.log(
          `gate-corpus ${name}: ${envelope.status}${where}; wall ${wallMs} ms, elapsedMs ${envelope.meta.elapsedMs}; ` +
            `1-min load ${loadavg()[0].toFixed(1)} on ${cpus().length} cores`,
        );
        if (fixture.expect === "accept") {
          expect(envelope.status, JSON.stringify(envelope.diagnostics)).toBe("ok");
          expect(envelope.diagnostics).toEqual([]);
          return;
        }
        const denied = fixture.expect.startsWith("deny:");
        expect(envelope.status).toBe(denied ? "gate_error" : "compile_error");
        expect(envelope.run).toBeNull();
        expect(first.code).toBe(denied ? fixture.expect.slice("deny:".length) : fixture.code);
        expect(first.file).toBe(fixture.file);
        expect([first.line, first.col]).toEqual([fixture.line, fixture.col]);
        const message = REGISTRY_MESSAGES.get(name) ?? fixture.message;
        if (message) expect(first.message).toContain(message);
      },
      SLOW_TEST_MS,
    );
  }
});

describe.skipIf(runJdkTests)("farmbots.jar run mode applies the Gate", () => {
  it("SKIPPED: no JDK 17 on this machine and ALLOW_NO_JDK=1", () => {});
});
