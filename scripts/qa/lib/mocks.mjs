/**
 * The mock register (docs/lanes.md "Mock data"; lane map interface "Fixtures,
 * handoff and the mock register"). Every file under FIXTURE_ROOTS is a fixture
 * and needs a sidecar `<file>.meta.json` = {label, removedBy, provenance, sha256}:
 * non-empty strings, sha256 the data file's own hash in lowercase hex. Extra
 * sidecar keys are allowed and ignored. `scripts/qa/mocks-report.mjs` writes the
 * register; tests/qa/mocks-register.test.ts fails on any problem or a stale register.
 * Types: mocks.d.mts.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/** Folders, relative to the repo root, whose every file is a fixture. */
export const FIXTURE_ROOTS = Object.freeze(["fixtures/engine", "fixtures/ui", "tests/ui/fixtures", "tests/qa/fixtures"]);
export const REGISTER_PATH = "fixtures/MOCKS.generated.md";
export const SIDECAR_SUFFIX = ".meta.json";
export const SIDECAR_FIELDS = Object.freeze(["label", "removedBy", "provenance", "sha256"]);
/** Operating-system clutter that is never a fixture. Anything else without a sidecar is reported. */
export const IGNORED_NAMES = Object.freeze([".DS_Store", ".gitkeep"]);

const SHA256_HEX = /^[0-9a-f]{64}$/;
const SHA_PREFIX_LENGTH = 12;

/** @param {Buffer | string} data */
export function sha256Hex(data) {
  return createHash("sha256").update(data).digest("hex");
}

const toPosix = (rel) => rel.split(path.sep).join("/");

/** Walks one root; returns repo-relative posix paths plus problems for unsupported entries. */
function walk(repoRoot, relDir) {
  const found = { files: [], problems: [] };
  const absDir = path.join(repoRoot, relDir);
  if (!existsSync(absDir)) return found;
  for (const entry of readdirSync(absDir, { withFileTypes: true })) {
    if (IGNORED_NAMES.includes(entry.name)) continue;
    const rel = toPosix(path.join(relDir, entry.name));
    if (rel === REGISTER_PATH) continue;
    if (entry.isDirectory()) {
      const inner = walk(repoRoot, rel);
      found.files.push(...inner.files);
      found.problems.push(...inner.problems);
    } else if (entry.isFile()) {
      found.files.push(rel);
    } else {
      found.problems.push(`${rel}: not a regular file or folder`);
    }
  }
  return found;
}

/**
 * Lists data files and sidecars under the roots, sorted by path.
 * @param {string} repoRoot
 * @param {readonly string[]} [roots]
 */
export function scanFixtures(repoRoot, roots = FIXTURE_ROOTS) {
  const all = roots.map((root) => walk(repoRoot, root));
  const files = all.flatMap((found) => found.files).sort();
  return {
    dataFiles: files.filter((file) => !file.endsWith(SIDECAR_SUFFIX)),
    sidecars: files.filter((file) => file.endsWith(SIDECAR_SUFFIX)),
    problems: all.flatMap((found) => found.problems),
  };
}

/**
 * Validates one parsed sidecar against its data file's hash.
 * @param {unknown} json
 * @param {string} dataSha
 * @param {string} sidecarPath
 */
export function validateSidecar(json, dataSha, sidecarPath) {
  if (typeof json !== "object" || json === null || Array.isArray(json)) {
    return { fields: null, problems: [`${sidecarPath}: must be a JSON object`] };
  }
  const problems = [];
  for (const field of SIDECAR_FIELDS) {
    const value = json[field];
    if (typeof value !== "string" || value.trim() === "") {
      problems.push(`${sidecarPath}: "${field}" must be a non-empty string`);
    }
  }
  if (problems.length > 0) return { fields: null, problems };
  if (!SHA256_HEX.test(json.sha256)) {
    return { fields: null, problems: [`${sidecarPath}: "sha256" must be 64 lowercase hex characters`] };
  }
  if (json.sha256 !== dataSha) {
    const dataPath = sidecarPath.slice(0, -SIDECAR_SUFFIX.length);
    return { fields: null, problems: [`${sidecarPath}: sha256 ${json.sha256} does not match ${dataPath} (${dataSha})`] };
  }
  const { label, removedBy, provenance, sha256 } = json;
  return { fields: { label, removedBy, provenance, sha256 }, problems: [] };
}

