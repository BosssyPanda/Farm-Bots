// @vitest-environment node
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  FIXTURE_ROOTS,
  REGISTER_PATH,
  checkFixtures,
  renderRegister,
  type FixtureEntry,
} from "@/scripts/qa/lib/mocks.mjs";

/**
 * The mock register (docs/lanes.md "Mock data"): every fixture carries a
 * `<file>.meta.json` sidecar {label, removedBy, provenance, sha256}, and
 * fixtures/MOCKS.generated.md is regenerated from those sidecars by
 * `npm run mocks:report`. The temp-folder cases prove each failure is caught;
 * the last block checks the real repo.
 */

const ROOT = path.resolve(__dirname, "..", "..");
const sha = (data: string): string => createHash("sha256").update(data).digest("hex");

let scratch: string | null = null;

function makeRepo(): string {
  scratch = mkdtempSync(path.join(os.tmpdir(), "fb-qa-mocks-"));
  return scratch;
}

function put(root: string, rel: string, content: string): void {
  const file = path.join(root, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

function sidecar(data: string, overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    label: "fixture: test envelope",
    removedBy: "chore/m2-reconcile",
    provenance: "hand-made for this test",
    sha256: sha(data),
    ...overrides,
  });
}

afterEach(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true });
  scratch = null;
});

describe("fixture checks", () => {
  it("accepts a fixture with a complete sidecar and reports its size and hash", () => {
    const root = makeRepo();
    const data = '{"frames":[]}\n';
    put(root, "fixtures/engine/a.json", data);
    put(root, "fixtures/engine/a.json.meta.json", sidecar(data));
    const result = checkFixtures(root);
    expect(result.problems).toEqual([]);
    expect(result.entries).toEqual([
      {
        path: "fixtures/engine/a.json",
        label: "fixture: test envelope",
        removedBy: "chore/m2-reconcile",
        provenance: "hand-made for this test",
        sha256: sha(data),
        bytes: Buffer.byteLength(data),
      },
    ]);
  });

  it("treats missing roots as an empty, valid register", () => {
    const result = checkFixtures(makeRepo());
    expect(result).toEqual({ entries: [], problems: [] });
  });

  it("fails a fixture without a sidecar", () => {
    const root = makeRepo();
    put(root, "tests/ui/fixtures/trace.txt", "1 Main.main:3 d1\n");
    expect(checkFixtures(root).problems).toEqual([
      "tests/ui/fixtures/trace.txt: no sidecar tests/ui/fixtures/trace.txt.meta.json",
    ]);
  });

  it("fails a sidecar without its data file", () => {
    const root = makeRepo();
    put(root, "fixtures/engine/gone.json.meta.json", sidecar("x"));
    expect(checkFixtures(root).problems).toEqual([
      "fixtures/engine/gone.json.meta.json: no data file fixtures/engine/gone.json",
    ]);
  });

  it.each(["label", "removedBy", "provenance", "sha256"])("fails when %s is missing or blank", (field) => {
    const root = makeRepo();
    put(root, "fixtures/engine/a.json", "1");
    put(root, "fixtures/engine/a.json.meta.json", sidecar("1", { [field]: undefined }));
    put(root, "fixtures/engine/b.json", "2");
    put(root, "fixtures/engine/b.json.meta.json", sidecar("2", { [field]: "   " }));
    const problems = checkFixtures(root).problems;
    expect(problems).toContain(`fixtures/engine/a.json.meta.json: "${field}" must be a non-empty string`);
    expect(problems).toContain(`fixtures/engine/b.json.meta.json: "${field}" must be a non-empty string`);
  });

  it("fails a sha256 that is not 64 lowercase hex characters", () => {
    const root = makeRepo();
    put(root, "fixtures/engine/a.json", "1");
    put(root, "fixtures/engine/a.json.meta.json", sidecar("1", { sha256: sha("1").toUpperCase() }));
    expect(checkFixtures(root).problems).toEqual([
      'fixtures/engine/a.json.meta.json: "sha256" must be 64 lowercase hex characters',
    ]);
  });

  it("fails a sha256 that differs from the data file", () => {
    const root = makeRepo();
    put(root, "fixtures/engine/a.json", "edited");
    put(root, "fixtures/engine/a.json.meta.json", sidecar("original"));
    expect(checkFixtures(root).problems).toEqual([
      `fixtures/engine/a.json.meta.json: sha256 ${sha("original")} does not match fixtures/engine/a.json (${sha("edited")})`,
    ]);
  });

  it("fails a sidecar that is not a JSON object", () => {
    const root = makeRepo();
    put(root, "fixtures/engine/a.json", "1");
    put(root, "fixtures/engine/a.json.meta.json", "[1, 2]");
    put(root, "fixtures/engine/b.json", "2");
    put(root, "fixtures/engine/b.json.meta.json", "{ not json");
    const problems = checkFixtures(root).problems;
    expect(problems).toContain("fixtures/engine/a.json.meta.json: must be a JSON object");
    expect(problems.some((p) => p.startsWith("fixtures/engine/b.json.meta.json: invalid JSON"))).toBe(true);
  });

  it("ignores OS clutter and the register itself, but nothing else", () => {
    const root = makeRepo();
    put(root, "fixtures/.DS_Store", "x");
    put(root, "fixtures/MOCKS.generated.md", "# register\n");
    put(root, "fixtures/stray.bin", "y");
    const result = checkFixtures(root, ["fixtures"]);
    expect(result.problems).toEqual(["fixtures/stray.bin: no sidecar fixtures/stray.bin.meta.json"]);
  });

  it("covers the folders the lane rules name, plus the [qa] test fixtures", () => {
    expect(FIXTURE_ROOTS).toEqual(["fixtures/engine", "fixtures/ui", "tests/ui/fixtures", "tests/qa/fixtures"]);
    expect(REGISTER_PATH).toBe("fixtures/MOCKS.generated.md");
  });
});

