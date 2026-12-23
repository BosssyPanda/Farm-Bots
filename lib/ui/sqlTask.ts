/**
 * The database tasks as the browser holds them (AGENTS.md 5.7, docs/content/sql.md): the whole generated file of an island,
 * with the queries and answers the screens need to run and grade a task in the browser. It is loaded only when a database step
 * or challenge opens (a dynamic import, one chunk), so no other page carries it. Client side only.
 */
import type { DatabaseSpec, OrderKey, SqlMode } from "@/lib/runtimes/sql/core.mjs";
import type { LessonKind } from "@/lib/ui/lessonSteps";

export interface SqlDatabaseDef extends DatabaseSpec {
  readonly v: number;
  readonly visibleSeed: number;
  readonly variantPool: readonly number[];
}

export interface SqlDiagramColumn {
  readonly name: string;
  readonly key?: "primary" | "foreign" | "both";
}
export interface SqlDiagram {
  readonly tables: readonly { readonly name: string; readonly columns: readonly SqlDiagramColumn[] }[];
  readonly lines: readonly { readonly from: string; readonly to: string }[];
}

interface StepBase {
  readonly id: string;
  readonly title: string;
  readonly goal: string;
  readonly mode: SqlMode;
  readonly diagram: SqlDiagram | null;
}
export interface SqlWatchStep extends StepBase {
  readonly kind: "watch";
  readonly query: string;
  readonly beats: readonly { readonly mark: string; readonly say: string }[];
}
export interface SqlPredictStep extends StepBase {
  readonly kind: "predict";
  readonly query: string;
  readonly question: {
    readonly text: string;
    readonly measure: { readonly kind: "row-count" | "cell" | "rows-changed"; readonly row?: number; readonly col?: number };
    readonly choices: readonly { readonly text: string; readonly value: number | string; readonly slip?: string }[];
  };
  readonly answer: number | string | null;
}
export interface SqlTweakStep extends StepBase {
  readonly kind: "tweak";
  readonly scaffold: string;
  readonly edit: { readonly start: number; readonly end: number };
  readonly reference: string;
  readonly hints: readonly string[];
  readonly orderBy: readonly OrderKey[];
}
export interface SqlFillStep extends StepBase {
  readonly kind: "fill";
  readonly query: string;
  readonly blanks: readonly { readonly accepted: readonly string[]; readonly otherwise: string }[];
  readonly orderBy: readonly OrderKey[];
  readonly reference: string;
}
export interface SqlFixStep extends StepBase {
  readonly kind: "fix";
  readonly scaffold: string;
  readonly reference: string;
  readonly symptom: string;
  readonly bugLines: readonly number[];
  readonly hints: readonly string[];
  readonly orderBy: readonly OrderKey[];
}
export interface SqlWriteStep extends StepBase {
  readonly kind: "write";
  readonly scaffold: string;
  readonly reference: string;
  readonly hints: readonly string[];
  readonly orderBy: readonly OrderKey[];
}
export type SqlStep = SqlWatchStep | SqlPredictStep | SqlTweakStep | SqlFillStep | SqlFixStep | SqlWriteStep;
export type SqlGradedStep = SqlTweakStep | SqlFixStep | SqlWriteStep;

export interface SqlChallengeDef {
  readonly id: string;
  readonly title: string;
  readonly goal: string;
  readonly mode: SqlMode;
  readonly diagram: SqlDiagram | null;
  readonly orderBy: readonly OrderKey[];
  /** SQL words the query must hold for a pass (upper case); absent: none. */
  readonly needs?: readonly string[];
  readonly hints: readonly string[];
  readonly briefing: string;
  readonly starter: string;
  readonly reference: string;
}

export interface SqlConceptDef {
  readonly code: string;
  readonly database: SqlDatabaseDef | null;
  readonly steps: readonly SqlStep[];
  readonly challenge: SqlChallengeDef | null;
}

export interface SqlIslandDef {
  readonly island: string;
  readonly database: SqlDatabaseDef;
  readonly concepts: readonly SqlConceptDef[];
}

const loaded = new Map<string, Promise<SqlIslandDef>>();

/** The island's database content, loaded once (a separate chunk: it holds every answer). */
export function loadSqlIsland(island: string): Promise<SqlIslandDef> {
  let promise = loaded.get(island);
  if (promise === undefined) {
    const download = (import(`../content/sql/${island}.generated.json`) as Promise<{ default: unknown }>).then((module) => module.default as SqlIslandDef);
    // A download that never answers is a failed one after 10 s, so the screen says so and offers Try again.
    const limit = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("The database lessons took too long to load.")), 10_000));
    promise = Promise.race([download, limit]);
    loaded.set(island, promise);
    // A failed download can be tried again.
    promise.catch(() => loaded.delete(island));
  }
  return promise;
}

/** What a screen needs to run one task: the database it runs on, its kind and its mode. */
export interface SqlTaskRef {
  readonly key: string;
  readonly kind: LessonKind | "challenge";
  readonly mode: SqlMode;
  readonly database: SqlDatabaseDef;
  readonly diagram: SqlDiagram | null;
}

/** The step with this id, its concept and the database it runs on. */
export function findStep(def: SqlIslandDef, stepId: string): { readonly concept: SqlConceptDef; readonly step: SqlStep; readonly database: SqlDatabaseDef } | null {
  for (const concept of def.concepts) {
    const step = concept.steps.find((candidate) => candidate.id === stepId);
    if (step !== undefined) return { concept, step, database: concept.database ?? def.database };
  }
  return null;
}

/** The challenge with this id, its concept and the database it runs on. */
export function findChallenge(def: SqlIslandDef, challengeId: string): { readonly concept: SqlConceptDef; readonly challenge: SqlChallengeDef; readonly database: SqlDatabaseDef } | null {
  for (const concept of def.concepts) {
    if (concept.challenge !== null && concept.challenge.id === challengeId) return { concept, challenge: concept.challenge, database: concept.database ?? def.database };
  }
  return null;
}

/** The first of `needs` the query does not hold: comments and text in quotes do not count, and SQL takes small letters as well as capital ones. A need of a table or view ("FROM harvest_report") holds when the query reads it in any way, not when it only makes it: JOIN harvest_report, FROM "harvest_report". Null when all are there. */
export function missingWord(query: string, needs: readonly string[] | undefined): string | null {
  if (needs === undefined) return null;
  const bare = query.replace(/--.*$/gm, " ").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/'(?:[^']|'')*'/g, " ");
  const holds = (word: string): RegExp => {
    const table = /^FROM +(\w+)$/i.exec(word)?.[1];
    if (table === undefined) return new RegExp(`\\b${word.replace(/ +/g, "\\s+")}\\b`, "i");
    return new RegExp(`(?<!\\bVIEW\\s+(?:IF\\s+(?:NOT\\s+)?EXISTS\\s+)?(?:\\w+\\s*\\.\\s*)?["\`[]?)\\b${table}\\b`, "i");
  };
  return needs.find((word) => !holds(word).test(bare)) ?? null;
}