function readSidecar(repoRoot, sidecarPath, dataSha) {
  let json;
  try {
    json = JSON.parse(readFileSync(path.join(repoRoot, sidecarPath), "utf8"));
  } catch (error) {
    return { fields: null, problems: [`${sidecarPath}: invalid JSON (${error instanceof Error ? error.message : String(error)})`] };
  }
  return validateSidecar(json, dataSha, sidecarPath);
}

/**
 * Checks every fixture and sidecar under the roots.
 * @param {string} repoRoot
 * @param {readonly string[]} [roots]
 */
export function checkFixtures(repoRoot, roots = FIXTURE_ROOTS) {
  const scan = scanFixtures(repoRoot, roots);
  const problems = [...scan.problems];
  const dataSet = new Set(scan.dataFiles);
  for (const sidecar of scan.sidecars) {
    const dataPath = sidecar.slice(0, -SIDECAR_SUFFIX.length);
    if (!dataSet.has(dataPath)) problems.push(`${sidecar}: no data file ${dataPath}`);
  }
  const sidecarSet = new Set(scan.sidecars);
  const entries = [];
  for (const dataPath of scan.dataFiles) {
    const sidecar = `${dataPath}${SIDECAR_SUFFIX}`;
    if (!sidecarSet.has(sidecar)) {
      problems.push(`${dataPath}: no sidecar ${sidecar}`);
      continue;
    }
    const data = readFileSync(path.join(repoRoot, dataPath));
    const checked = readSidecar(repoRoot, sidecar, sha256Hex(data));
    problems.push(...checked.problems);
    if (checked.fields) entries.push({ path: dataPath, ...checked.fields, bytes: data.length });
  }
  return { entries, problems };
}

const cell = (text) => text.replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\s*\r?\n\s*/g, " ");
const groupDigits = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const byPath = (a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);

/**
 * The register as Markdown: deterministic, sorted by path, no timestamps.
 * @param {readonly import("./mocks.d.mts").FixtureEntry[]} entries
 * @param {readonly string[]} [roots]
 */
export function renderRegister(entries, roots = FIXTURE_ROOTS) {
  const rows = [...entries].sort(byPath).map(
    (e) =>
      `| \`${cell(e.path)}\` | ${cell(e.label)} | ${cell(e.removedBy)} | ${cell(e.provenance)} | ` +
      `\`${e.sha256.slice(0, SHA_PREFIX_LENGTH)}\` | ${groupDigits(e.bytes)} |`,
  );
  const rootList = roots.map((root) => `\`${root}/\``).join(", ");
  const body =
    rows.length === 0
      ? ["No fixtures."]
      : [
          `${rows.length} ${rows.length === 1 ? "fixture" : "fixtures"}.`,
          "",
          "| Path | Label | Removed by | Provenance | sha256 | Bytes |",
          "|---|---|---|---|---|---:|",
          ...rows,
        ];
  return [
    "<!-- Generated by `npm run mocks:report` (scripts/qa/mocks-report.mjs). Do not edit by hand. -->",
    "# Mock register",
    "",
    `Every fixture under ${rootList}, read from its \`<file>.meta.json\` sidecar. Mock data never poses as ` +
      "real: whatever a fixture drives on screen carries a visible FIXTURE label, and each row leaves this " +
      'register in the change named under "Removed by". `tests/qa/mocks-register.test.ts` fails when a ' +
      "fixture has no valid sidecar, a hash differs or this file is stale.",
    "",
    ...body,
    "",
  ].join("\n");
}
