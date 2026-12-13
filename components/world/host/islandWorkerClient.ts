/**
 * The page's side of the island worker. Starts the worker on the first build, matches each reply to its
 * request, and turns every way a build can fail into a typed rejection: the build's own error, a crashed
 * worker, a worker that stays silent past the timeout (it is stopped; the next build starts a fresh one), and
 * dispose. A reply nobody asked for goes to `onUnexpected`; nothing is dropped silently.
 */
import { ISLAND_WORKER_PROTOCOL, IslandWorkerProtocolError, parseWorkerReply, type BuildRequest, type WorkerReply } from "./islandWorkerProtocol";

export interface WorkerPort {
  readonly postMessage: (message: unknown, transfer: Transferable[]) => void;
  readonly terminate: () => void;
  /** Subscribes to replies and to the worker failing; returns the unsubscribe. */
  readonly listen: (handlers: { readonly message: (data: unknown) => void; readonly crash: (reason: string) => void }) => () => void;
}

export interface BuildResult<P> {
  readonly payload: P;
  readonly buildMs: number;
}

export interface IslandWorkerClient<P> {
  readonly build: (islandId: string, seed: number) => Promise<BuildResult<P>>;
  /** Stops the worker; waiting and later builds reject with IslandWorkerDisposedError. */
  readonly dispose: () => void;
}

export interface IslandWorkerClientOptions {
  readonly spawn: () => WorkerPort;
  readonly timeoutMs?: number;
  readonly onUnexpected: (error: Error) => void;
}

/** The island builds in about 0.12 s on the M2 (about 0.5 s at a 4x slowdown); 20 s means the worker is stuck. */
export const DEFAULT_BUILD_TIMEOUT_MS = 20_000;

export class IslandBuildError extends Error {
  constructor(remote: { readonly name: string; readonly message: string }) {
    super(`${remote.name}: ${remote.message}`);
    this.name = "IslandBuildError";
  }
}

export class IslandWorkerCrashedError extends Error {
  constructor(reason: string) {
    super(`the island worker crashed: ${reason}`);
    this.name = "IslandWorkerCrashedError";
  }
}

export class IslandWorkerTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`the island worker did not answer within ${timeoutMs} ms, so it was stopped`);
    this.name = "IslandWorkerTimeoutError";
  }
}

export class IslandWorkerDisposedError extends Error {
  constructor() {
    super("the island worker client was disposed");
    this.name = "IslandWorkerDisposedError";
  }
}

interface Waiting<P> {
  readonly resolve: (result: BuildResult<P>) => void;
  readonly reject: (error: Error) => void;
  readonly timer: ReturnType<typeof setTimeout>;
}

/** The client's state; the helpers below take it instead of closing over it. */
interface Client<P> {
  readonly options: IslandWorkerClientOptions;
  readonly timeoutMs: number;
  readonly waiting: Map<number, Waiting<P>>;
  port: WorkerPort | null;
  unlisten: () => void;
  nextId: number;
  disposed: boolean;
}

function failAll<P>(client: Client<P>, error: () => Error): void {
  for (const entry of client.waiting.values()) {
    clearTimeout(entry.timer);
    entry.reject(error());
  }
  client.waiting.clear();
}

function stopWorker<P>(client: Client<P>): void {
  client.unlisten();
  client.unlisten = () => undefined;
  client.port?.terminate();
  client.port = null;
}

function onMessage<P>(client: Client<P>, data: unknown): void {
  let reply: WorkerReply<unknown>;
  try {
    reply = parseWorkerReply(data);
  } catch (error) {
    client.options.onUnexpected(error instanceof Error ? error : new Error(String(error)));
    return;
  }
  const entry = client.waiting.get(reply.id);
  if (entry === undefined) {
    client.options.onUnexpected(new IslandWorkerProtocolError(`a ${reply.kind} reply for build ${reply.id}, which is not waiting`));
    return;
  }
  client.waiting.delete(reply.id);
  clearTimeout(entry.timer);
  // The payload's shape is the worker's own (same build), as the protocol notes.
  if (reply.kind === "built") entry.resolve({ payload: reply.payload as P, buildMs: reply.buildMs });
  else entry.reject(new IslandBuildError(reply.error));
}

function workerPort<P>(client: Client<P>): WorkerPort {
  if (client.port !== null) return client.port;
  const started = client.options.spawn();
  client.port = started;
  client.unlisten = started.listen({
    message: (data) => onMessage(client, data),
    crash: (reason) => {
      stopWorker(client);
      failAll(client, () => new IslandWorkerCrashedError(reason));
    },
  });
  return started;
}

function startBuild<P>(client: Client<P>, islandId: string, seed: number): Promise<BuildResult<P>> {
  if (client.disposed) return Promise.reject(new IslandWorkerDisposedError());
  const target = workerPort(client);
  const id = client.nextId;
  client.nextId += 1;
  return new Promise<BuildResult<P>>((resolve, reject) => {
    const timer = setTimeout(() => {
      stopWorker(client);
      failAll(client, () => new IslandWorkerTimeoutError(client.timeoutMs));
    }, client.timeoutMs);
    client.waiting.set(id, { resolve, reject, timer });
    const request: BuildRequest = { kind: "build", protocol: ISLAND_WORKER_PROTOCOL, id, islandId, seed };
    target.postMessage(request, []);
  });
}

export function createIslandWorkerClient<P>(options: IslandWorkerClientOptions): IslandWorkerClient<P> {
  const client: Client<P> = {
    options,
    timeoutMs: options.timeoutMs ?? DEFAULT_BUILD_TIMEOUT_MS,
    waiting: new Map(),
    port: null,
    unlisten: () => undefined,
    nextId: 1,
    disposed: false,
  };
  return {
    build: (islandId, seed) => startBuild(client, islandId, seed),
    dispose: () => {
      client.disposed = true;
      stopWorker(client);
      failAll(client, () => new IslandWorkerDisposedError());
    },
  };
}

/** Starts the real worker. Next 15's webpack bundles the worker from this exact `new Worker(new URL(...))` form. */
export function spawnIslandWorker(): WorkerPort {
  const worker = new Worker(new URL("./islandWorker.ts", import.meta.url), { type: "module", name: "island-build" });
  return {
    postMessage: (message, transfer) => worker.postMessage(message, transfer),
    terminate: () => worker.terminate(),
    listen(handlers) {
      const onMessage = (event: MessageEvent<unknown>): void => handlers.message(event.data);
      const onError = (event: ErrorEvent): void => {
        event.preventDefault();
        handlers.crash(event.message || "the worker script failed to load or threw");
      };
      const onMessageError = (): void => handlers.crash("a reply could not be read (structured clone failed)");
      worker.addEventListener("message", onMessage);
      worker.addEventListener("error", onError);
      worker.addEventListener("messageerror", onMessageError);
      return () => {
        worker.removeEventListener("message", onMessage);
        worker.removeEventListener("error", onError);
        worker.removeEventListener("messageerror", onMessageError);
      };
    },
  };
}
