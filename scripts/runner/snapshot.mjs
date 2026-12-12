#!/usr/bin/env node
// Builds golden snapshot G for the Vercel Sandbox runner (AGENTS.md §5.2, M1 step 7) and records its id in
// runner/snapshot.json. Port of spike S1's G-jlink-cds builder (spikes/s1-sandbox/s1.mjs, installJlinkRuntime),
// with the Corretto archive pinned (scripts/runner/corretto.mjs) instead of "latest".
//
// Usage: npm run runner:snapshot [-- --replace] [-- --network-allow-all]
//   --replace            overwrite an existing runner/snapshot.json; the superseded id is printed. The old
//                        snapshot is never deleted here: deleting snapshots is the user's call.
//   --network-allow-all  give the build sandbox the default open network instead of the Corretto allowlist
//                        (use only if the allowlist blocks the download redirect).
//
// Needs a Vercel login for the project: VERCEL_OIDC_TOKEN in .env.local and the ids in .vercel/project.json.
// Neither is ever printed. This script spends Sandbox time (about 2 minutes of one vCPU): the user runs it.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CORRETTO } from "./corretto.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const SNAPSHOT_FILE = join("runner", "snapshot.json");
export const JLINK_MODULES = ["java.se", "jdk.compiler", "jdk.jdi", "jdk.jdwp.agent", "jdk.zipfs", "jdk.unsupported"];
export const JRE_DIR = "/opt/farmbots-jre";
const MINUTE = 60_000;
const BUILD_TIMEOUT_MS = 15 * MINUTE;
const NO_EXPIRY = 0; // SDK 2.2.1: `expiration: 0` means the snapshot never expires
const TAGS = { purpose: "farm-bots-golden-snapshot" };
// Hosts the pinned download needs: the corretto.aws entry point and the CDN it redirects to.
export const DOWNLOAD_ALLOWLIST = ["corretto.aws", "*.corretto.aws", "*.cloudfront.net"];

export class SnapshotExistsError extends Error {
  constructor(file, id) {
    super(`${file} already records snapshot ${id ?? "(unreadable)"}. Pass --replace to overwrite it; the old snapshot is not deleted.`);
    this.name = "SnapshotExistsError";
  }
}

/** The shell script run inside the build sandbox (as root): tmpfs download, sha256 check, jlink, link. */
export function buildScript(corretto = CORRETTO, modules = JLINK_MODULES) {
  return [
    "set -eux",
    "mkdir -p /mnt/jdk",
    "mount -t tmpfs -o size=1200m tmpfs /mnt/jdk",
    `curl -fsSL -o /mnt/jdk/jdk.tgz ${corretto.url}`,
    `echo "${corretto.sha256}  /mnt/jdk/jdk.tgz" | sha256sum -c -`,
    "mkdir /mnt/jdk/x",
    "tar -xzf /mnt/jdk/jdk.tgz -C /mnt/jdk/x --strip-components=1",
    // --strip-java-debug-attributes, not --strip-debug: the latter needs objcopy, which the image lacks.
    // --generate-cds-archive restores the default CDS archive a plain jlink image lacks (faster JVM start).
    `/mnt/jdk/x/bin/jlink --add-modules ${modules.join(",")} --strip-java-debug-attributes --no-man-pages --no-header-files --generate-cds-archive --output ${JRE_DIR}`,
    `ln -sf ${JRE_DIR}/bin/java /usr/local/bin/java`,
    "umount /mnt/jdk",
  ].join("\n");
}

/** The record stored in runner/snapshot.json. `sizeBytes` is included only when the API reports a number. */
export function snapshotRecord({ snapshotId, createdAt, javaVersion, sizeBytes, corretto = CORRETTO, modules = JLINK_MODULES }) {
  const record = {
    snapshotId,
    createdAt,
    corretto: { version: corretto.version, url: corretto.url, sha256: corretto.sha256 },
    jlinkModules: [...modules],
    javaVersion,
  };
  if (typeof sizeBytes === "number" && Number.isFinite(sizeBytes)) record.sizeBytes = sizeBytes;
  return record;
}

/** The id recorded in an existing snapshot file, or null when it is missing or unreadable. */
export function readRecordedId(file) {
  if (!existsSync(file)) return null;
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8"));
    return typeof parsed?.snapshotId === "string" ? parsed.snapshotId : null;
  } catch {
    return null;
  }
}

/**
 * Throws SnapshotExistsError when `file` exists and `replace` is false. Otherwise returns the id that a
 * write would supersede (null when there is none). Called before any sandbox is created.
 */
export function checkWritable(file, replace) {
  if (!existsSync(file)) return { superseded: null };
  const id = readRecordedId(file);
  if (!replace) throw new SnapshotExistsError(file, id);
  return { superseded: id };
}

/** Writes the record (after the same overwrite check) and returns the superseded id, if any. */
export function writeSnapshotFile(file, record, { replace = false } = {}) {
  const { superseded } = checkWritable(file, replace);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
  return { superseded };
}

