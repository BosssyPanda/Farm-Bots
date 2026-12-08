#!/usr/bin/env node
// Builds the sealed `farmbots` engine module (engine/src) into build/farmbots/farmbots.jar,
// with engineHash in build/farmbots/engine-hash.json and inside the jar (AGENTS.md §8, M1 step 1).
//
// Usage: npm run engine:build
// Pins JDK 17 itself (scripts/java-env.mjs) and also checks that the JDK has javac and jar and that
// its javac is 17, so a bare runtime or a JDK whose java and javac differ fails with a named
// JavaToolchainError instead of a confusing or mixed build. javac runs with -Xlint:all -Werror,
// which is safe only because the JDK is pinned, and with its heap capped at 512 MB (machine rule).
// Before compiling it runs content:gen (scripts/content/gen.mjs, M1 step 5a), so the jar always holds
// the ContentIndex of the content it was built from; content that breaks the schema stops the build
// before the output folder is touched. The v1 flat engine (engine/*.java) still builds with
// `npm run engine:build:v1` for the objectives not yet ported.

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { generateContent } from "./content/gen.mjs";
import { JavaToolchainError, REQUIRED_JAVA_MAJOR, pinnedEnv, resolveJava17 } from "./java-env.mjs";
import { ENGINE_RELEASE, computeEngineHash, listJavaSources } from "./lib/engine-hash.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MAIN_CLASS = "farmbots.cli.Main";
const HASH_RESOURCE = "farmbots/cli/engine-hash.txt";
// javac -Xlint:all can print a lot; spawnSync's 1 MB default would cut it off with ENOBUFS.
const MAX_TOOL_OUTPUT_BYTES = 64 * 1024 * 1024;
// Fixed entry timestamps, so the same sources and javac always give the same jar bytes.
export const JAR_DATE = "2000-01-01T00:00:00Z";
// javac's own heap cap (machine rule, 2026-12-07): builds share the machine with other lanes.
export const JAVAC_HEAP = "-J-Xmx512m";
/** The one package the module exports; every other engine package needs --add-exports in tests and tools. */
export const API_PACKAGE = "farmbots.api";

/** The javac arguments that compile sources into classes: release 17, every lint an error, no annotation processing. */
export function javacArgs(classes, sources) {
  return [JAVAC_HEAP, "--release", ENGINE_RELEASE, "-encoding", "UTF-8", "-Xlint:all", "-Werror", "-proc:none", "-d", classes, ...sources];
}

/**
 * The farmbots module's packages, from the folders of engine/src that hold .java files, sorted: tests and the
 * content tool derive their --add-exports and --add-opens from this, so a new package needs no hand-kept list.
 */
export function enginePackages(root = ROOT) {
  const packages = new Set(listJavaSources(join(root, "engine", "src")).map((file) => file.split("/").slice(0, -1).join(".")));
  // module-info.java sits at the root of engine/src, in no package.
  packages.delete("");
  return [...packages].sort();
}

/** --add-exports for every engine package but the exported API, to the unnamed module (tests and tools only). */
export function addExports(root = ROOT) {
  return enginePackages(root)
    .filter((pkg) => pkg !== API_PACKAGE)
    .flatMap((pkg) => ["--add-exports", `farmbots/${pkg}=ALL-UNNAMED`]);
}

/** Major version from `javac -version` output: "javac 17.0.21" -> 17, "javac 1.8.0_392" -> 8. */
export function parseJavacMajor(output) {
  const match = /javac (\d+)(?:\.(\d+))?/.exec(output ?? "");
  if (!match) return null;
  const first = Number(match[1]);
  return first === 1 && match[2] !== undefined ? Number(match[2]) : first;
}

function run(command, args, env) {
  const result = spawnSync(command, args, { env, encoding: "utf8", maxBuffer: MAX_TOOL_OUTPUT_BYTES });
  if (result.error) throw new Error(`engine-build: ${command} failed: ${result.error.message}`);
  return result;
}

/** How a finished tool run ended, for error messages: "exit 1" or "killed by SIGKILL". */
function outcome(result) {
  return result.signal ? `killed by ${result.signal}` : `exit ${result.status}`;
}

