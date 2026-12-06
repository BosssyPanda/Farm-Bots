// engineHash for the farmbots engine module (AGENTS.md §8, M1 step 1).
// SHA-256 over every engine source (sorted POSIX path, length and bytes), the --release level and
// the `javac -version` output. Hashing sources rather than the jar keeps it independent of zip
// metadata. The javac version is hashed on purpose: a JDK patch change gives a new engineHash, so
// the runner snapshot must be built with the same JDK patch as the engine it serves.
// Shared by scripts/engine-build.mjs and its tests.

import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

export const ENGINE_RELEASE = "17";
export const ENGINE_HASH_LENGTH = 16;

/**
 * Every .java file under srcRoot, as POSIX paths relative to srcRoot, sorted. Dotfiles such as
 * .DS_Store are ignored; any other file or a symlink throws, so nothing is silently left out of
 * the hash or the build.
 */
export function listJavaSources(srcRoot) {
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith(".")) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith(".java")) files.push(relative(srcRoot, full).split(sep).join("/"));
      else throw new Error(`engine-hash: ${full} is not a .java file or a folder; ${srcRoot} may hold only Java sources`);
    }
  };
  walk(srcRoot);
  return files.sort();
}

/** Returns { full, short, files }: the 64-hex hash, its 16-hex prefix, and the hashed files in order. */
export function computeEngineHash({ srcRoot, javacVersion, release = ENGINE_RELEASE }) {
  const files = listJavaSources(srcRoot);
  if (files.length === 0) throw new Error(`engine-hash: no .java files under ${srcRoot}`);
  const hash = createHash("sha256");
  for (const file of files) {
    const bytes = readFileSync(join(srcRoot, file));
    hash.update(`file\0${file}\0${bytes.length}\0`);
    hash.update(bytes);
  }
  hash.update(`release\0${release}\0javac\0${String(javacVersion).trim()}\0`);
  const full = hash.digest("hex");
  return { full, short: full.slice(0, ENGINE_HASH_LENGTH), files };
}
