// JaCoCo 0.8.16 for engine test coverage (user ruling 2026-12-06, AGENTS.md §2 and §10).
// The agent and CLI jars are downloaded from Maven Central into build/tools/ (gitignored) on first
// use and checked against the SHA-256 values pinned below, which were computed from copies whose
// SHA-1 matched Maven Central's published .sha1 files. The jars are never committed.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const JACOCO_VERSION = "0.8.16";
const MAVEN_JACOCO = "https://repo1.maven.org/maven2/org/jacoco";
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

export const JACOCO_JARS = {
  agent: {
    path: `org.jacoco.agent/${JACOCO_VERSION}/org.jacoco.agent-${JACOCO_VERSION}-runtime.jar`,
    sha256: "37ae2f374ad77e85c59c6e5b46565226c3ac3cb460ac19de0bcb844ac2f43e33",
  },
  cli: {
    path: `org.jacoco.cli/${JACOCO_VERSION}/org.jacoco.cli-${JACOCO_VERSION}-nodeps.jar`,
    sha256: "1f2a806225623fbd9f53d1ee0e42a6975323de0adebe01c12fc464ed147d756a",
  },
};

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

/**
 * Returns { agent, cli }: local paths of verified jars under <root>/build/tools/jacoco-<version>/.
 * A jar that is missing or fails its checksum is downloaded again; a download whose SHA-256 does
 * not match the pin throws and writes nothing. `jars` and `fetchImpl` are injectable for tests.
 */
export async function ensureJacoco({ root = ROOT, jars = JACOCO_JARS, fetchImpl = fetch } = {}) {
  const dir = join(root, "build", "tools", `jacoco-${JACOCO_VERSION}`);
  mkdirSync(dir, { recursive: true });
  const paths = {};
  for (const [name, jar] of Object.entries(jars)) {
    const file = join(dir, jar.path.split("/").pop());
    if (!existsSync(file) || sha256(readFileSync(file)) !== jar.sha256) {
      const response = await fetchImpl(`${MAVEN_JACOCO}/${jar.path}`);
      if (!response.ok) throw new Error(`jacoco: download of ${jar.path} failed (HTTP ${response.status})`);
      const bytes = Buffer.from(await response.arrayBuffer());
      const actual = sha256(bytes);
      if (actual !== jar.sha256) throw new Error(`jacoco: ${jar.path} has SHA-256 ${actual}, expected ${jar.sha256}`);
      writeFileSync(`${file}.part`, bytes);
      renameSync(`${file}.part`, file);
    }
    paths[name] = file;
  }
  return paths;
}
