/*
 * What every runner shares about the engine (AGENTS.md §5.2): the production JVM flags, the module to start, the
 * kill deadlines, how the engine build's hash is read, how the marker line is found in stderr and the wording of
 * the reasons a runner stops a JVM. LocalRunner and SandboxRunner both import it, so a change here reaches both.
 */
import { readFileSync } from "node:fs";
import { MAX_ENVELOPE_BYTES, PLAYER_CODE_MARKER, type RunMode } from "./contract";

/** The production JVM flags (AGENTS.md §5.2 step 3; tests/api-run.test.ts checks them against the spec). */
export const PRODUCTION_FLAGS: ReadonlyArray<string> = [
  "-XX:+UseSerialGC",
  "-XX:TieredStopAtLevel=1",
  "-Xmx384m",
  "-XX:+ExitOnOutOfMemoryError",
  "-XX:+DisplayVMOutputToStderr",
];
export const ENGINE_MODULE = "farmbots/farmbots.cli.Main";
/** The runner stops a JVM still running this long after its start: run mode's 6 s deadline + grace + JVM start and exit. */
export const RUN_KILL_MS = 12_000;
/** The same for drill mode (3 s deadline). */
export const DRILL_KILL_MS = 6_000;
/** stderr is read only for the marker line, which comes early; past this much the rest is dropped. */
export const STDERR_KEEP_BYTES = 64 * 1024;

/** Kill timeouts in milliseconds, per mode; either may be overridden (tests do). */
export interface KillTimeouts {
  readonly runKillMs?: number;
  readonly drillKillMs?: number;
}

/** The kill deadline for a mode: drill mode's, or run mode's for every other mode. */
export function killMsFor(mode: RunMode, overrides: KillTimeouts = {}): number {
  return mode === "drill" ? (overrides.drillKillMs ?? DRILL_KILL_MS) : (overrides.runKillMs ?? RUN_KILL_MS);
}

/** Why the runner stopped a JVM that ran past its deadline (bug S2/S4: a stopped engine reports why). */
export function timeoutReason(killMs: number): string {
  return `The engine was still running after ${killMs / 1000} s, so the runner stopped it.`;
}

/** Why the runner stopped a JVM whose fd 1 passed the envelope cap. */
export function outputCapReason(): string {
  return `The engine wrote more than ${MAX_ENVELOPE_BYTES} bytes, so the runner stopped it.`;
}

/** Why the runner stopped a JVM because the caller cancelled the run. */
export const CANCELLED_REASON = "The run was cancelled.";
/** Why a run never started because it was cancelled first. */
export const CANCELLED_BEFORE_START_REASON = "The run was cancelled before the engine started.";

/** The engine build's 16-character hash, from engine-hash.json; `fail` builds the setup error to throw. */
export function readEngineHash(hashPath: string, fail: (message: string) => Error): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(hashPath, "utf8"));
  } catch {
    throw fail(`The engine is not built: ${hashPath} is missing or unreadable. Run npm run engine:build.`);
  }
  const hash = (parsed as { engineHash?: unknown } | null)?.engineHash;
  if (typeof hash !== "string" || !/^[0-9a-f]{16}$/.test(hash)) {
    throw fail(`${hashPath} holds no engineHash. Run npm run engine:build.`);
  }
  return hash;
}

/** Whether stderr holds the marker line: the one stderr fact a runner reads (AGENTS.md §5.2). */
export function hasPlayerCodeMarker(stderr: string): boolean {
  return stderr.split("\n").some((line) => line === PLAYER_CODE_MARKER);
}
