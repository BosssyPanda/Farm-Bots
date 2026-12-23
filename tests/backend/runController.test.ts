// @vitest-environment node
// The RunController (M1 step 10, AGENTS.md §5.5): one run at a time, the save commits when the reply arrives
// (C6), only for the objective that was submitted (C3), a reply that is not ok never changes passes, mastery,
// saved code or the world (C15), and transport failures become typed infra_error responses, never exceptions.
import { describe, expect, it, vi } from "vitest";
import type { RunControllerState, RunDone } from "@/lib/runner/contract";
import { INFRA_NETWORK, INFRA_REPLY, RUNNER_BUSY_MESSAGE, runApiResponse } from "@/lib/runner/contract";
import { levelOf } from "@/lib/game/level";
import { runHash } from "@/lib/game/progress";
import { envelope, reply, rig, routeInfraError, submission } from "./fixtures/runReplies";

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("the request", () => {
  it("POSTs the submission as JSON to /api/run, without a runId", async () => {
    const { controller, net } = rig();
    const sub = submission();
    const result = controller.submit(sub);
    expect(result.accepted).toBe(true);
    expect(net.calls).toHaveLength(1);
    expect(net.calls[0]).toMatchObject({ url: "/api/run", method: "POST", headers: { "Content-Type": "application/json" } });
    const sent = JSON.parse(net.calls[0].body) as Record<string, unknown>;
    expect(sent).toEqual(sub);
    expect(sent).not.toHaveProperty("runId");
    net.answer(reply(200, envelope(sub)));
    if (result.accepted) {
      await result.ended;
    }
  });
});

describe("phases", () => {
  it("notifies on phase changes only and reports elapsed time from the monotonic clock", async () => {
    const { controller, net, tick } = rig();
    const seen: RunControllerState["phase"][] = [];
    controller.subscribe((state) => seen.push(state.phase));
    expect(controller.getState()).toEqual({ phase: "idle" });
    const sub = submission();
    const result = controller.submit(sub);
    const running = controller.getState();
    expect(running.phase).toBe("running");
    tick(3200);
    if (running.phase === "running") {
      expect(running.elapsedMs()).toBe(3200);
      expect(running.submission).toBe(sub);
    }
    expect(seen).toEqual(["running"]); // time passing notifies no one
    net.answer(reply(200, envelope(sub)));
    if (!result.accepted) {
      throw new Error("expected the run to be accepted");
    }
    const end = await result.ended;
    expect(seen).toEqual(["running", "done"]);
    expect(end.kind).toBe("done");
    expect(controller.getState().phase).toBe("done");
    // done to running: the next submit replaces the held reply.
    controller.submit(submission());
    expect(seen).toEqual(["running", "done", "running"]);
    controller.abort();
    expect(seen).toEqual(["running", "done", "running", "idle"]);
    controller.abort(); // nothing in flight: nothing happens
    expect(seen).toHaveLength(4);
  });

  it("stops notifying an unsubscribed listener and survives a listener that throws", async () => {
    const { controller, net, errors } = rig();
    const quiet = vi.fn();
    const off = controller.subscribe(quiet);
    off();
    const failure = new Error("bad listener");
    controller.subscribe(() => {
      throw failure;
    });
    const later = vi.fn();
    controller.subscribe(later);
    const sub = submission();
    const result = controller.submit(sub);
    net.answer(reply(200, envelope(sub)));
    if (result.accepted) {
      await result.ended;
    }
    expect(quiet).not.toHaveBeenCalled();
    expect(later).toHaveBeenCalledTimes(2);
    expect(errors).toEqual([failure, failure]); // reported, never swallowed: running and done
  });
});

