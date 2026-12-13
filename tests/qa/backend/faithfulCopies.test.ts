// @vitest-environment node
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Backend's handoff 4 code under fixtures/engine/backend/lib is a faithful copy of backend's bytes:
 * reversing each sidecar's import-prefix rewrite restores them (sourceSha256), the placed bytes match the
 * sidecar's sha256, every copy has a sidecar, and the copies import only each other. The audit runs on the
 * files as placed, then on altered copies in memory, so each check is shown to fail when it should.
 */

const ROOT = path.join(process.cwd(), "fixtures", "engine", "backend");
const LIB = path.join(ROOT, "lib");
const ENVELOPES = path.join(ROOT, "envelopes");
const SIDECAR = ".meta.json";
const SOURCE_PREFIX = "@/lib/";
const COPY_PREFIX = "@/fixtures/engine/backend/lib/";
/** The 10 files of backend's README ("Files"), relative to lib/. */
const README_COPIES = [
  "client/runController.ts",
  "client/saveStore.ts",
  "game/progress.ts",
  "game/registry.ts",
  "runner/contract.ts",
  "save/actions.ts",
  "save/schema.ts",
  "save/storage.ts",
  "save/transfer.ts",
  "save/types.ts",
];
/** Every module specifier: `from "x"`, `import "x"` and `import("x")`. */
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)["']([^"']+)["']/g;
const SHA256_HEX = /^[0-9a-f]{64}$/;

interface CopyEntry {
  /** Relative to lib/, with forward slashes. */
  readonly file: string;
  readonly text: string;
  /** The parsed sidecar, or null when the copy has none. */
  readonly sidecar: unknown;
}

const sha256 = (bytes: string | Buffer): string => createHash("sha256").update(bytes).digest("hex");

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

const relative = (full: string): string => path.relative(LIB, full).split(path.sep).join("/");

function readCopies(): { readonly entries: CopyEntry[]; readonly orphanSidecars: string[] } {
  const files = walk(LIB);
  const code = files.filter((file) => !file.endsWith(SIDECAR));
  const entries = code.map((file): CopyEntry => {
    const sidecarPath = `${file}${SIDECAR}`;
    const sidecar: unknown = existsSync(sidecarPath) ? JSON.parse(readFileSync(sidecarPath, "utf8")) : null;
    return { file: relative(file), text: readFileSync(file, "utf8"), sidecar };
  });
  const orphanSidecars = files
    .filter((file) => file.endsWith(SIDECAR) && !code.includes(file.slice(0, -SIDECAR.length)))
    .map(relative);
  return { entries, orphanSidecars };
}

/** Where a specifier points inside lib/ ("save/types.ts"), or null when it leaves the copy tree. */
function target(entry: CopyEntry, specifier: string): string | null {
  if (specifier.startsWith(COPY_PREFIX)) return `${specifier.slice(COPY_PREFIX.length)}.ts`;
  if (!specifier.startsWith(".")) return null;
  return `${path.posix.join(path.posix.dirname(entry.file), specifier)}.ts`;
}

function sidecarProblems(entry: CopyEntry): string[] {
  const { sidecar } = entry;
  if (sidecar === null) return [`${entry.file} has no sidecar`];
  if (!isRecord(sidecar) || !isRecord(sidecar.rewrite)) return [`${entry.file}: the sidecar has no rewrite`];
  const { sourceSha256, sha256: placedSha256, rewrite } = sidecar;
  const problems: string[] = [];
  if (rewrite.from !== SOURCE_PREFIX || rewrite.to !== COPY_PREFIX) problems.push(`${entry.file}: the rewrite is not ${SOURCE_PREFIX} to ${COPY_PREFIX}`);
  if (typeof sourceSha256 !== "string" || !SHA256_HEX.test(sourceSha256)) problems.push(`${entry.file}: no sourceSha256`);
  if (typeof placedSha256 !== "string" || !SHA256_HEX.test(placedSha256)) problems.push(`${entry.file}: no sha256`);
  if (sha256(entry.text) !== placedSha256) problems.push(`${entry.file}: the placed bytes do not match sha256`);
  if (sha256(entry.text.split(COPY_PREFIX).join(SOURCE_PREFIX)) !== sourceSha256) {
    problems.push(`${entry.file}: reversing the rewrite does not restore backend's bytes`);
  }
  return problems;
}

