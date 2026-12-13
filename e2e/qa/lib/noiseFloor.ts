/**
 * The v1 regression guard on three 0.187.0 (proof/M2/baseline/README.md).
 * On 0.187.0 two same-seed captures of v1 can differ by up to 26 px at 1440 px,
 * so the reference takes three captures per width and its noise floor is the
 * largest pairwise diff (two runs can understate it). A new capture passes when
 * its smallest diff to any reference capture is within that floor.
 * Pure: no browser and no file access, so the rule is unit-tested.
 */

export const REFERENCE_FILE_NAME = "reference-0187.json";

const SHA256_HEX = /^[0-9a-f]{64}$/;
const MAX_CHANNEL = 255;
const MIN_RUNS = 2;

export interface ReferenceRun {
  /** PNG path relative to proof/M2/baseline/. */
  file: string;
  sha256: string;
}

export interface ReferencePair {
  /** 1-based run numbers. */
  a: number;
  b: number;
  tolerantDiff: number;
  tolerantPct: number;
}

export interface ReferenceViewport {
  width: number;
  height: number;
  runs: ReferenceRun[];
  pairs: ReferencePair[];
  /** The largest pairwise tolerant diff, in pixels. */
  noiseFloor: number;
  consoleErrors: string[];
}

export interface ReferenceRecord {
  capturedAt: string;
  commit: string;
  three: string;
  /** A pixel counts as changed when a colour channel moves by more than this (0-255). */
  threshold: number;
  rule: string;
  viewports: ReferenceViewport[];
}

export interface CaptureJudgement {
  /** Smallest diff to any reference capture, in pixels. */
  best: number;
  /** 0-based index of that reference capture. */
  bestRef: number;
  floor: number;
  pass: boolean;
}

const isWhole = (n: number): boolean => Number.isInteger(n) && n >= 0;
const isCount = (n: unknown): n is number => typeof n === "number" && isWhole(n);

/** Every unordered pair of capture indexes, each once: (0,1), (0,2), (1,2) for three. */
export function capturePairs(count: number): [number, number][] {
  if (!Number.isInteger(count) || count < MIN_RUNS) {
    throw new RangeError(`a noise floor needs at least ${MIN_RUNS} captures, got ${count}`);
  }
  return Array.from({ length: count }, (_, a) => a).flatMap((a) =>
    Array.from({ length: count - a - 1 }, (_, i): [number, number] => [a, a + 1 + i]),
  );
}

/** The largest pairwise diff. */
export function noiseFloor(pairs: readonly { tolerantDiff: number }[]): number {
  if (pairs.length === 0) throw new RangeError("a noise floor needs at least one pairwise diff");
  return Math.max(...pairs.map((pair) => pair.tolerantDiff));
}

/** Pass when the closest reference capture is within the floor. `diffs` holds one diff per reference capture. */
export function judgeCapture(diffs: readonly number[], floor: number): CaptureJudgement {
  if (diffs.length === 0) throw new RangeError("no reference captures to compare with");
  if (!diffs.every(isWhole)) throw new RangeError(`diffs must be whole pixel counts >= 0: ${diffs.join(", ")}`);
  if (!Number.isFinite(floor) || floor < 0) throw new RangeError(`invalid noise floor ${floor}`);
  const best = Math.min(...diffs);
  return { best, bestRef: diffs.indexOf(best), floor, pass: best <= floor };
}

const fail = (why: string): never => {
  throw new Error(`${REFERENCE_FILE_NAME}: ${why}`);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function text(obj: Record<string, unknown>, key: string, where: string): string {
  const value = obj[key];
  return typeof value === "string" && value.length > 0 ? value : fail(`${where}${key} must be a non-empty string`);
}

function count(obj: Record<string, unknown>, key: string, where: string): number {
  const value = obj[key];
  return isCount(value) ? value : fail(`${where}${key} must be a whole number >= 0`);
}

function list(obj: Record<string, unknown>, key: string, where: string): unknown[] {
  const value = obj[key];
  return Array.isArray(value) ? value : fail(`${where}${key} must be a list`);
}

function parseRun(raw: unknown, where: string): ReferenceRun {
  if (!isRecord(raw)) return fail(`${where}each run must be an object`);
  const sha256 = text(raw, "sha256", where);
  if (!SHA256_HEX.test(sha256)) fail(`${where}run sha256 must be 64 lowercase hex characters`);
  return { file: text(raw, "file", where), sha256 };
}

function parsePair(raw: unknown, where: string): ReferencePair {
  if (!isRecord(raw)) return fail(`${where}each pair must be an object`);
  const pct = raw.tolerantPct;
  const tolerantPct =
    typeof pct === "number" && Number.isFinite(pct) && pct >= 0 ? pct : fail(`${where}pair tolerantPct must be a number >= 0`);
  return {
    a: count(raw, "a", where),
    b: count(raw, "b", where),
    tolerantDiff: count(raw, "tolerantDiff", where),
    tolerantPct,
  };
}

function checkPairsCoverRuns(pairs: readonly ReferencePair[], runs: number, where: string): void {
  const expected = capturePairs(runs).map(([a, b]) => `${a + 1}-${b + 1}`);
  const actual = pairs.map((pair) => `${pair.a}-${pair.b}`);
  if (expected.length !== actual.length || !expected.every((key) => actual.includes(key))) {
    fail(`${where}pairs must compare every two runs once (${expected.join(", ")}), got ${actual.join(", ") || "none"}`);
  }
}

function parseViewport(raw: unknown): ReferenceViewport {
  if (!isRecord(raw)) return fail("each viewport must be an object");
  const where = `viewport ${String(raw.width)}: `;
  const runs = list(raw, "runs", where).map((run) => parseRun(run, where));
  if (runs.length < MIN_RUNS) fail(`${where}needs at least ${MIN_RUNS} runs`);
  const pairs = list(raw, "pairs", where).map((pair) => parsePair(pair, where));
  checkPairsCoverRuns(pairs, runs.length, where);
  const floor = count(raw, "noiseFloor", where);
  if (floor !== noiseFloor(pairs)) fail(`${where}noiseFloor ${floor} is not the largest pairwise diff (${noiseFloor(pairs)})`);
  const consoleErrors = list(raw, "consoleErrors", where).map((error) =>
    typeof error === "string" ? error : fail(`${where}consoleErrors must be strings`),
  );
  return {
    width: count(raw, "width", where),
    height: count(raw, "height", where),
    runs,
    pairs,
    noiseFloor: floor,
    consoleErrors,
  };
}

/** Reads proof/M2/baseline/reference-0187.json; throws on anything the regression check cannot trust. */
export function parseReferenceRecord(raw: unknown): ReferenceRecord {
  if (!isRecord(raw)) return fail("not an object");
  const threshold = count(raw, "threshold", "");
  if (threshold > MAX_CHANNEL) fail(`threshold must be 0-${MAX_CHANNEL}`);
  const viewports = list(raw, "viewports", "").map(parseViewport);
  if (viewports.length === 0) fail("no viewports");
  const widths = viewports.map((v) => v.width);
  if (new Set(widths).size !== widths.length) fail(`a width appears twice: ${widths.join(", ")}`);
  return {
    capturedAt: text(raw, "capturedAt", ""),
    commit: text(raw, "commit", ""),
    three: text(raw, "three", ""),
    threshold,
    rule: text(raw, "rule", ""),
    viewports,
  };
}