describe("C5: single flight", () => {
  it("refuses a second submit while running, changes nothing, and still commits the first reply", async () => {
    const { controller, net, saveStore } = rig();
    const first = submission();
    const result = controller.submit(first);
    const before = controller.getState();
    const second = controller.submit(submission({ objectiveId: "harvest-til-done" }));
    expect(second).toEqual({ accepted: false, reason: "already-running" });
    expect(controller.getState()).toBe(before);
    expect(net.calls).toHaveLength(1);
    net.answer(reply(200, envelope(first)));
    if (!result.accepted) {
      throw new Error("expected the first run to be accepted");
    }
    const end = await result.ended;
    expect(end.kind === "done" && end.state.saveCommitted).toBe(true);
    expect(saveStore.getSnapshot().save?.progress.objectives["first-sprout"].passes).toHaveLength(1);
    expect(saveStore.getSnapshot().save?.progress.objectives["harvest-til-done"]).toBeUndefined();
  });
});

describe("C6: the save commits when the reply arrives", () => {
  it("has the pass in the save before the state turns done, so before any playback", async () => {
    const { controller, net, saveStore } = rig();
    let passesAtDone = -1;
    controller.subscribe((state) => {
      if (state.phase === "done") {
        passesAtDone = saveStore.getSnapshot().save?.progress.objectives["first-sprout"]?.passes.length ?? 0;
      }
    });
    const sub = submission();
    const result = controller.submit(sub);
    net.answer(reply(200, envelope(sub)));
    if (result.accepted) {
      await result.ended;
    }
    expect(passesAtDone).toBe(1);
  });

  it("drops a reply that arrives after abort(): the save is unchanged and ended settles aborted", async () => {
    const { controller, net, saveStore } = rig(true);
    const sub = submission();
    const result = controller.submit(sub);
    const before = saveStore.getSnapshot();
    controller.abort();
    expect(controller.getState()).toEqual({ phase: "idle" });
    net.answer(reply(200, envelope(sub))); // the server answered anyway
    await settle();
    if (!result.accepted) {
      throw new Error("expected the run to be accepted");
    }
    expect(await result.ended).toEqual({ kind: "aborted" });
    expect(controller.getState()).toEqual({ phase: "idle" });
    expect(saveStore.getSnapshot()).toBe(before);
  });

  it("accepts a new run right after an abort and ignores the old reply", async () => {
    const { controller, net, saveStore } = rig(true);
    const first = submission({}, "a");
    controller.submit(first);
    controller.abort();
    const second = submission({ objectiveId: "harvest-til-done" }, "b");
    const result = controller.submit(second);
    expect(result.accepted).toBe(true);
    net.answer(reply(200, envelope(first))); // answers the aborted call
    net.answer(reply(200, envelope(second)));
    if (result.accepted) {
      const end = await result.ended;
      expect(end.kind === "done" && end.state.submission).toBe(second);
    }
    expect(saveStore.getSnapshot().save?.progress.objectives["first-sprout"]).toBeUndefined();
    expect(saveStore.getSnapshot().save?.progress.objectives["harvest-til-done"].passes).toHaveLength(1);
  });
});

describe("C3: a reply for another objective never commits", () => {
  it("becomes an infra-reply and leaves the save as it was", async () => {
    const { controller, net, saveStore } = rig();
    const sub = submission();
    const before = saveStore.getSnapshot();
    const result = controller.submit(sub);
    net.answer(reply(200, envelope(sub, { objectiveId: "harvest-til-done" })));
    if (!result.accepted) {
      throw new Error("expected the run to be accepted");
    }
    const end = await result.ended;
    const state = end.kind === "done" ? end.state : null;
    expect(state?.saveCommitted).toBe(false);
    expect(state?.response).toMatchObject({ status: "infra_error", diagnostics: [{ code: INFRA_REPLY }] });
    expect(saveStore.getSnapshot()).toBe(before);
  });
});

