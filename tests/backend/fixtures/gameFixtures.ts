// Fixtures for the game reducers (item U1): one place builds a run response, so a new contract field is a
// one-line change here; saves with islands open; a small custom registry for rules the real catalog does not yet exercise.
import registryData from "@/lib/content/registry.generated.json";
import { buildRegistry, type ConceptRegistry } from "@/lib/game/registry";
import { applyRun } from "@/lib/game/progress";
import { createEmptySave } from "@/lib/save/schema";
import type { Save } from "@/lib/save/types";

export const NOW = 1_800_000_000_000;
export const DAY = 86_400_000;
export const realRegistry: ConceptRegistry = buildRegistry(registryData);

export function hash16(n: number): string {
  return n.toString(16).padStart(16, "0");
}

export interface RunFields {
  readonly passed?: boolean;
  readonly hash?: number;
  readonly seed?: number;
  readonly status?: string;
  readonly ticks?: number;
  /** null leaves `run.ops` out of the response. */
  readonly ops?: { compares: number; swaps: number; probes: number } | null;
}

/** One engine response for an objective: the only place the response's fields are written for the game tests. */
export function runResponse(objectiveId: string, fields: RunFields = {}): Record<string, unknown> {
  const passed = fields.passed ?? true;
  const run: Record<string, unknown> = { ticks: fields.ticks ?? 10 };
  if (fields.ops !== null) {
    run.ops = fields.ops ?? { compares: 5, swaps: 2, probes: 1 };
  }
  return {
    v: 2,
    runId: "r".repeat(24),
    objectiveId,
    status: fields.status ?? "ok",
    diagnostics: [],
    run,
    verdict: {
      passed,
      checks: [passed ? { id: "completes", passed: true, message: null } : { id: "completes", passed: false, message: "case 3 failed" }],
      seed: fields.seed ?? 1,
      codeHash: hash16(fields.hash ?? 1),
      ops: { compares: 0, swaps: 0, probes: 0 },
      cases: { passed: passed ? 20 : 16, total: 20 },
    },
    meta: { engineHash: "", elapsedMs: 5, frameBytes: 0 },
  };
}

export function request(objectiveId: string, code = "x") {
  return { mode: "run" as const, objectiveId, wrapper: "strategy-body" as const, files: [{ name: "Strategy.java", content: code }] };
}

/** A save with the given islands open. */
export function saveWith(islands: ReadonlyArray<string>, id = "game-save"): Save {
  return { ...createEmptySave(id, NOW), unlocks: { ids: [], fieldLevel: 0, islands } };
}

export function allOpen(registry: ConceptRegistry = realRegistry, id = "game-save"): Save {
  return saveWith(registry.islands.map((island) => island.id), id);
}

/** Runs an objective and returns the whole result. */
export function runOn(
  save: Save,
  registry: ConceptRegistry,
  objectiveId: string,
  fields: RunFields = {},
  at = NOW,
  offsetMinutes = 0,
) {
  return applyRun(save, registry, request(objectiveId, `code${fields.hash ?? 1}`), runResponse(objectiveId, fields), at, offsetMinutes);
}

/** A passing run with a new code hash and seed each time (`n`), so it earns credit. */
export function pass(save: Save, registry: ConceptRegistry, objectiveId: string, n: number, extra: RunFields = {}, at = NOW, offsetMinutes = 0) {
  return runOn(save, registry, objectiveId, { hash: n, seed: n, ...extra }, at, offsetMinutes);
}

/**
 * A small registry: island `a` (gates Z1 by `g1` and Y1 by `g2`; `e1` is an extra Z1 challenge) then island `b`
 * (gate X1 by `h1`) then island `c` (no challenges). Steps exist for Z1. `g1` unlocks a feature.
 */
export function smallRegistry(): ConceptRegistry {
  return buildRegistry(
    {
      islands: [
        { id: "a", order: 1, objectives: ["g1", "e1", "g2"] },
        { id: "b", order: 2, objectives: ["h1"] },
        { id: "c", order: 3, objectives: [] },
      ],
      objectives: [
        { id: "g1", island: "a", ib: { primary: "Z1", secondary: [] }, unlocks: ["java.thing"] },
        { id: "e1", island: "a", ib: { primary: "Z1", secondary: [] } },
        { id: "g2", island: "a", ib: { primary: "Y1", secondary: [] } },
        { id: "h1", island: "b", ib: { primary: "X1", secondary: [] } },
      ],
    },
    { Z1: ["a/z1/watch", "a/z1/predict", "a/z1/write"] },
  );
}
