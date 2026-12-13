// Test fixtures for the client side of a run (M1 step 10): the replies the run API sends, a fake fetch and a
// controller rig. Every envelope is built by envelope() below, so a field added to the contract is a one-line
// change here.
import registryData from "@/lib/content/registry.generated.json";
import { buildRegistry } from "@/lib/game/registry";
import { createRunController, type RunTransport } from "@/lib/client/runController";
import { createSaveStore } from "@/lib/client/saveStore";
import type { RunSubmissionV2 } from "@/lib/runner/contract";
import { createMemoryStore } from "@/lib/save/storage";
import { NO_OPS } from "./runOps";

export const NOW = 1_800_000_000_000;
export const RUN_ID = "run-id-from-the-server-1";
export const HASH = "0123456789abcdef";
export const registry = buildRegistry(registryData);

export function submission(overrides: Partial<RunSubmissionV2> = {}, code = "drone.moveEast();\n"): RunSubmissionV2 {
  return {
    v: 2,
    mode: "run",
    objectiveId: "first-sprout",
    wrapper: "strategy-body",
    files: [{ name: "Strategy.java", content: code }],
    save: null,
    ...overrides,
  };
}

const FREE_START = { width: 12, height: 8, x: 0, y: 0, d: {}, shelf: null, ledger: null };

export interface EnvelopeOptions {
  readonly runId?: string | null;
  readonly objectiveId?: string | null;
  readonly status?: string;
  readonly passed?: boolean;
  readonly seed?: number;
  readonly codeHash?: string;
  readonly runPart?: Record<string, unknown>;
  readonly overrides?: Record<string, unknown>;
}

/** One engine envelope for `sub`: an ok run with a verdict by default. The only place the envelope's fields are written. */
export function envelope(sub: RunSubmissionV2, options: EnvelopeOptions = {}): Record<string, unknown> {
  const passed = options.passed ?? true;
  const status = options.status ?? "ok";
  const crashed = status === "runtime_error";
  return {
    v: 2,
    runId: options.runId === undefined ? RUN_ID : options.runId,
    objectiveId: options.objectiveId === undefined ? sub.objectiveId : options.objectiveId,
    status,
    diagnostics: [],
    run: {
      start: FREE_START,
      frames: [
        { t: 1, a: "move", x: 1, y: 0, d: {}, w: {} },
        { t: 1, a: "end", x: 1, y: 0, d: {}, w: {}, shelf: null },
      ],
      frameCount: 2,
      framesTruncated: false,
      ticks: 1,
      ops: NO_OPS,
      tickLimit: 5000,
      stdout: "",
      stdoutTruncated: false,
      runtimeError: crashed ? { type: "IllegalStateException", message: "boom", file: "Strategy.java", line: 1 } : null,
      watchNamesDropped: 0,
      call: null,
      ...options.runPart,
    },
    verdict: {
      passed,
      checks: [passed ? { id: "completes", passed: true, message: null } : { id: "completes", passed: false, message: "case 3 failed" }],
      seed: options.seed ?? 1234,
      codeHash: options.codeHash ?? HASH,
      ops: { compares: 0, swaps: 0, probes: 0 },
      cases: { passed: passed ? 20 : 16, total: 20 },
    },
    meta: { engineHash: HASH, elapsedMs: 412, frameBytes: 120 },
    ...options.overrides,
  };
}

/** The infra_error the run API's route builds itself (app/api/run/route.ts failure()). */
export function routeInfraError(code = "infra-runner", message = "No runner is configured.", engineHash = ""): Record<string, unknown> {
  return {
    v: 2,
    runId: null,
    objectiveId: null,
    status: "infra_error",
    diagnostics: [{ code, file: null, line: 0, col: 0, endLine: 0, endCol: 0, message }],
    run: null,
    verdict: null,
    meta: { engineHash, elapsedMs: 3, frameBytes: 0 },
  };
}

export interface FakeReply {
  readonly status: number;
  readonly body: string;
}

export const reply = (status: number, body: unknown): FakeReply => ({ status, body: typeof body === "string" ? body : JSON.stringify(body) });

export interface FakeFetch {
  readonly fetch: RunTransport;
  readonly calls: Array<{ url: string; method: string; headers: Record<string, string>; body: string }>;
  /** Answers the oldest unanswered call with a reply, or rejects it. */
  answer(next: FakeReply | Error): void;
  /** How many calls wait for an answer. */
  pending(): number;
}

/** A fetch whose every call waits until the test answers it. Honours the abort signal like a real fetch, unless `ignoreAbort` (a reply that still arrives). */
export function fakeFetch(ignoreAbort = false): FakeFetch {
  const calls: FakeFetch["calls"] = [];
  const waiting: Array<{ resolve: (value: FakeReply) => void; reject: (error: Error) => void }> = [];
  const fetch: RunTransport = (url, init) =>
    new Promise((resolve, reject) => {
      calls.push({ url, method: init.method, headers: init.headers, body: init.body });
      const entry = {
        resolve: (value: FakeReply) => resolve(new Response(value.body, { status: value.status })),
        reject,
      };
      waiting.push(entry);
      if (!ignoreAbort) {
        init.signal.addEventListener("abort", () => reject(new Error("aborted")));
      }
    });
  return {
    fetch,
    calls,
    answer(next) {
      const entry = waiting.shift();
      if (entry === undefined) {
        throw new Error("no fetch call is waiting");
      }
      if (next instanceof Error) {
        entry.reject(next);
      } else {
        entry.resolve(next);
      }
    },
    pending: () => waiting.length,
  };
}

/** A controller over a fake fetch and an in-memory store. */
export function rig(ignoreAbort = false) {
  const kv = createMemoryStore();
  const errors: unknown[] = [];
  const onError = (error: unknown): void => void errors.push(error);
  const saveStore = createSaveStore({ registry, kv, now: () => NOW, newId: () => "test-save-id", onError });
  const net = fakeFetch(ignoreAbort);
  let clock = 0;
  const controller = createRunController({ fetch: net.fetch, clock: () => clock, now: () => NOW, offsetMinutes: () => 0, saveStore, registry, onError });
  return { kv, saveStore, net, controller, errors, tick: (ms: number) => void (clock += ms) };
}
