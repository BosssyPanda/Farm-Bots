#!/usr/bin/env node
// Pins the Farm Bots Java toolchain to JDK 17 (Amazon Corretto 17, the same JDK the
// Vercel Sandbox snapshot uses), so local builds never drift to another installed JDK.
//
// Usage:
//   node scripts/java-env.mjs <command> [args...]  run <command> with JAVA_HOME and PATH pinned to JDK 17
//   node scripts/java-env.mjs --print              print the resolved JAVA_HOME
//
// Resolution order: $JAVA_HOME when it is a JDK 17 (any platform, including the Linux Vercel build image),
// then `/usr/libexec/java_home -v 17` on macOS only.
// Anything else exits 1 with a named JavaToolchainError message.

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { delimiter, join } from "node:path";
import { pathToFileURL } from "node:url";

export const REQUIRED_JAVA_MAJOR = 17;

export class JavaToolchainError extends Error {
  constructor(message) {
    super(message);
    this.name = "JavaToolchainError";
  }
}

/** Major version from `java -version` output: "17.0.21.1" -> 17, "1.8.0_392" -> 8, "21" -> 21. */
export function parseJavaMajor(versionOutput) {
  const match = /version "(\d+)(?:\.(\d+))?/.exec(versionOutput ?? "");
  if (!match) return null;
  const first = Number(match[1]);
  return first === 1 && match[2] !== undefined ? Number(match[2]) : first;
}

/** Major version of the `java` binary under a JDK home, or null when there is none. */
export function javaMajorAt(javaHome) {
  const javaBin = join(javaHome, "bin", "java");
  if (!existsSync(javaBin)) return null;
  const run = spawnSync(javaBin, ["-version"], { encoding: "utf8" });
  return parseJavaMajor(`${run.stderr ?? ""}${run.stdout ?? ""}`);
}

/** macOS only: the home of an installed JDK 17, or null. */
export function macJavaHome17() {
  if (process.platform !== "darwin") return null;
  try {
    const home = execFileSync("/usr/libexec/java_home", ["-v", String(REQUIRED_JAVA_MAJOR)], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return home || null;
  } catch {
    return null;
  }
}

/**
 * Resolve a JDK 17 home. Throws JavaToolchainError (naming what was tried) when none exists.
 * `findMacHome` and `majorAt` are injectable for tests.
 */
export function resolveJava17({ env = process.env, findMacHome = macJavaHome17, majorAt = javaMajorAt } = {}) {
  const tried = [];
  if (env.JAVA_HOME) {
    const major = majorAt(env.JAVA_HOME);
    if (major === REQUIRED_JAVA_MAJOR) return env.JAVA_HOME;
    tried.push(`JAVA_HOME=${env.JAVA_HOME} (${major === null ? "no java binary" : `Java ${major}`})`);
  }
  const macHome = findMacHome();
  if (macHome && majorAt(macHome) === REQUIRED_JAVA_MAJOR) return macHome;
  tried.push(macHome ? `java_home -v 17 -> ${macHome} (not Java 17)` : process.platform === "darwin" ? "java_home -v 17 (no JDK 17 found)" : "java_home -v 17 (not available on this platform; no JDK 17 found)");
  throw new JavaToolchainError(
    `Farm Bots needs JDK ${REQUIRED_JAVA_MAJOR} (Amazon Corretto 17, the same JDK as the Vercel Sandbox). ` +
      `Tried: ${tried.join("; ")}. Install Corretto 17 into ~/Library/Java/JavaVirtualMachines ` +
      `or point JAVA_HOME at a JDK 17.`,
  );
}

/** A new environment with JAVA_HOME and PATH pinned to the given JDK home. */
export function pinnedEnv(javaHome, env = process.env) {
  return { ...env, JAVA_HOME: javaHome, PATH: `${join(javaHome, "bin")}${delimiter}${env.PATH ?? ""}` };
}

function main(argv) {
  let javaHome;
  try {
    javaHome = resolveJava17();
  } catch (error) {
    if (!(error instanceof JavaToolchainError)) throw error;
    console.error(`java-env: ${error.message}`);
    process.exit(1);
  }
  if (argv.length === 0 || argv[0] === "--print") {
    console.log(javaHome);
    return;
  }
  const child = spawnSync(argv[0], argv.slice(1), { stdio: "inherit", env: pinnedEnv(javaHome) });
  if (child.error) {
    console.error(`java-env: could not start "${argv[0]}": ${child.error.message}`);
    process.exit(127);
  }
  process.exit(child.status ?? 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2));
}