describe("transport failures never throw", () => {
  async function ended(setup: (net: ReturnType<typeof rig>["net"], sub: ReturnType<typeof submission>) => void): Promise<RunDone> {
    const { controller, net, saveStore } = rig();
    const before = saveStore.getSnapshot();
    const sub = submission();
    const result = controller.submit(sub);
    setup(net, sub);
    if (!result.accepted) {
      throw new Error("expected the run to be accepted");
    }
    const end = await result.ended;
    if (end.kind !== "done") {
      throw new Error("expected done");
    }
    expect(end.state.saveCommitted).toBe(false);
    expect(saveStore.getSnapshot()).toBe(before);
    expect(controller.getState()).toBe(end.state);
    return end.state;
  }

  it("fetch rejecting gives infra-network", async () => {
    const done = await ended((net) => net.answer(new TypeError("Failed to fetch")));
    expect(done.response).toMatchObject({ status: "infra_error", runId: null, objectiveId: null, run: null, verdict: null });
    expect(done.response.diagnostics).toHaveLength(1);
    expect(done.response.diagnostics[0].code).toBe(INFRA_NETWORK);
    expect(done.response.meta.engineHash).toBe("");
  });

  it("a 429 without a contract body (an HTML firewall page, plain text, JSON without v 2) becomes a controller-built runner_busy", async () => {
    for (const body of ["<html><body>Too Many Requests</body></html>", "Too Many Requests", "", '{"error":"slow down"}']) {
      const done = await ended((net) => net.answer(reply(429, body)));
      expect(done.response).toMatchObject({ status: "runner_busy", runId: null, objectiveId: "first-sprout", run: null, verdict: null });
      expect(done.response.diagnostics).toEqual([
        { code: "runner-busy", file: null, line: 0, col: 0, endLine: 0, endCol: 0, message: "Too many runs in a short time. Wait a moment and run again." },
      ]);
      expect(done.response.diagnostics[0].message).toBe(RUNNER_BUSY_MESSAGE);
      expect(done.response.meta).toMatchObject({ engineHash: "", frameBytes: 0 });
      expect(done.saveCommitted).toBe(false);
    }
  });

  it("a contract runner_busy, quota_exhausted and objective_locked reply passes through as that status and leaves the save alone", async () => {
    const cases = [
      ["runner_busy", 429],
      ["quota_exhausted", 429],
      ["objective_locked", 409],
    ] as const;
    for (const [status, httpStatus] of cases) {
      const done = await ended((net) => net.answer(reply(httpStatus, runApiResponse(status, "first-sprout", `The server says ${status}.`, 4))));
      expect(done.response.status).toBe(status);
      expect(done.response.diagnostics[0].message).toBe(`The server says ${status}.`);
      expect(done.saveCommitted).toBe(false);
    }
  });

  it("a 429 that claims contract v2 but is malformed stays infra-reply, so a server bug shows", async () => {
    const done = await ended((net) => net.answer(reply(429, { ...runApiResponse("runner_busy", "first-sprout", "x", 1), objectiveId: "other" })));
    expect(done.response.status).toBe("infra_error");
    expect(done.response.diagnostics[0].code).toBe(INFRA_REPLY);
  });

  it("a runner_busy reply at the wrong HTTP status stays infra-reply (the pairing is exact)", async () => {
    const done = await ended((net) => net.answer(reply(200, runApiResponse("runner_busy", "first-sprout", "x", 1))));
    expect(done.response.diagnostics[0].code).toBe(INFRA_REPLY);
  });

  it("a 403 or 503 page without a contract body stays infra-reply", async () => {
    expect((await ended((net) => net.answer(reply(403, "<html>Forbidden</html>")))).response.diagnostics[0].code).toBe(INFRA_REPLY);
    expect((await ended((net) => net.answer(reply(503, "<html>Unavailable</html>")))).response.diagnostics[0].code).toBe(INFRA_REPLY);
  });

  it("junk JSON, a 502 page and a body that cannot be read give infra-reply or infra-network", async () => {
    expect((await ended((net) => net.answer(reply(200, "{}")))).response.diagnostics[0].code).toBe(INFRA_REPLY);
    expect((await ended((net) => net.answer(reply(502, "Bad Gateway")))).response.diagnostics[0].code).toBe(INFRA_REPLY);
    expect((await ended((net) => net.answer(reply(200, ""))) ).response.diagnostics[0].code).toBe(INFRA_REPLY);
  });

  it("passes the route's own infra_error through as it is", async () => {
    const done = await ended((net) => net.answer(reply(503, routeInfraError("infra-runner", "No runner is configured."))));
    expect(done.response.diagnostics[0]).toMatchObject({ code: "infra-runner", message: "No runner is configured." });
  });
});

