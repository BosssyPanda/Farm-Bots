/**
 * The island worker's side of the protocol: answers each build request with the built payload, its typed
 * arrays transferred, or with the error. Kept apart from the worker entry (islandWorker.ts) so tests can drive
 * it through a fake port without starting a worker.
 */
import {
  ISLAND_WORKER_PROTOCOL,
  collectTransferables,
  messageId,
  parseBuildRequest,
  type BuildFailure,
  type BuildReply,
  type BuildRequest,
} from "./islandWorkerProtocol";

export interface WorkerScopePort {
  readonly postMessage: (message: unknown, transfer: Transferable[]) => void;
  /** Subscribes to the page's messages; returns the unsubscribe. */
  readonly listen: (onMessage: (data: unknown) => void) => () => void;
}

export type PayloadBuilder<P> = (request: BuildRequest) => P | Promise<P>;

/** The parts of a dedicated worker's global scope the port needs. */
export interface DedicatedScopeLike {
  addEventListener(type: "message" | "messageerror", listener: (event: { readonly data?: unknown }) => void): void;
  removeEventListener(type: "message" | "messageerror", listener: (event: { readonly data?: unknown }) => void): void;
  postMessage(message: unknown, transfer: Transferable[]): void;
}

function failure(id: number, error: unknown): BuildFailure {
  const named = error instanceof Error ? error : new Error(String(error));
  return { kind: "failed", protocol: ISLAND_WORKER_PROTOCOL, id, error: { name: named.name, message: named.message } };
}

/** Starts answering build requests on `scope`; returns the uninstall. */
export function installIslandWorker<P>(scope: WorkerScopePort, build: PayloadBuilder<P>, now: () => number = () => performance.now()): () => void {
  return scope.listen((data) => {
    let request: BuildRequest;
    try {
      request = parseBuildRequest(data);
    } catch (error) {
      scope.postMessage(failure(messageId(data), error), []);
      return;
    }
    const started = now();
    const answer = (payload: P): void => {
      const reply: BuildReply<P> = { kind: "built", protocol: ISLAND_WORKER_PROTOCOL, id: request.id, payload, buildMs: now() - started };
      scope.postMessage(reply, collectTransferables(payload));
    };
    const fail = (error: unknown): void => scope.postMessage(failure(request.id, error), []);
    try {
      const built = build(request);
      if (built instanceof Promise) built.then(answer).catch(fail);
      else answer(built);
    } catch (error) {
      fail(error);
    }
  });
}

/** The worker's global scope as a port. A message the worker cannot even read is answered as a failure. */
export function scopePortOf(scope: DedicatedScopeLike): WorkerScopePort {
  return {
    postMessage: (message, transfer) => scope.postMessage(message, transfer),
    listen(onMessage) {
      const onData = (event: { readonly data?: unknown }): void => onMessage(event.data);
      const onBroken = (): void => scope.postMessage(failure(-1, new Error("the worker could not read a message from the page")), []);
      scope.addEventListener("message", onData);
      scope.addEventListener("messageerror", onBroken);
      return () => {
        scope.removeEventListener("message", onData);
        scope.removeEventListener("messageerror", onBroken);
      };
    },
  };
}
