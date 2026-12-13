// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import firstSproutReference from "@/fixtures/engine/backend/envelopes/first-sprout.reference.json";
import { createMemoryStore, type KeyValueStore } from "@/lib/save/storage";
import { SAVE_KEY } from "@/lib/save/types";
import {
  BrowserStorageUnavailableError,
  LiveKitServerError,
  createLiveKit,
  getLiveKit,
  refusingStore,
} from "@/lib/ui/run/liveKit";
import type { RunKit } from "@/lib/ui/run/runKit";
import type { RunDone, RunSubmissionV2 } from "@/lib/ui/runTypes";

/**
 * lib/ui/run/liveKit.ts (brief-ui-w5-kitprep Update 5 item 2): backend's real controller and save store over
 * the given fetch and storage. The reply below is backend's real first-sprout reference envelope (FIXTURE,
 * handoff 4, sidecar in fixtures/engine/backend/envelopes), answered as /api/run would answer it.
 */

const REFERENCE_RUN: RunSubmissionV2 = {
  v: 2,
  mode: "run",
  objectiveId: "first-sprout",
  wrapper: "strategy-body",
  files: [
    {
      name: "Strategy.java",
      content: "drone.moveEast();\ndrone.plant(Crop.WHEAT);\ndrone.moveEast();\ndrone.plant(Crop.WHEAT);\ndrone.moveEast();\ndrone.plant(Crop.WHEAT);\n",
    },
  ],
  save: null,
};

interface SeenRequest {
  readonly url: string;
  readonly method: string;
  readonly body: unknown;
}

/** A fetch that records each request and answers the reference envelope, with the runId it carries. */
function referenceFetch(seen: SeenRequest[]) {
  return async (url: string, init: { method: string; body: string }): Promise<Response> => {
    seen.push({ url, method: init.method, body: JSON.parse(init.body) });
    return new Response(JSON.stringify(firstSproutReference), { status: 200, headers: { "Content-Type": "application/json" } });
  };
}

async function runOnce(kit: RunKit, submission: RunSubmissionV2 = REFERENCE_RUN): Promise<RunDone> {
  const submitted = kit.controller.submit(submission);
  if (!submitted.accepted) throw new Error(`refused: ${submitted.reason}`);
  const end = await submitted.ended;
  if (end.kind !== "done") throw new Error("aborted");
  return end.state;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createLiveKit", () => {
  it("is the live kind, with no FIXTURE outcome API", () => {
    const kit = createLiveKit({ kv: createMemoryStore(), fetch: referenceFetch([]) });
    expect(kit.kind).toBe("live");
    expect("setOutcome" in kit).toBe(false);
    expect(kit.getSnapshot()).toEqual({ errors: [] });
  });

  it("sends the v2 submission to POST /api/run through the given fetch", async () => {
    const seen: SeenRequest[] = [];
    const kit = createLiveKit({ kv: createMemoryStore(), fetch: referenceFetch(seen) });
    await runOnce(kit);
    expect(seen).toEqual([{ url: "/api/run", method: "POST", body: REFERENCE_RUN }]);
  });

  it("commits a passed reply's save into the given storage", async () => {
    const kv = createMemoryStore();
    const kit = createLiveKit({ kv, fetch: referenceFetch([]) });
    const before = kv.getItem(SAVE_KEY);
    const done = await runOnce(kit);
    expect(done.response.status).toBe("ok");
    expect(done.response.runId).toBe(firstSproutReference.runId);
    expect(done.response.verdict?.passed).toBe(true);
    expect(done.saveCommitted).toBe(true);
    const stored = kv.getItem(SAVE_KEY);
    expect(stored).not.toBe(before);
    expect(JSON.parse(stored ?? "null")).toEqual(kit.saveStore.getSnapshot().save);
    expect(kit.saveStore.getSnapshot().writeFailed).toBe(false);
    expect(kit.getSnapshot().errors).toEqual([]);
  });

  it("keeps progress in memory and flags writeFailed when storage refuses every write", async () => {
    const kit = createLiveKit({ kv: refusingStore(), fetch: referenceFetch([]) });
    const done = await runOnce(kit);
    expect(done.saveCommitted).toBe(true);
    expect(kit.saveStore.getSnapshot().writeFailed).toBe(true);
    expect(kit.saveStore.getSnapshot().save).not.toBeNull();
  });

  it("puts an error the controller catches in the kit's snapshot", async () => {
    const kit = createLiveKit({ kv: createMemoryStore(), fetch: referenceFetch([]) });
    kit.controller.subscribe(() => {
      throw new Error("a listener broke");
    });
    await runOnce(kit);
    expect(kit.getSnapshot().errors).toContainEqual(expect.objectContaining({ source: "run-controller", message: "a listener broke" }));
  });
});

describe("refusingStore", () => {
  it("reads nothing, removes nothing and refuses every write with a named error", () => {
    const store: KeyValueStore = refusingStore();
    expect(store.getItem(SAVE_KEY)).toBeNull();
    expect(store.keys()).toEqual([]);
    expect(() => store.removeItem(SAVE_KEY)).not.toThrow();
    expect(() => store.setItem(SAVE_KEY, "{}")).toThrow(BrowserStorageUnavailableError);
  });
});

describe("getLiveKit", () => {
  it("throws a named error without a window, as in a server render", () => {
    expect(() => getLiveKit()).toThrow(LiveKitServerError);
  });

  it("is one live kit per page, over the window's localStorage", () => {
    const local = createMemoryStore();
    const storage = { getItem: local.getItem, setItem: local.setItem, removeItem: local.removeItem, key: () => null, length: 0 };
    vi.stubGlobal("window", { localStorage: storage });
    const kit = getLiveKit();
    expect(kit.kind).toBe("live");
    expect(getLiveKit()).toBe(kit);
    expect(local.getItem(SAVE_KEY)).not.toBeNull();
  });
});
