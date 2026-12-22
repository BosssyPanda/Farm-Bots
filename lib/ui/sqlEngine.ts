/**
 * The screens' way to the database engine (AGENTS.md 5.7): builds the requests from a task's database, sends them to the
 * browser's one worker (loaded here, on the first request, never before) and turns what comes back into a plain answer.
 * A stop or a dead worker is never a result: it comes back as itself, with words the player can read, and Try again sends
 * the same request once more.
 */
import { drawVariantSeeds, generateDatabase, type OrderKey, type ScreenState, type SqlMode, type SqlRequest, type SqlResponse } from "@/lib/runtimes/sql/core.mjs";
import type { SqlDatabaseDef } from "./sqlTask";

export const ENGINE_WORDS = {
  /** The download of the database engine failed, or its worker died. */
  engine: "The database could not start. Check the internet connection, then try again.",
} as const;

export type Reply =
  | { readonly kind: "reply"; readonly response: SqlResponse }
  /** The query ran past the limit and was stopped. */
  | { readonly kind: "timeout"; readonly message: string }
  /** The engine did not start or died. */
  | { readonly kind: "engine"; readonly message: string };

/** The statements that make the database the player sees. */
export function visibleSetup(database: SqlDatabaseDef): string[] {
  return generateDatabase(database, database.visibleSeed);
}

/** The 3 other copies of the data a grade also runs on, drawn from the grade's seed. */
export function variantSetups(database: SqlDatabaseDef, runSeed: number): string[][] {
  return drawVariantSeeds(database.variantPool, runSeed).map((seed) => generateDatabase(database, seed));
}

async function send(request: SqlRequest): Promise<Reply> {
  const { sqlRunner } = await import("@/lib/runtimes/sql/browser");
  const result = await sqlRunner().run(request);
  if (result.status === "ok") return { kind: "reply", response: result.response };
  if (result.status === "time_limit") return { kind: "timeout", message: result.message };
  return { kind: "engine", message: ENGINE_WORDS.engine };
}

/** Runs the text on the database the player sees and answers with what came out. */
export function runOnVisible(database: SqlDatabaseDef, mode: SqlMode, query: string): Promise<Reply> {
  return send({ kind: "run", mode, setup: visibleSetup(database), query });
}

/** Opens the database the player sees and answers with every table and view in it (the Tables sheet before any run). */
export async function probeVisible(database: SqlDatabaseDef): Promise<{ readonly kind: "state"; readonly state: ScreenState } | Exclude<Reply, { kind: "reply" }>> {
  const reply = await send({ kind: "run", mode: "write", setup: visibleSetup(database), query: "SELECT 1" });
  if (reply.kind !== "reply") return reply;
  const { response } = reply;
  if (!response.ok || !("state" in response) || response.state === undefined || response.state === null) throw new Error("the database engine did not answer with its tables");
  return { kind: "state", state: response.state };
}

/** Grades the answer on the visible database and 3 drawn copies: the reference decides. */
export function gradeOnCopies(database: SqlDatabaseDef, mode: SqlMode, reference: string, orderBy: readonly OrderKey[], query: string, runSeed: number): Promise<Reply> {
  return send({ kind: "grade", mode, setup: visibleSetup(database), variants: variantSetups(database, runSeed), reference, orderBy: [...orderBy], query });
}