/** Every problem with a set of copies; empty when they are faithful. */
function audit(entries: ReadonlyArray<CopyEntry>): string[] {
  const files = new Set(entries.map((entry) => entry.file));
  return entries.flatMap((entry) => {
    const imports = [...entry.text.matchAll(SPECIFIER)].map((match) => match[1]);
    const outside = imports
      .filter((specifier) => {
        const resolved = target(entry, specifier);
        return resolved === null || !files.has(resolved);
      })
      .map((specifier) => `${entry.file} imports ${specifier}, outside the copy set`);
    return [...sidecarProblems(entry), ...outside];
  });
}

const PLACED = readCopies();

/** The placed copies with one entry changed. */
function altered(file: string, change: (entry: CopyEntry) => CopyEntry): CopyEntry[] {
  return PLACED.entries.map((entry) => (entry.file === file ? change(entry) : entry));
}

describe("backend's handoff 4 copies as placed", () => {
  it("are exactly the 10 files of backend's README, each with a sidecar and no stray sidecar", () => {
    expect(PLACED.entries.map((entry) => entry.file).sort()).toEqual(README_COPIES);
    expect(PLACED.entries.filter((entry) => entry.sidecar === null)).toEqual([]);
    expect(PLACED.orphanSidecars).toEqual([]);
  });

  it("are faithful: placed bytes, backend's bytes after the rewrite is reversed, imports inside the set", () => {
    expect(audit(PLACED.entries)).toEqual([]);
  });

  it("rewrite every backend import: no copy keeps an @/lib/ specifier", () => {
    const kept = PLACED.entries.filter((entry) => [...entry.text.matchAll(SPECIFIER)].some((match) => match[1].startsWith(SOURCE_PREFIX)));
    expect(kept.map((entry) => entry.file)).toEqual([]);
  });
});

describe("the audit fails on an unfaithful copy", () => {
  const FILE = "game/registry.ts";

  it("names one changed byte twice: the placed hash and the reversed source hash", () => {
    const problems = audit(altered(FILE, (entry) => ({ ...entry, text: `${entry.text} ` })));
    expect(problems).toEqual([`${FILE}: the placed bytes do not match sha256`, `${FILE}: reversing the rewrite does not restore backend's bytes`]);
  });

  it("names a copy without a sidecar", () => {
    expect(audit(altered(FILE, (entry) => ({ ...entry, sidecar: null })))).toEqual([`${FILE} has no sidecar`]);
  });

  it.each([
    ["an unrewritten backend path", "@/lib/runner/contract"],
    ["a package", "react"],
    ["a relative file outside the set", "./catalogRegistry"],
  ])("names an import of %s", (_case, specifier) => {
    const problems = audit(altered(FILE, (entry) => ({ ...entry, text: `import "${specifier}";\n${entry.text}` })));
    expect(problems).toContain(`${FILE} imports ${specifier}, outside the copy set`);
  });
});

describe("the 8 real envelopes as placed", () => {
  const envelopes = readdirSync(ENVELOPES).filter((name) => name.endsWith(".json") && !name.endsWith(SIDECAR));

  it("are the reference and starter replies of the 4 objectives", () => {
    const objectives = ["first-sprout", "harvest-til-done", "split-the-harvest", "sweep-the-field"];
    expect(envelopes.sort()).toEqual(objectives.flatMap((id) => [`${id}.reference.json`, `${id}.starter.json`]));
  });

  it.each(envelopes)("%s matches its sidecar's sha256 and label", (name) => {
    const sidecar: unknown = JSON.parse(readFileSync(path.join(ENVELOPES, `${name}${SIDECAR}`), "utf8"));
    if (!isRecord(sidecar)) throw new Error(`${name}: the sidecar is not an object`);
    expect(sha256(readFileSync(path.join(ENVELOPES, name)))).toBe(sidecar.sha256);
    expect(sidecar.label).toMatch(/^fixture: real run envelope/);
  });
});