/** The build empties its output folder first, so it refuses the root itself or any folder containing it. */
function checkOutputFolder(out, root) {
  const rootPath = resolve(root);
  const outPrefix = out.endsWith(sep) ? out : `${out}${sep}`;
  if (out === rootPath || rootPath.startsWith(outPrefix)) {
    throw new Error(`engine-build: refusing output folder ${out}: it is ${rootPath} or contains it`);
  }
}

/** Every file under dir, as POSIX paths relative to dir, sorted (stable jar entry order). */
function listFiles(dir) {
  const files = [];
  const walk = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) files.push(relative(dir, full).split(sep).join("/"));
    }
  };
  walk(dir);
  return files.sort();
}

/**
 * Builds the engine jar. Everything is injectable for tests:
 * root (repo root), outDir (default build/farmbots), env, resolveJavaHome (default: the JDK 17 pin).
 * Returns { jar, hashFile, engineHash, engineHashFull, javacVersion, elapsedMs }.
 */
export function buildEngine({ root = ROOT, outDir, env = process.env, resolveJavaHome = resolveJava17 } = {}) {
  const startedAt = performance.now();
  const out = resolve(outDir ?? join(root, "build", "farmbots"));
  checkOutputFolder(out, root);

  const javaHome = resolveJavaHome({ env });
  const javac = join(javaHome, "bin", "javac");
  const jarTool = join(javaHome, "bin", "jar");
  const missing = [javac, jarTool].filter((tool) => !existsSync(tool));
  if (missing.length > 0) {
    throw new JavaToolchainError(`engine:build needs a full JDK ${REQUIRED_JAVA_MAJOR}; missing ${missing.join(", ")}.`);
  }
  const toolEnv = pinnedEnv(javaHome, env);

  const version = run(javac, ["-version"], toolEnv);
  const javacVersion = `${version.stdout ?? ""}${version.stderr ?? ""}`.trim();
  if (version.status !== 0 || parseJavacMajor(javacVersion) !== REQUIRED_JAVA_MAJOR) {
    throw new JavaToolchainError(
      `engine:build needs javac ${REQUIRED_JAVA_MAJOR}; ${javac} reports "${javacVersion || "nothing"}".`,
    );
  }

  // ContentIndex.java is generated into engine/src, so it is part of engineHash.
  generateContent({ root });

  const srcRoot = join(root, "engine", "src");
  const classes = join(out, "classes");
  const hash = computeEngineHash({ srcRoot, javacVersion, release: ENGINE_RELEASE });

  rmSync(out, { recursive: true, force: true });
  mkdirSync(classes, { recursive: true });

  const sources = hash.files.map((file) => join(srcRoot, file));
  const compile = run(javac, javacArgs(classes, sources), toolEnv);
  if (compile.status !== 0) {
    throw new Error(`engine-build: javac failed (${outcome(compile)})\n${compile.stdout}${compile.stderr}`);
  }

  const resource = join(classes, ...HASH_RESOURCE.split("/"));
  mkdirSync(dirname(resource), { recursive: true });
  writeFileSync(resource, `${hash.full}\n`);

  const jar = join(out, "farmbots.jar");
  const entries = listFiles(classes).flatMap((file) => ["-C", classes, file]);
  const pack = run(jarTool, ["--create", "--file", jar, "--main-class", MAIN_CLASS, `--date=${JAR_DATE}`, ...entries], toolEnv);
  if (pack.status !== 0) {
    throw new Error(`engine-build: jar failed (${outcome(pack)})\n${pack.stdout}${pack.stderr}`);
  }

  const hashFile = join(out, "engine-hash.json");
  const record = {
    engineHash: hash.short,
    engineHashFull: hash.full,
    javacVersion,
    release: ENGINE_RELEASE,
    builtAt: new Date().toISOString(),
  };
  writeFileSync(hashFile, `${JSON.stringify(record, null, 2)}\n`);

  return {
    jar,
    hashFile,
    engineHash: hash.short,
    engineHashFull: hash.full,
    javacVersion,
    elapsedMs: Math.round(performance.now() - startedAt),
  };
}

function main() {
  try {
    const built = buildEngine();
    console.log(`engine-build: ${relative(ROOT, built.jar)} engineHash=${built.engineHash} (${built.elapsedMs} ms)`);
  } catch (error) {
    console.error(error instanceof JavaToolchainError ? `engine-build: ${error.message}` : error.message);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
