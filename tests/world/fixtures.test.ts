// @vitest-environment node
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CONTRACT_PROVENANCE, HANDOFF_ENGINE_HASH } from "@/lib/sim/types";

const DIR = path.resolve(__dirname, "..", "..", "fixtures", "engine", "handoff1");

/** sha256 of envelopes/<name>.json in contract handoff 1's SHA256SUMS: the copies must stay byte-identical. */
const HANDOFF_SHA256: Readonly<Record<string, string>> = {
  "1-ok-mix.json": "d888fe54d116a78053ca560de6f7855f838a1f520859f1704c582fe453936d5e",
  "2-watch-heavy.json": "c662e2d599886a5db3804ec10e79a36cb91cfb260892513d204dca8e0e5b7b26",
  "3-runtime-error.json": "45b5f30269b1d8b45980b489d5721f71c600eef871a87d0ea496aae1ccbb8c80",
  "4-time-limit.json": "5a5c148f157418c4aca9f57cba8363198b790a2b5aff7a9c634c8dacb35afab0",
  "5-frames-truncated.json": "67735e11faa28fea9a2ff12a23d4f9e286fcf70de199250b0e7f27427c2d6eaa",
  "6-gate-error.json": "29092ad8fb947a03cbe1fc1f13bdf377ee08483af2dd16bd31b3569919592ba6",
};

const SIDECAR_SUFFIX = ".meta.json";

function sha256(file: string): string {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function readSidecar(file: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error(`${file} is not a JSON object`);
  }
  return { ...parsed };
}

const dataFiles = readdirSync(DIR)
  .filter((name) => !name.endsWith(SIDECAR_SUFFIX))
  .sort();

describe("handoff 1 fixtures", () => {
  it("holds exactly the six envelopes of contract handoff 1", () => {
    expect(dataFiles).toEqual(Object.keys(HANDOFF_SHA256).sort());
  });

  it.each(dataFiles)("%s is byte-identical to the handoff copy", (name) => {
    expect(sha256(path.join(DIR, name))).toBe(HANDOFF_SHA256[name]);
  });

  it.each(dataFiles)("%s has a complete sidecar whose sha256 matches the data file", (name) => {
    const sidecarPath = path.join(DIR, `${name}${SIDECAR_SUFFIX}`);
    expect(existsSync(sidecarPath)).toBe(true);
    const sidecar = readSidecar(sidecarPath);
    expect(Object.keys(sidecar).sort()).toEqual(["label", "provenance", "removedBy", "sha256"]);
    expect(sidecar.label).toBe(`fixture: real engine envelope ${HANDOFF_ENGINE_HASH}`);
    expect(sidecar.removedBy).toBe("chore/m2-reconcile (real runs replace handoff fixtures)");
    expect(sidecar.provenance).toBe(CONTRACT_PROVENANCE);
    expect(sidecar.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(sidecar.sha256).toBe(sha256(path.join(DIR, name)));
  });

  it("has no sidecar without its data file", () => {
    const orphans = readdirSync(DIR)
      .filter((name) => name.endsWith(SIDECAR_SUFFIX))
      .map((name) => name.slice(0, -SIDECAR_SUFFIX.length))
      .filter((name) => !dataFiles.includes(name));
    expect(orphans).toEqual([]);
  });
});