describe("what a reply does to the save", () => {
  it("reports what a pass paid on the done state: the XP the save gained and its level change; a repeat pass pays 0; a failure none", async () => {
    const { controller, net, saveStore } = rig();
    const before = saveStore.getSnapshot().save?.xp.total ?? 0;
    const pass = submission({}, "pass-code");
    let result = controller.submit(pass);
    net.answer(reply(200, envelope(pass, { seed: 5 })));
    let end = result.accepted ? await result.ended : null;
    const after = saveStore.getSnapshot().save?.xp.total ?? 0;
    const levelUp = levelOf(after) > levelOf(before) ? [levelOf(before), levelOf(after)] : null;
    expect(after).toBeGreaterThan(before);
    expect(end?.kind === "done" ? end.state.reward : undefined).toEqual({ xp: after - before, levelUp, firstPass: true, ticks: 1, oldBestTicks: null, mastered: [], rightRow: expect.any(Number) });
    const again = submission({}, "pass-code, again");
    result = controller.submit(again);
    net.answer(reply(200, envelope(again, { seed: 6 })));
    end = result.accepted ? await result.ended : null;
    expect(end?.kind === "done" ? end.state.reward : undefined).toEqual({ xp: 0, levelUp: null, firstPass: false, ticks: 1, oldBestTicks: 1, mastered: [], rightRow: expect.any(Number) });
    const fail = submission({}, "failing code");
    result = controller.submit(fail);
    net.answer(reply(200, envelope(fail, { passed: false, seed: 7 })));
    end = result.accepted ? await result.ended : null;
    expect(end?.kind === "done" && end.state.saveCommitted).toBe(true);
    expect(end?.kind === "done" ? end.state.reward : undefined).toBeNull();
  });

  it("commits a pass, and a counted failure of a changed code, for the submitted objective", async () => {
    const { controller, net, saveStore } = rig();
    const pass = submission({}, "pass-code");
    let result = controller.submit(pass);
    net.answer(reply(200, envelope(pass, { seed: 5 })));
    if (result.accepted) {
      await result.ended;
    }
    expect(saveStore.getSnapshot().save?.progress.objectives["first-sprout"]).toMatchObject({ status: "passed" });
    const fail = submission({}, "other-code");
    result = controller.submit(fail);
    net.answer(reply(200, envelope(fail, { passed: false, seed: 6 })));
    const end = result.accepted ? await result.ended : null;
    expect(end?.kind === "done" && end.state.saveCommitted).toBe(true);
    expect(saveStore.getSnapshot().save?.progress.objectives["first-sprout"].failedRuns).toBe(1);
  });

  it("a rerun of unchanged crashing code changes nothing, and saveCommitted says so", async () => {
    const { controller, net, saveStore } = rig();
    const sub = submission({}, "same");
    for (const expected of [true, false]) {
      const result = controller.submit(sub);
      net.answer(reply(200, envelope(sub, { status: "runtime_error", passed: false })));
      const end = result.accepted ? await result.ended : null;
      expect(end?.kind === "done" && end.state.saveCommitted).toBe(expected);
    }
    expect(saveStore.getSnapshot().save?.progress.objectives["first-sprout"].lastRunHash).toBe(runHash(sub.files));
  });

  it("a rerun of unchanged failing ok code reports saveCommitted false the second time", async () => {
    const { controller, net, saveStore } = rig();
    const sub = submission({}, "same failing code");
    const seen: boolean[] = [];
    for (const seed of [1, 2]) {
      const result = controller.submit(sub);
      net.answer(reply(200, envelope(sub, { passed: false, seed })));
      const end = result.accepted ? await result.ended : null;
      seen.push(end?.kind === "done" && end.state.saveCommitted);
    }
    expect(seen).toEqual([true, false]);
    expect(saveStore.getSnapshot().save?.progress.objectives["first-sprout"].failedRuns).toBe(1);
  });

  it("saveCommitted is false while no save is loaded (corrupt and not replaced)", async () => {
    const { controller, net, saveStore, kv } = rig();
    expect(saveStore.getSnapshot().save).not.toBeNull();
    // A second store over a corrupt key, with its own controller.
    const { createSaveStore } = await import("@/lib/client/saveStore");
    const { createRunController } = await import("@/lib/client/runController");
    const { registry } = await import("./fixtures/runReplies");
    kv.setItem("farmbots.save.v2", "garbage");
    const broken = createSaveStore({ registry, kv, now: () => 1 });
    expect(broken.getSnapshot().save).toBeNull();
    const own = createRunController({ fetch: net.fetch, clock: () => 0, now: () => 1, offsetMinutes: () => 0, saveStore: broken, registry });
    const sub = submission();
    const result = own.submit(sub);
    net.answer(reply(200, envelope(sub)));
    const end = result.accepted ? await result.ended : null;
    expect(end?.kind === "done" && end.state.saveCommitted).toBe(false);
    expect(controller.getState().phase).toBe("idle");
  });
});

