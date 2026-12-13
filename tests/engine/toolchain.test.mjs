// @vitest-environment node
// M1 step 1 acceptance (AGENTS.md §8): `engine:build` produces farmbots.jar plus engineHash;
// a clean build takes at most 30 s; a non-17 JDK gives a named error (JavaToolchainError).
// The JDK 17 tests run (and fail) when no JDK 17 is installed; ALLOW_NO_JDK=1 skips them instead.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { addExports, buildEngine, enginePackages, javacArgs, parseJavacMajor } from "../../scripts/engine-build.mjs";
import { JavaToolchainError, resolveJava17 } from "../../scripts/java-env.mjs";
import { computeEngineHash, listJavaSources } from "../../scripts/lib/engine-hash.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CLEAN_BUILD_BUDGET_MS = 30_000;
const EXIT_INFRA = 2;
const ONE_DAY_MS = 86_400_000;
const scratch = mkdtempSync(join(tmpdir(), "farm-bots-toolchain-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

/**
 * A fake JDK home. `java` is the major version `java -version` reports, `javac` the version
 * `javac -version` reports, and `jar` whether a jar tool exists; a tool left out is absent.
 */
function fakeJdk(name, { java, javac, jar }) {
  const home = join(scratch, name);
  mkdirSync(join(home, "bin"), { recursive: true });
  const scripts = {
    java: java && `echo 'openjdk version "${java}.0.1" 2023-10-17' 1>&2`,
    javac: javac && `echo 'javac ${javac}'`,
    jar: jar && "exit 0",
  };
  for (const [tool, body] of Object.entries(scripts)) {
    if (!body) continue;
    writeFileSync(join(home, "bin", tool), `#!/bin/sh\n${body}\n`);
    chmodSync(join(home, "bin", tool), 0o755);
  }
  return home;
}

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function jdk17Available() {
  try {
    resolveJava17();
    return true;
  } catch {
    return false;
  }
}

const runJdkTests = jdk17Available() || process.env.ALLOW_NO_JDK !== "1";

describe("javacArgs", () => {
  it("caps javac's heap at 512 MB (machine rule) and compiles release 17 with every lint as an error", () => {
    expect(javacArgs("/out/classes", ["/src/a.java", "/src/b.java"])).toEqual([
      "-J-Xmx512m",
      "--release",
      "17",
      "-encoding",
      "UTF-8",
      "-Xlint:all",
      "-Werror",
      "-proc:none",
      "-d",
      "/out/classes",
      "/src/a.java",
      "/src/b.java",
    ]);
  });
});

describe("enginePackages and addExports", () => {
  it("lists the packages of engine/src's .java files, sorted, without module-info's root; exports all but farmbots.api", () => {
    const root = join(scratch, "packages-root");
    for (const [dir, name] of [["farmbots/api", "A"], ["farmbots/islands/homefarm", "B"], ["farmbots/core", "C"], ["farmbots/core", "D"]]) {
      mkdirSync(join(root, "engine", "src", dir), { recursive: true });
      writeFileSync(join(root, "engine", "src", dir, `${name}.java`), `package ${dir.replaceAll("/", ".")};\n`);
    }
    writeFileSync(join(root, "engine", "src", "module-info.java"), "module farmbots { exports farmbots.api; }\n");
    expect(enginePackages(root)).toEqual(["farmbots.api", "farmbots.core", "farmbots.islands.homefarm"]);
    expect(addExports(root)).toEqual([
      "--add-exports",
      "farmbots/farmbots.core=ALL-UNNAMED",
      "--add-exports",
      "farmbots/farmbots.islands.homefarm=ALL-UNNAMED",
    ]);
    expect(enginePackages()).toEqual(expect.arrayContaining(["farmbots.api", "farmbots.cli", "farmbots.content", "farmbots.core", "farmbots.harness"]));
  });
});

describe("parseJavacMajor", () => {
  it.each([
    ["javac 17.0.21", 17],
    ["javac 21.0.1", 21],
    ["javac 1.8.0_392", 8],
    ["", null],
  ])("reads the major version from %j", (text, major) => {
    expect(parseJavacMajor(text)).toBe(major);
  });
});

describe("computeEngineHash", () => {
  it("is stable for the same input and changes with source bytes or the javac version", () => {
    const src = join(scratch, "hash-src");
    mkdirSync(join(src, "farmbots", "api"), { recursive: true });
    writeFileSync(join(src, "module-info.java"), "module farmbots { exports farmbots.api; }\n");
    writeFileSync(join(src, "farmbots", "api", "A.java"), "package farmbots.api; public class A {}\n");

    const first = computeEngineHash({ srcRoot: src, javacVersion: "javac 17.0.21" });
    expect(first.short).toMatch(/^[0-9a-f]{16}$/);
    expect(first.files).toEqual(["farmbots/api/A.java", "module-info.java"]);
    expect(computeEngineHash({ srcRoot: src, javacVersion: "javac 17.0.21" }).full).toBe(first.full);
    expect(computeEngineHash({ srcRoot: src, javacVersion: "javac 17.0.22" }).full).not.toBe(first.full);

    writeFileSync(join(src, "farmbots", "api", "A.java"), "package farmbots.api; public class A { }\n");
    expect(computeEngineHash({ srcRoot: src, javacVersion: "javac 17.0.21" }).full).not.toBe(first.full);
  });
});

describe("listJavaSources", () => {
  it("ignores dotfiles but refuses any other non-.java file or a symlink", () => {
    const src = join(scratch, "odd-src");
    mkdirSync(join(src, "farmbots"), { recursive: true });
    writeFileSync(join(src, "module-info.java"), "module farmbots {}\n");
    writeFileSync(join(src, ".DS_Store"), "finder metadata");
    expect(listJavaSources(src)).toEqual(["module-info.java"]);

    writeFileSync(join(src, "farmbots", "data.json"), "{}");
    expect(() => listJavaSources(src)).toThrow(/data\.json/);
    rmSync(join(src, "farmbots", "data.json"));

    symlinkSync(join(src, "module-info.java"), join(src, "farmbots", "Link.java"));
    expect(() => listJavaSources(src)).toThrow(/Link\.java/);
  });
});

describe("buildEngine with a broken or non-17 JDK", () => {
  it("throws JavaToolchainError when JAVA_HOME is a JDK 21 and no JDK 17 is installed", () => {
    const home = fakeJdk("jdk21", { java: 21, javac: "21.0.1", jar: true });
    const attempt = () =>
      buildEngine({
        outDir: join(scratch, "out-21"),
        env: { JAVA_HOME: home, PATH: process.env.PATH },
        resolveJavaHome: (options) => resolveJava17({ ...options, findMacHome: () => null }),
      });
    expect(attempt).toThrow(JavaToolchainError);
    expect(attempt).toThrow(/Java 21/);
    expect(existsSync(join(scratch, "out-21"))).toBe(false);
  });

  it("throws JavaToolchainError when the JDK's java is 17 but its javac is not", () => {
    const home = fakeJdk("mixed", { java: 17, javac: "21.0.1", jar: true });
    const attempt = () => buildEngine({ outDir: join(scratch, "out-mixed"), resolveJavaHome: () => home });
    expect(attempt).toThrow(JavaToolchainError);
    expect(attempt).toThrow(/needs javac 17/);
    expect(existsSync(join(scratch, "out-mixed"))).toBe(false);
  });

  it.each([
    ["a Java 17 runtime without javac or jar", "jre17", { java: 17 }, /bin\/javac, .*bin\/jar/],
    ["a JDK 17 without the jar tool", "nojar", { java: 17, javac: "17.0.21" }, /bin\/jar\b/],
  ])("throws JavaToolchainError naming the missing tools for %s", (_label, name, tools, missing) => {
    const home = fakeJdk(name, tools);
    const attempt = () => buildEngine({ outDir: join(scratch, `out-${name}`), resolveJavaHome: () => home });
    expect(attempt).toThrow(JavaToolchainError);
    expect(attempt).toThrow(missing);
    expect(existsSync(join(scratch, `out-${name}`))).toBe(false);
  });
});

describe("buildEngine output folder guard", () => {
  it("refuses an output folder that is the root or contains it, before resolving Java", () => {
    const root = join(scratch, "guard-root");
    mkdirSync(join(root, "engine", "src"), { recursive: true });
    const resolveJavaHome = () => {
      throw new Error("resolved Java before checking the output folder");
    };
    for (const outDir of [root, scratch]) {
      expect(() => buildEngine({ root, outDir, resolveJavaHome })).toThrow(/refusing output folder/);
    }
    expect(existsSync(join(root, "engine", "src"))).toBe(true);
  });
});

describe.runIf(runJdkTests)("buildEngine with the pinned JDK 17", () => {
  let built;
  const outDir = join(scratch, "build-1");
  const tool = (name) => join(resolveJava17(), "bin", name);
  const runMain = (modulePath, args) =>
    spawnSync(tool("java"), ["-p", modulePath, "-m", "farmbots/farmbots.cli.Main", ...args], { encoding: "utf8" });
  const getBuilt = () => (built ??= buildEngine({ outDir }));

  it("builds farmbots.jar and engineHash from a clean folder within 30 s", () => {
    built = buildEngine({ outDir });
    expect(built.elapsedMs).toBeLessThanOrEqual(CLEAN_BUILD_BUDGET_MS);
    expect(existsSync(built.jar)).toBe(true);
    expect(built.engineHash).toMatch(/^[0-9a-f]{16}$/);
    expect(JSON.parse(readFileSync(built.hashFile, "utf8"))).toMatchObject({
      engineHash: built.engineHash,
      engineHashFull: built.engineHashFull,
      release: "17",
    });
  }, 90_000);

  it("embeds the full engineHash in the jar", () => {
    const { jar, engineHashFull } = getBuilt();
    const into = join(scratch, "extract");
    mkdirSync(into, { recursive: true });
    const extract = spawnSync(tool("jar"), ["--extract", "--file", jar, "farmbots/cli/engine-hash.txt"], {
      cwd: into,
      encoding: "utf8",
    });
    expect(extract.status, extract.stderr).toBe(0);
    expect(readFileSync(join(into, "farmbots", "cli", "engine-hash.txt"), "utf8").trim()).toBe(engineHashFull);
  }, 60_000);

  it("is an explicit module that exports only farmbots.api", () => {
    const described = spawnSync(tool("jar"), ["--describe-module", "--file", getBuilt().jar], { encoding: "utf8" });
    expect(described.status, described.stderr).toBe(0);
    const lines = described.stdout.split("\n").map((line) => line.trim());
    expect(lines[0]).toMatch(/^farmbots jar:file:.*!\/module-info\.class$/);
    expect(lines.filter((line) => line.startsWith("exports "))).toEqual(["exports farmbots.api"]);
    expect(lines).toContain("main-class farmbots.cli.Main");
  }, 60_000);

  it("gives a byte-identical jar from a copy of the sources and content with newer timestamps", () => {
    const original = getBuilt();
    const copySrc = join(scratch, "copy", "engine", "src");
    cpSync(join(REPO_ROOT, "engine", "src"), copySrc, { recursive: true });
    cpSync(join(REPO_ROOT, "content"), join(scratch, "copy", "content"), { recursive: true });
    const later = new Date(Date.now() + ONE_DAY_MS);
    for (const file of listJavaSources(copySrc)) utimesSync(join(copySrc, file), later, later);

    const rebuilt = buildEngine({ root: join(scratch, "copy"), outDir: join(scratch, "build-copy") });
    expect(rebuilt.engineHashFull).toBe(original.engineHashFull);
    expect(sha256(rebuilt.jar)).toBe(sha256(original.jar));
  }, 90_000);

  it("generates the content registry first: the jar holds ContentIndex, built from the content it was given", () => {
    const listed = spawnSync(tool("jar"), ["--list", "--file", getBuilt().jar], { encoding: "utf8" });
    expect(listed.status, listed.stderr).toBe(0);
    expect(listed.stdout.split("\n")).toContain("farmbots/content/ContentIndex.class");
  }, 60_000);

  it("refuses content that breaks the schema before it empties the output folder, naming the file", () => {
    const root = join(scratch, "bad-content");
    cpSync(join(REPO_ROOT, "engine", "src"), join(root, "engine", "src"), { recursive: true });
    cpSync(join(REPO_ROOT, "content"), join(root, "content"), { recursive: true });
    const spec = join(root, "content", "islands", "home-farm", "objectives", "first-sprout", "spec.json");
    writeFileSync(spec, readFileSync(spec, "utf8").replace('"caseCount": 20', '"caseCount": 41'));
    const outDir = join(scratch, "out-bad-content");
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, "keep.txt"), "an earlier build");
    expect(() => buildEngine({ root, outDir })).toThrow(/first-sprout\/spec\.json.*caseCount/);
    expect(existsSync(join(outDir, "keep.txt"))).toBe(true);
  }, 60_000);

  it("runs as the farmbots module and reports the same engineHash", () => {
    const { jar, engineHash } = getBuilt();
    const run = runMain(jar, ["--version"]);
    expect(run.status, run.stderr).toBe(0);
    expect(JSON.parse(run.stdout)).toMatchObject({ engine: "farmbots", engineHash });
  }, 60_000);

  it("exits 2 with a one-line error for unsupported arguments", () => {
    const run = runMain(getBuilt().jar, ["--bogus"]);
    expect(run.status).toBe(EXIT_INFRA);
    expect(run.stdout).toBe("");
    expect(run.stderr.trim().split("\n")).toHaveLength(1);
  }, 60_000);

  it("exits 2 with a one-line error when the engineHash resource is missing", () => {
    // classes/ is the jar's content as an exploded module; drop the resource from a copy of it.
    const classes = join(scratch, "classes-without-hash");
    cpSync(join(dirname(getBuilt().jar), "classes"), classes, { recursive: true });
    rmSync(join(classes, "farmbots", "cli", "engine-hash.txt"));
    const run = runMain(classes, ["--version"]);
    expect(run.status).toBe(EXIT_INFRA);
    expect(run.stdout).toBe("");
    expect(run.stderr).toMatch(/engine-hash\.txt/);
    expect(run.stderr.trim().split("\n")).toHaveLength(1);
  }, 60_000);
});

describe.skipIf(runJdkTests)("buildEngine with the pinned JDK 17", () => {
  it("SKIPPED: no JDK 17 on this machine and ALLOW_NO_JDK=1", () => {});
});
