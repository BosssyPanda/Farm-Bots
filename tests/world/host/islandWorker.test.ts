// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  IslandBuildError,
  IslandWorkerCrashedError,
  IslandWorkerDisposedError,
  IslandWorkerTimeoutError,
  createIslandWorkerClient,
  type WorkerPort,
} from "@/components/world/host/islandWorkerClient";
import { ISLAND_WORKER_PROTOCOL, IslandWorkerProtocolError, collectTransferables, type BuildRequest } from "@/components/world/host/islandWorkerProtocol";
import { installIslandWorker, type WorkerScopePort } from "@/components/world/host/islandWorkerScope";

interface Pair {
  readonly port: WorkerPort;
  readonly scope: WorkerScopePort;
  readonly sent: unknown[];
  crash(reason: string): void;
  reply(data: unknown): void;
  readonly terminated: () => boolean;
}

/** One fake worker: both directions go through structuredClone with the transfer list, a microtask later. */
function fakePair(): Pair {
  let toWorker: ((data: unknown) => void) | null = null;
  let toPage: { message(data: unknown): void; crash(reason: string): void } | null = null;
  let dead = false;
  const sent: unknown[] = [];
  const deliver = (fn: (() => void) | null): void => queueMicrotask(() => (dead || fn === null ? undefined : fn()));
  return {
    sent,
    port: {
      postMessage(message, transfer) {
        sent.push(message);
        const copy = structuredClone(message, { transfer });
        deliver(toWorker && (() => toWorker?.(copy)));
      },
      terminate: () => {
        dead = true;
      },
      listen(handlers) {
        toPage = handlers;
        return () => (toPage = null);
      },
    },
    scope: {
      postMessage(message, transfer) {
        const copy = structuredClone(message, { transfer });
        deliver(() => toPage?.message(copy));
      },
      listen(onMessage) {
        toWorker = onMessage;
        return () => (toWorker = null);
      },
    },
    crash: (reason) => toPage?.crash(reason),
    reply: (data) => deliver(() => toPage?.message(data)),
    terminated: () => dead,
  };
}

const settle = async (): Promise<void> => {
  for (let i = 0; i < 4; i += 1) await Promise.resolve();
};

describe("island worker protocol: requests, replies and transfers", () => {
  it("builds off the main thread and transfers every typed array instead of copying it", async () => {
    const pair = fakePair();
    const made = { positions: new Float32Array([1, 2, 3]), nested: { index: new Uint16Array([0, 1, 2]) }, list: [new Float32Array([4])], label: "home" };
    const seen: BuildRequest[] = [];
    installIslandWorker(pair.scope, (request) => {
      seen.push(request);
      return made;
    });
    const client = createIslandWorkerClient<typeof made>({ spawn: () => pair.port, onUnexpected: () => undefined });
    const result = await client.build("home-farm", 20261212);
    expect(seen).toEqual([{ kind: "build", protocol: ISLAND_WORKER_PROTOCOL, id: 1, islandId: "home-farm", seed: 20261212 }]);
    expect(Array.from(result.payload.positions)).toEqual([1, 2, 3]);
    expect(Array.from(result.payload.nested.index)).toEqual([0, 1, 2]);
    expect([result.payload.list[0][0], result.payload.label]).toEqual([4, "home"]);
    expect([made.positions.byteLength, made.nested.index.byteLength, made.list[0].byteLength]).toEqual([0, 0, 0]);
    expect(result.buildMs).toBeGreaterThanOrEqual(0);
  });

  it("answers a builder that loads its code first (a promise) the same way, and turns its rejection into a failure", async () => {
    const pair = fakePair();
    installIslandWorker(pair.scope, async (request) => {
      if (request.islandId === "market-town") throw new RangeError("the chunk did not load");
      return { positions: new Float32Array([5, 6]) };
    });
    const client = createIslandWorkerClient<{ positions: Float32Array }>({ spawn: () => pair.port, onUnexpected: () => undefined });
    const built = await client.build("home-farm", 1);
    expect(Array.from(built.payload.positions)).toEqual([5, 6]);
    await expect(client.build("market-town", 1)).rejects.toThrow("RangeError: the chunk did not load");
  });

  it("collects each buffer once, through nesting and shared views, and nothing else", () => {
    const shared = new ArrayBuffer(16);
    const value = { a: new Float32Array(shared, 0, 2), b: [new Uint8Array(shared, 8, 4), { c: new Uint32Array(3) }], n: 4, s: "x", z: null };
    const found = collectTransferables(value);
    expect(found).toHaveLength(2);
    expect(found).toContain(shared);
  });

  it("turns a builder failure into a rejected build carrying the worker's error", async () => {
    const pair = fakePair();
    installIslandWorker(pair.scope, () => {
      throw new RangeError("no block build for market-town");
    });
    const client = createIslandWorkerClient({ spawn: () => pair.port, onUnexpected: () => undefined });
    const failure = client.build("market-town", 1);
    await expect(failure).rejects.toBeInstanceOf(IslandBuildError);
    await expect(failure).rejects.toThrow("RangeError: no block build for market-town");
  });

  it("answers a malformed request with a protocol failure rather than ignoring it", async () => {
    const pair = fakePair();
    const replies: unknown[] = [];
    installIslandWorker(pair.scope, () => ({}));
    pair.port.listen({ message: (data) => replies.push(data), crash: () => undefined });
    pair.port.postMessage({ kind: "paint" }, []);
    pair.port.postMessage({ kind: "build", protocol: 99, id: 7, islandId: "home-farm", seed: 1 }, []);
    await settle();
    expect(replies).toMatchObject([
      { kind: "failed", id: -1, error: { name: "IslandWorkerProtocolError" } },
      { kind: "failed", id: 7, error: { name: "IslandWorkerProtocolError" } },
    ]);
  });
});

