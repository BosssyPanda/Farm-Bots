/*
 * Runner selection (AGENTS.md §5.2, M1 step 6): FARM_BOTS_RUNNER picks where player code runs, and every
 * misconfiguration throws a typed RunnerConfigError. There is no silent default: a deployment that does not say
 * where code runs runs nothing, and the run API answers infra_error.
 *
 * | FARM_BOTS_RUNNER | Off Vercel                                   | On Vercel (VERCEL set)                       |
 * |------------------|----------------------------------------------|----------------------------------------------|
 * | unset            | local in development (NODE_ENV=development); | sandbox                                      |
 * |                  | throws otherwise                             |                                              |
 * | local            | LocalRunner (this machine's JDK 17)          | throws: untrusted code never runs on the     |
 * |                  |                                              | function host                                |
 * | sandbox          | SandboxRunner (needs Vercel credentials)     | SandboxRunner                                |
 * | mock             | MockRunner, only under NODE_ENV=test         | throws                                       |
 * | anything else    | throws (a typo is never read as a default)   | throws                                       |
 */
import type { Runner, RunnerKind } from "./contract";
import { LocalRunner } from "./local";
import { MockRunner } from "./mock";
import { SandboxRunner } from "./sandbox";

/** The values FARM_BOTS_RUNNER accepts, exactly as written. */
export const RUNNER_KINDS: ReadonlyArray<RunnerKind> = ["local", "sandbox", "mock"];

/** The runner configuration is missing, misspelled or forbidden here. The run API answers infra_error. */
export class RunnerConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RunnerConfigError";
  }
}

/** The environment the selection reads. */
export interface RunnerEnv {
  readonly FARM_BOTS_RUNNER?: string;
  readonly VERCEL?: string;
  readonly NODE_ENV?: string;
}

/** Which runner this environment selects; throws RunnerConfigError for every misconfiguration (table above). */
export function runnerKind(env: RunnerEnv = process.env): RunnerKind {
  const value = env.FARM_BOTS_RUNNER;
  const onVercel = Boolean(env.VERCEL);
  if (value !== undefined && !(RUNNER_KINDS as ReadonlyArray<string>).includes(value)) {
    throw new RunnerConfigError(`FARM_BOTS_RUNNER must be exactly local, sandbox or mock; it is ${JSON.stringify(value)}.`);
  }
  if (value === "sandbox") {
    return "sandbox";
  }
  if (onVercel) {
    if (value === undefined) {
      return "sandbox";
    }
    throw new RunnerConfigError(
      value === "local"
        ? "FARM_BOTS_RUNNER=local is refused on Vercel: untrusted code never runs on the function host."
        : "FARM_BOTS_RUNNER=mock is refused on Vercel: the mock runs no player code.",
    );
  }
  if (value === "mock") {
    if (env.NODE_ENV !== "test") {
      throw new RunnerConfigError("FARM_BOTS_RUNNER=mock is for tests only (NODE_ENV=test): the mock runs no player code.");
    }
    return "mock";
  }
  if (value === "local") {
    return "local";
  }
  if (env.NODE_ENV === "development") {
    return "local";
  }
  throw new RunnerConfigError("FARM_BOTS_RUNNER is unset: set it to local to run code on this machine (only development defaults to local).");
}

/**
 * How long a JVM on this machine may take before it is stopped. Only the local game: the engine ends a program that runs too long by itself,
 * this only waits for Java to start and stop, and on a computer that is busy with other work that takes far more than the sandbox's 12 s.
 */
const LOCAL_PATIENCE = { runKillMs: 45_000, drillKillMs: 30_000 } as const;

/** One LocalRunner per server process: it finds the JDK once and sweeps stale run folders once. */
let localRunner: LocalRunner | null = null;

/** One SandboxRunner per server process: it reads the snapshot id and the jar once. */
let sandboxRunner: SandboxRunner | null = null;

/** The runner this environment selects (throws RunnerConfigError as {@link runnerKind} does). */
export function selectRunner(env: RunnerEnv = process.env): Runner {
  const kind = runnerKind(env);
  if (kind === "mock") {
    return new MockRunner();
  }
  if (kind === "sandbox") {
    sandboxRunner ??= new SandboxRunner();
    return sandboxRunner;
  }
  localRunner ??= new LocalRunner(LOCAL_PATIENCE);
  return localRunner;
}
