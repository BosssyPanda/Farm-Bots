/*
 * The page's end of the SQL runtime (AGENTS.md §5.7): one warm Web Worker, requests one at a time, and a hard 2 s
 * limit. A wasm loop cannot be interrupted from inside, so the only stop is worker.terminate(); the next request
 * starts a fresh worker. Nothing here guesses a result: a stop or a crash comes back as itself, never as a pass.
 */

import { LIMITS } from "./core.mjs";
import type { SqlRequest, SqlResponse } from "./core.mjs";
import type { ServerIn, ServerOut } from "./server.mjs";

/** The part of a Worker the runner uses; a browser Worker fits, and tests wrap a node worker_thread. */
export interface WorkerLike {
  postMessage(message: ServerIn): void;
  terminate(): void | Promise<unknown>;
  onmessage: ((event: { data: ServerOut }) => void) | null;
  onerror: ((event: { message?: string }) => void) | null;
}

export type SqlRunResult =
  | { readonly status: "ok"; readonly response: SqlResponse }
  /** The query ran past the limit and the worker was terminated. */
  | { readonly status: "time_limit"; readonly message: string }
  /** The engine could not start or the worker died. The message is the engine's own. */
  | { readonly status: "engine_error"; readonly message: string };

export interface SqlRunnerOptions {
  readonly createWorker: () => WorkerLike;
  /** Where the self-hosted sql-wasm.wasm is served. */
  readonly wasmUrl: string;
  readonly timeoutMs?: number;
  /** How long a cold start may take before it counts as an engine error (the limit applies to the query only). */
  readonly startMs?: number;
}

export interface SqlRunner {
  run(request: SqlRequest): Promise<SqlRunResult>;
  /** Stops the worker for good (a page leaving the SQL screen). */
  dispose(): void;
}

export const TIME_LIMIT_MESSAGE = "The query ran for more than 2 seconds and was stopped. Check for a loop that never ends.";

export function createSqlRunner(options: SqlRunnerOptions): SqlRunner {
  const timeoutMs = options.timeoutMs ?? LIMITS.timeoutMs;
  const startMs = options.startMs ?? 15_000;
  let worker: WorkerLike | null = null;
  let ready: Promise<void> | null = null;
  let nextId = 1;
  let queue: Promise<unknown> = Promise.resolve();

  const kill = (): void => {
    const old = worker;
    worker = null;
    ready = null;
    if (old !== null) {
      old.onmessage = null;
      old.onerror = null;
      void old.terminate();
    }
  };

  const start = (): Promise<void> => {
    const created = options.createWorker();
    worker = created;
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("The SQL engine did not start in time.")), startMs);
      created.onmessage = (event) => {
        if (event.data.type === "ready") {
          clearTimeout(timer);
          resolve();
        } else if (event.data.type === "failure") {
          clearTimeout(timer);
          reject(new Error(event.data.message));
        }
      };
      created.onerror = (event) => {
        clearTimeout(timer);
        reject(new Error(event.message ?? "The SQL engine stopped."));
      };
      created.postMessage({ type: "init", wasmUrl: options.wasmUrl });
    });
  };

  const runOne = async (request: SqlRequest): Promise<SqlRunResult> => {
    if (worker === null) ready = start();
    try {
      await ready;
    } catch (error) {
      kill();
      return { status: "engine_error", message: error instanceof Error ? error.message : String(error) };
    }
    const active = worker;
    if (active === null) return { status: "engine_error", message: "The SQL engine stopped." };
    const id = nextId++;
    return new Promise<SqlRunResult>((resolve) => {
      const timer = setTimeout(() => {
        kill();
        resolve({ status: "time_limit", message: TIME_LIMIT_MESSAGE });
      }, timeoutMs);
      const finish = (result: SqlRunResult): void => {
        clearTimeout(timer);
        resolve(result);
      };
      active.onmessage = (event) => {
        const message = event.data;
        if (message.type === "response" && message.id === id) finish({ status: "ok", response: message.response });
        else if (message.type === "failure" && (message.id === id || message.id === null)) {
          kill();
          finish({ status: "engine_error", message: message.message });
        }
      };
      active.onerror = (event) => {
        kill();
        finish({ status: "engine_error", message: event.message ?? "The SQL engine stopped." });
      };
      active.postMessage({ type: "request", id, request });
    });
  };

  return {
    run(request) {
      const result = queue.then(() => runOne(request));
      queue = result.catch(() => undefined);
      return result;
    },
    dispose() {
      kill();
    },
  };
}