describe("island worker client: matching, crashes, timeouts and dispose", () => {
  it("does not start a worker until the first build", () => {
    const spawn = vi.fn(() => fakePair().port);
    createIslandWorkerClient({ spawn, onUnexpected: () => undefined });
    expect(spawn).not.toHaveBeenCalled();
  });

  it("gives each build its own reply, even out of order", async () => {
    const pair = fakePair();
    const client = createIslandWorkerClient<string>({ spawn: () => pair.port, onUnexpected: () => undefined });
    const first = client.build("home-farm", 1);
    const second = client.build("home-farm", 2);
    const reply = (id: number, payload: string) => ({ kind: "built", protocol: ISLAND_WORKER_PROTOCOL, id, payload, buildMs: 1 });
    pair.reply(reply(2, "second"));
    pair.reply(reply(1, "first"));
    expect([(await first).payload, (await second).payload]).toEqual(["first", "second"]);
  });

  it("reports a reply nobody asked for, or a malformed one, instead of dropping it", async () => {
    const pair = fakePair();
    const unexpected: Error[] = [];
    const client = createIslandWorkerClient({ spawn: () => pair.port, onUnexpected: (error) => unexpected.push(error) });
    const waiting = client.build("home-farm", 1);
    pair.reply({ kind: "built", protocol: ISLAND_WORKER_PROTOCOL, id: 42, payload: null, buildMs: 1 });
    pair.reply({ kind: "built", id: 1 });
    await settle();
    expect(unexpected).toHaveLength(2);
    expect(unexpected.every((error) => error instanceof IslandWorkerProtocolError)).toBe(true);
    client.dispose();
    await expect(waiting).rejects.toBeInstanceOf(IslandWorkerDisposedError);
  });

  it("rejects every waiting build when the worker crashes, and starts a fresh worker for the next one", async () => {
    const pairs = [fakePair(), fakePair()];
    let spawned = 0;
    const client = createIslandWorkerClient({ spawn: () => pairs[spawned++].port, onUnexpected: () => undefined });
    const a = client.build("home-farm", 1);
    const b = client.build("home-farm", 2);
    pairs[0].crash("island.mjs failed to load");
    await expect(a).rejects.toBeInstanceOf(IslandWorkerCrashedError);
    await expect(b).rejects.toThrow("island.mjs failed to load");
    expect(pairs[0].terminated()).toBe(true);
    installIslandWorker(pairs[1].scope, () => "rebuilt");
    expect((await client.build("home-farm", 3)).payload).toBe("rebuilt");
    expect(spawned).toBe(2);
  });

  it("times a silent worker out, stops it, and uses a fresh worker next time", async () => {
    vi.useFakeTimers();
    try {
      const pairs = [fakePair(), fakePair()];
      let spawned = 0;
      const client = createIslandWorkerClient({ spawn: () => pairs[spawned++].port, timeoutMs: 5000, onUnexpected: () => undefined });
      const stuck = client.build("home-farm", 1);
      const assertion = expect(stuck).rejects.toBeInstanceOf(IslandWorkerTimeoutError);
      vi.advanceTimersByTime(5000);
      await assertion;
      expect(pairs[0].terminated()).toBe(true);
      installIslandWorker(pairs[1].scope, () => "fresh");
      expect((await client.build("home-farm", 2)).payload).toBe("fresh");
      expect(spawned).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("rejects waiting and later builds after dispose, and stops the worker", async () => {
    const pair = fakePair();
    const client = createIslandWorkerClient({ spawn: () => pair.port, onUnexpected: () => undefined });
    const waiting = client.build("home-farm", 1);
    client.dispose();
    await expect(waiting).rejects.toBeInstanceOf(IslandWorkerDisposedError);
    await expect(client.build("home-farm", 2)).rejects.toBeInstanceOf(IslandWorkerDisposedError);
    expect(pair.terminated()).toBe(true);
  });
});
