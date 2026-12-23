/*
 * SQL passes and the progress reducer (AGENTS.md §5.6, §5.7). The reducer (lib/game/progress.ts) takes a Java run's
 * response; a SQL grade runs in the browser, so this module turns the grade into the same response shape and builds
 * the registry that knows the SQL challenges. Nothing in lib/game changes.
 *
 * Mastery credit needs a code that no earlier pass had and a seed that no earlier pass had. The code identity is the
 * query with its whitespace collapsed (a reflow earns nothing). The seed is the grade's run seed, which also draws
 * the 3 variant databases, so a new seed means a new draw: use {@link freshRunSeed} for every grade.
 */

import { runHash } from "@/lib/game/progress";
import { type ConceptRegistry, type RegistryInput, buildRegistry } from "@/lib/game/registry";
import { SQL_CODE_FILE } from "@/lib/save/types";
import type { SqlResponse } from "./core.mjs";

/** The part of lib/content/sql/<island>.generated.json the registry and the pass need. */
export interface SqlChallengeInput {
  readonly id: string;
  readonly ib: { readonly primary: string; readonly secondary: ReadonlyArray<string> };
}
export interface SqlGeneratedInput {
  readonly island: string;
  readonly concepts: ReadonlyArray<{ readonly code: string; readonly steps: ReadonlyArray<{ readonly id: string }>; readonly challenge: SqlChallengeInput | null }>;
}

/** The catalog's registry input plus the SQL challenges: each joins its island's objectives. */
export function sqlRegistryInput(base: RegistryInput, sql: ReadonlyArray<SqlGeneratedInput>): RegistryInput {
  const objectives = [...base.objectives];
  const islands = base.islands.map((island) => ({ ...island, objectives: [...island.objectives] }));
  for (const generated of sql) {
    const island = islands.find((entry) => entry.id === generated.island);
    if (island === undefined) throw new Error(`the SQL content names island ${generated.island}, which the catalog lacks`);
    for (const concept of generated.concepts) {
      const challenge = concept.challenge;
      if (challenge === null) continue;
      if (objectives.some((objective) => objective.id === challenge.id)) throw new Error(`the SQL challenge id ${challenge.id} is already a Java objective`);
      objectives.push({ id: challenge.id, island: generated.island, ib: { primary: challenge.ib.primary, secondary: [...challenge.ib.secondary] }, unlocks: [] });
      island.objectives.push(challenge.id);
    }
  }
  return { islands, objectives };
}

/** The step ids of the SQL concepts, in walk order, for buildRegistry's `steps`. */
export function sqlStepsOf(sql: ReadonlyArray<SqlGeneratedInput>): Record<string, ReadonlyArray<string>> {
  const out: Record<string, ReadonlyArray<string>> = {};
  for (const generated of sql) for (const concept of generated.concepts) out[concept.code] = concept.steps.map((step) => step.id);
  return out;
}

/** The registry for the Java catalog and the SQL content together. */
export function buildSqlRegistry(base: RegistryInput, javaSteps: Readonly<Record<string, ReadonlyArray<string>>>, sql: ReadonlyArray<SqlGeneratedInput>): ConceptRegistry {
  return buildRegistry(sqlRegistryInput(base, sql), { ...javaSteps, ...sqlStepsOf(sql) });
}

/** A new seed for one grade: 0 to 2^53 - 1, from the platform's random source. */
export function freshRunSeed(random: Crypto = globalThis.crypto): number {
  const words = random.getRandomValues(new Uint32Array(2));
  return (words[0] >>> 0) * 2 ** 21 + ((words[1] >>> 0) >>> 11);
}

/** What applyRun reads as the player's files: 1 file, with its whitespace collapsed so a reflow is the same code. */
export function sqlFiles(query: string): ReadonlyArray<{ readonly name: string; readonly content: string }> {
  return [{ name: SQL_CODE_FILE, content: query.replace(/\s+/g, " ").trim() }];
}

/** The request half of applyRun for a SQL grade. */
export function sqlRunRequest(objectiveId: string, query: string) {
  return { mode: "run" as const, objectiveId, wrapper: "none" as const, files: sqlFiles(query) };
}

/**
 * The response half of applyRun for a finished grade. A grade the engine could not finish (a time limit, a crash)
 * is NOT passed here: send the matching crash status instead, with {@link sqlCrashResponse}. Throws on a response
 * that is not a grade, so a failure is never recorded as a result.
 */
export function sqlGradeResponse(objectiveId: string, query: string, runSeed: number, response: SqlResponse): unknown {
  if (!response.ok || !("passed" in response)) throw new Error("only a finished grade becomes a result");
  const message = response.failure === null ? null : response.failure.message;
  return {
    v: 2,
    runId: null,
    objectiveId,
    status: "ok",
    diagnostics: [],
    run: null,
    verdict: {
      passed: response.passed,
      checks: [
        { id: "completes", passed: true, message: null },
        response.passed ? { id: "result-matches", passed: true, message: null } : { id: "result-matches", passed: false, message: message ?? "The result does not match." },
      ],
      seed: runSeed,
      codeHash: runHash(sqlFiles(query)),
      ops: { compares: 0, swaps: 0, probes: 0 },
      cases: response.cases,
    },
    meta: { engineHash: "0000000000000000", elapsedMs: 0, frameBytes: 0 },
  };
}

/** A query the database could not start (a typo, a missing table): a not-right run of the player's own, like a Java compile_error. */
export function sqlNotStartedResponse(objectiveId: string) {
  return { v: 2, runId: null, objectiveId, status: "compile_error", diagnostics: [], run: null, verdict: null, meta: { engineHash: "0000000000000000", elapsedMs: 0, frameBytes: 0 } };
}

/** A query that hit the 2 s limit counts like a Java time_limit: a failed run, no pass. */
export function sqlCrashResponse(objectiveId: string, status: "time_limit" | "runtime_error") {
  // A time_limit with run null means "before the player's program began", the server's trouble (1753cadb); the query did run, so it carries a run.
  return { v: 2, runId: null, objectiveId, status, diagnostics: [], run: status === "time_limit" ? { frames: [] } : null, verdict: null, meta: { engineHash: "0000000000000000", elapsedMs: 0, frameBytes: 0 } };
}