describe("register rendering", () => {
  const entry = (over: Partial<FixtureEntry>): FixtureEntry => ({
    path: "fixtures/engine/a.json",
    label: "fixture: a",
    removedBy: "chore/m2-reconcile",
    provenance: "engine 7d4b440",
    sha256: "0123456789abcdef".repeat(4),
    bytes: 1775,
    ...over,
  });

  it("is sorted by path and independent of input order", () => {
    const a = entry({ path: "fixtures/engine/b.json" });
    const b = entry({ path: "fixtures/engine/a.json" });
    const c = entry({ path: "tests/ui/fixtures/c.txt" });
    expect(renderRegister([a, b, c])).toBe(renderRegister([c, b, a]));
    const text = renderRegister([a, b, c]);
    expect(text.indexOf("fixtures/engine/a.json")).toBeLessThan(text.indexOf("fixtures/engine/b.json"));
  });

  it("shows the first 12 hash characters, grouped bytes and escaped pipes", () => {
    const text = renderRegister([entry({ label: "fixture | a", bytes: 239927 })]);
    expect(text).toContain("| `fixtures/engine/a.json` | fixture \\| a | chore/m2-reconcile | engine 7d4b440 | `0123456789ab` | 239,927 |");
  });

  it("contains no timestamp, so two generations are byte-identical", () => {
    expect(renderRegister([entry({})])).toBe(renderRegister([entry({})]));
    expect(renderRegister([entry({})])).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
  });

  it("says so when there are no fixtures", () => {
    expect(renderRegister([])).toContain("No fixtures.");
  });
});

describe("the repo's mock register", () => {
  it("has a valid sidecar for every fixture", () => {
    expect(checkFixtures(ROOT).problems).toEqual([]);
  });

  it("matches a fresh generation (run `npm run mocks:report` after changing a fixture)", () => {
    const file = path.join(ROOT, REGISTER_PATH);
    expect(existsSync(file), `${REGISTER_PATH} is missing: run npm run mocks:report`).toBe(true);
    expect(readFileSync(file, "utf8")).toBe(renderRegister(checkFixtures(ROOT).entries));
  });
});