describe("a hand-written RunTransport", () => {
  it("drives the controller with new Response(JSON.stringify(envelope), { status: 200 })", async () => {
    const { createRunController } = await import("@/lib/client/runController");
    const { createSaveStore } = await import("@/lib/client/saveStore");
    const { createMemoryStore } = await import("@/lib/save/storage");
    const { NOW, registry } = await import("./fixtures/runReplies");
    const sub = submission();
    const seen: Array<{ url: string; method: string; aborted: boolean }> = [];
    const transport: import("@/lib/client/runController").RunTransport = async (url, init) => {
      seen.push({ url, method: init.method, aborted: init.signal.aborted });
      return new Response(JSON.stringify(envelope(sub)), { status: 200 });
    };
    const saveStore = createSaveStore({ registry, kv: createMemoryStore(), now: () => NOW });
    const controller = createRunController({ fetch: transport, clock: () => 0, now: () => NOW, offsetMinutes: () => 0, saveStore, registry });
    const result = controller.submit(sub);
    if (!result.accepted) {
      throw new Error("expected the run to be accepted");
    }
    const end = await result.ended;
    expect(seen).toEqual([{ url: "/api/run", method: "POST", aborted: false }]);
    expect(end.kind === "done" && end.state.response.status).toBe("ok");
    expect(end.kind === "done" && end.state.saveCommitted).toBe(true);
  });

  it("is satisfied by the global fetch (a type-level check)", () => {
    const transport: import("@/lib/client/runController").RunTransport = fetch;
    expect(typeof transport).toBe("function");
  });

  it("is called unbound, so a browser's fetch works when passed as is", async () => {
    const { createRunController } = await import("@/lib/client/runController");
    const { createSaveStore } = await import("@/lib/client/saveStore");
    const { createMemoryStore } = await import("@/lib/save/storage");
    const { NOW, registry } = await import("./fixtures/runReplies");
    const sub = submission();
    // Like a browser's fetch, it rejects any receiver but the global object, such as the options object it
    // was passed in (Chrome 156: "Failed to execute 'fetch' on 'Window': Illegal invocation").
    const browserLikeFetch = function (this: unknown): Promise<Response> {
      if (this !== undefined && this !== globalThis) {
        return Promise.reject(new TypeError("Failed to execute 'fetch' on 'Window': Illegal invocation"));
      }
      return Promise.resolve(new Response(JSON.stringify(envelope(sub)), { status: 200 }));
    };
    const saveStore = createSaveStore({ registry, kv: createMemoryStore(), now: () => NOW });
    const controller = createRunController({ fetch: browserLikeFetch, clock: () => 0, now: () => NOW, offsetMinutes: () => 0, saveStore, registry });
    const result = controller.submit(sub);
    if (!result.accepted) {
      throw new Error("expected the run to be accepted");
    }
    const end = await result.ended;
    expect(end.kind === "done" && end.state.response.status).toBe("ok");
  });
});