/** KEY=VALUE lines of a dotenv file; quotes stripped; comments and blanks skipped. Values are never logged. */
export function parseDotenv(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match || match[1] === undefined) continue;
    let value = match[2] ?? "";
    if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
    out[match[1]] = value;
  }
  return out;
}

/**
 * token from the environment, else from .env.local (an explicitly set variable wins, as with dotenv); team and
 * project ids from .vercel/project.json. Throws without printing values.
 */
export function loadCredentials(root = ROOT, env = process.env) {
  const envFile = join(root, ".env.local");
  const fromFile = existsSync(envFile) ? parseDotenv(readFileSync(envFile, "utf8")) : {};
  const token = env.VERCEL_OIDC_TOKEN || fromFile.VERCEL_OIDC_TOKEN;
  if (!token) throw new Error("VERCEL_OIDC_TOKEN not found in the environment or .env.local (run `vercel env pull`).");
  const projectFile = join(root, ".vercel", "project.json");
  if (!existsSync(projectFile)) throw new Error(".vercel/project.json not found (run `vercel link`).");
  const project = JSON.parse(readFileSync(projectFile, "utf8"));
  if (!project.projectId || !project.orgId) throw new Error(".vercel/project.json lacks projectId or orgId.");
  return { token, teamId: project.orgId, projectId: project.projectId };
}

async function sh(sandbox, cmd, args, opts = {}) {
  const result = await sandbox.runCommand({ cmd, args, ...opts });
  const [stdout, stderr] = await Promise.all([result.stdout(), result.stderr()]);
  return { exitCode: result.exitCode, stdout: stdout.trim(), stderr: stderr.trim() };
}

export async function main(argv = process.argv.slice(2), root = ROOT) {
  const replace = argv.includes("--replace");
  const allowAll = argv.includes("--network-allow-all");
  const file = join(root, SNAPSHOT_FILE);
  // Fail before spending any Sandbox time.
  const { superseded } = checkWritable(file, replace);
  const credentials = loadCredentials(root);
  const { Sandbox } = await import("@vercel/sandbox");

  const startedAt = Date.now();
  const sandbox = await Sandbox.create({
    ...credentials,
    runtime: "node24",
    resources: { vcpus: 1 },
    timeout: BUILD_TIMEOUT_MS,
    persistent: false,
    networkPolicy: allowAll ? "allow-all" : { allow: DOWNLOAD_ALLOWLIST },
    tags: TAGS,
  });
  let snapshotTaken = false;
  try {
    const build = await sh(sandbox, "sh", ["-c", buildScript()], { sudo: true });
    if (build.exitCode !== 0) {
      throw new Error(`jlink runtime build failed (exit ${build.exitCode}): stdout: ${build.stdout.slice(-1500)} | stderr: ${build.stderr.slice(-1500)}`);
    }
    const version = await sh(sandbox, "java", ["-version"]);
    if (version.exitCode !== 0) throw new Error(`java -version failed: ${version.stderr.slice(-500)}`);
    const javaVersion = version.stderr.split("\n")[0] ?? "";
    if (!javaVersion.includes(CORRETTO.version.split(".").slice(0, 4).join("."))) {
      throw new Error(`Unexpected java -version line: ${javaVersion}`);
    }
    const modules = (await sh(sandbox, "java", ["--list-modules"])).stdout;
    for (const required of ["jdk.compiler", "jdk.jdi"]) {
      if (!new RegExp(`^${required}@`, "m").test(modules)) throw new Error(`Runtime lacks ${required}`);
    }
    const snapshot = await sandbox.snapshot({ expiration: NO_EXPIRY }); // also stops the sandbox
    snapshotTaken = true;
    const record = snapshotRecord({
      snapshotId: snapshot.snapshotId,
      createdAt: snapshot.createdAt instanceof Date ? snapshot.createdAt.toISOString() : new Date().toISOString(),
      javaVersion,
      sizeBytes: snapshot.sizeBytes,
    });
    try {
      writeSnapshotFile(file, record, { replace });
    } catch (error) {
      // The snapshot exists and costs storage: say its id so it is not lost.
      console.error(`snapshot ${snapshot.snapshotId} was created but ${SNAPSHOT_FILE} was not written: ${error.message}`);
      throw error;
    }
    console.log(`snapshot ${snapshot.snapshotId} written to ${SNAPSHOT_FILE} (${javaVersion}, ${Math.round((Date.now() - startedAt) / 1000)} s)`);
    if (superseded) console.log(`superseded snapshot (not deleted; deleting is your call): ${superseded}`);
  } finally {
    if (!snapshotTaken) await sandbox.stop().catch((error) => console.error(`sandbox stop failed: ${error.message}`));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`runner:snapshot: ${error.message}`);
    process.exit(1);
  });
}
