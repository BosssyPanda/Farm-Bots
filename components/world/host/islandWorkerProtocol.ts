/**
 * Messages between the page and the island worker (port plan must-have 1: the island builds off the main
 * thread). The page asks for one island build; the worker answers with the built arrays, moved (transferred)
 * rather than copied, or with the build's error. Every message carries the protocol version; anything else is
 * a protocol error, reported, never ignored.
 */

export const ISLAND_WORKER_PROTOCOL = 1;

export interface BuildRequest {
  readonly kind: "build";
  readonly protocol: typeof ISLAND_WORKER_PROTOCOL;
  /** Matches the reply to the request; unique per client. */
  readonly id: number;
  readonly islandId: string;
  readonly seed: number;
}

export interface BuildReply<P> {
  readonly kind: "built";
  readonly protocol: typeof ISLAND_WORKER_PROTOCOL;
  readonly id: number;
  readonly payload: P;
  /** How long the build took inside the worker, for the proof's main-thread metrics. */
  readonly buildMs: number;
}

export interface BuildFailure {
  readonly kind: "failed";
  readonly protocol: typeof ISLAND_WORKER_PROTOCOL;
  /** The request's id, or -1 when the request was too malformed to carry one. */
  readonly id: number;
  readonly error: { readonly name: string; readonly message: string };
}

export type WorkerReply<P> = BuildReply<P> | BuildFailure;

export class IslandWorkerProtocolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IslandWorkerProtocolError";
  }
}

type Fields = Readonly<Record<string, unknown>>;

const isFields = (data: unknown): data is Fields => typeof data === "object" && data !== null && !Array.isArray(data);
const isId = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

function checkEnvelope(data: unknown, what: string): Fields {
  if (!isFields(data)) throw new IslandWorkerProtocolError(`${what} is not an object`);
  if (data.protocol !== ISLAND_WORKER_PROTOCOL) {
    throw new IslandWorkerProtocolError(`${what} speaks protocol ${String(data.protocol)}, not ${ISLAND_WORKER_PROTOCOL}`);
  }
  return data;
}

/** The id a message carries, for answering a malformed one; -1 when it has none. */
export function messageId(data: unknown): number {
  return isFields(data) && isId(data.id) ? data.id : -1;
}

export function parseBuildRequest(data: unknown): BuildRequest {
  const fields = checkEnvelope(data, "the build request");
  if (fields.kind !== "build") throw new IslandWorkerProtocolError(`unknown request kind ${String(fields.kind)}`);
  if (!isId(fields.id)) throw new IslandWorkerProtocolError(`request id ${String(fields.id)} is not a whole number of at least 0`);
  if (typeof fields.islandId !== "string" || fields.islandId === "") throw new IslandWorkerProtocolError("the request names no island");
  if (!Number.isSafeInteger(fields.seed)) throw new IslandWorkerProtocolError(`seed ${String(fields.seed)} is not a whole number`);
  return { kind: "build", protocol: ISLAND_WORKER_PROTOCOL, id: fields.id, islandId: fields.islandId, seed: fields.seed as number };
}

/** A worker's reply, checked; the payload's own shape is the worker's (same build), so it passes as is. */
export function parseWorkerReply(data: unknown): WorkerReply<unknown> {
  const fields = checkEnvelope(data, "the worker's reply");
  if (!isId(fields.id) && fields.id !== -1) throw new IslandWorkerProtocolError(`reply id ${String(fields.id)} is not valid`);
  const id = fields.id as number;
  if (fields.kind === "built") {
    if (typeof fields.buildMs !== "number" || !("payload" in fields)) throw new IslandWorkerProtocolError("a built reply needs payload and buildMs");
    return { kind: "built", protocol: ISLAND_WORKER_PROTOCOL, id, payload: fields.payload, buildMs: fields.buildMs };
  }
  if (fields.kind === "failed" && isFields(fields.error) && typeof fields.error.name === "string" && typeof fields.error.message === "string") {
    return { kind: "failed", protocol: ISLAND_WORKER_PROTOCOL, id, error: { name: fields.error.name, message: fields.error.message } };
  }
  throw new IslandWorkerProtocolError(`unknown reply kind ${String(fields.kind)}`);
}

/** Every ArrayBuffer under `value` (typed arrays and DataViews, through objects and arrays), each once. */
export function collectTransferables(value: unknown): ArrayBuffer[] {
  const found = new Set<ArrayBuffer>();
  const walk = (node: unknown): void => {
    if (ArrayBuffer.isView(node)) {
      if (node.buffer instanceof ArrayBuffer) found.add(node.buffer);
      return;
    }
    if (Array.isArray(node)) node.forEach(walk);
    else if (isFields(node)) Object.values(node).forEach(walk);
  };
  walk(value);
  return [...found];
}
