#!/usr/bin/env node
// Vercel's build command (vercel.ts `buildCommand`, M1 step 7). Bug S4: Vercel used to run only `next build`, so
// build/farmbots/farmbots.jar never existed there and the sandbox runner had no engine to upload.
//
// Steps: (1) find a JDK 17; on a machine that has none (the Linux build image) download the pinned Corretto
// archive into node_modules/.cache/farmbots-jdk/, sha256-verify it, extract it, reuse it while its sha256
// still matches; (2) `npm run engine:build`; (3) `npm run build`. Any failure exits non-zero with one line
// naming the step. On a machine with the pinned JDK (macOS dev) it just runs both builds.

import { spawnSync } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { JavaToolchainError, javaMajorAt, pinnedEnv, REQUIRED_JAVA_MAJOR, resolveJava17 } from "../java-env.mjs";
import { CORRETTO, matchesSha256, verifySha256 } from "./corretto.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const JDK_CACHE_DIR = join("node_modules", ".cache", "farmbots-jdk");

export class BuildStepError extends Error {
  constructor(step, detail) {
    super(`vercel-build: step "${step}" failed${detail ? `: ${detail}` : ""}`);
    this.name = "BuildStepError";
    this.step = step;
  }
}

/** Streams a URL to a file (the real downloader; tests inject their own). */
export async function downloadFile(url, destination) {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`GET ${url} answered ${response.status}`);
  await pipeline(Readable.fromWeb(response.body), createWriteStream(destination));
}

/** Extracts a .tar.gz with the system tar, dropping the archive's top folder (the real extractor). */
export function extractTarball(archive, destination) {
  mkdirSync(destination, { recursive: true });
  const result = spawnSync("tar", ["-xzf", archive, "-C", destination, "--strip-components=1"], { stdio: "inherit" });
  if (result.status !== 0) throw new Error(`tar exited ${result.status ?? result.error?.message}`);
}

/**
 * The pinned Corretto JDK home under `cacheDir`: reuses a cached archive whose sha256 still matches (no
 * download), verifies a fresh download before keeping it, and reuses an extracted JDK that reports Java 17.
 * Only linux-x64 has a pinned archive.
 */
export async function provisionJdk({
  cacheDir,
  platform = process.platform,
  arch = process.arch,
  download = downloadFile,
  extract = extractTarball,
  majorAt = javaMajorAt,
  log = console.log,
  corretto = CORRETTO,
}) {
  if (platform !== corretto.platform || arch !== corretto.arch) {
    throw new JavaToolchainError(
      `no JDK ${REQUIRED_JAVA_MAJOR} found and the pinned Corretto ${corretto.version} archive is for ${corretto.platform}-${corretto.arch}, not ${platform}-${arch}. Install Corretto 17 or set JAVA_HOME.`,
    );
  }
  const archive = join(cacheDir, `corretto-${corretto.version}-${corretto.platform}-${corretto.arch}.tar.gz`);
  const home = join(cacheDir, `corretto-${corretto.version}`);
  mkdirSync(cacheDir, { recursive: true });
  if (existsSync(home) && majorAt(home) === REQUIRED_JAVA_MAJOR && (await matchesSha256(archive, corretto.sha256))) {
    log(`vercel-build: reusing cached JDK ${home}`);
    return home;
  }
  if (await matchesSha256(archive, corretto.sha256)) {
    log(`vercel-build: reusing cached archive ${archive}`);
  } else {
    log(`vercel-build: downloading Corretto ${corretto.version}`);
    const partial = `${archive}.part`;
    rmSync(partial, { force: true });
    await download(corretto.url, partial);
    try {
      await verifySha256(partial, corretto.sha256);
    } catch (error) {
      rmSync(partial, { force: true });
      throw error;
    }
    renameSync(partial, archive);
  }
  rmSync(home, { recursive: true, force: true });
  extract(archive, home);
  if (majorAt(home) !== REQUIRED_JAVA_MAJOR) {
    throw new JavaToolchainError(`extracted ${home} but it is not a JDK ${REQUIRED_JAVA_MAJOR}.`);
  }
  return home;
}

/**
 * Runs the Vercel build. Returns the process exit code (0 on success); logs one line naming a failed step.
 * `spawn(command, args, {env, cwd})` returns {status}; everything else is injectable for tests.
 */
export async function runVercelBuild({
  root = ROOT,
  env = process.env,
  resolveJava = resolveJava17,
  provision = provisionJdk,
  spawn = (command, args, options) => spawnSync(command, args, { stdio: "inherit", ...options }),
  log = console.log,
  logError = console.error,
} = {}) {
  let javaHome;
  try {
    try {
      javaHome = resolveJava({ env });
    } catch (error) {
      if (!(error instanceof JavaToolchainError)) throw error;
      log(`vercel-build: no JDK ${REQUIRED_JAVA_MAJOR} on this machine (${error.message.split(" Tried:")[0]})`);
      javaHome = await provision({ cacheDir: join(root, JDK_CACHE_DIR), log });
    }
  } catch (error) {
    logError(new BuildStepError("jdk", error.message).message);
    return 1;
  }
  const childEnv = pinnedEnv(javaHome, env);
  for (const script of ["engine:build", "build"]) {
    const run = spawn("npm", ["run", script], { env: childEnv, cwd: root });
    if (run.status !== 0) {
      logError(new BuildStepError(`npm run ${script}`, `exit ${run.status ?? run.error?.message ?? "unknown"}`).message);
      return run.status || 1;
    }
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runVercelBuild().then((code) => process.exit(code));
}
