import { act, render } from "@testing-library/react";
import { StrictMode, createElement } from "react";
import { describe, expect, it } from "vitest";
import { createWorldCache, type WorldCache } from "@/components/world/host/worldCache";
import { useWorldLease } from "@/components/world/host/useWorldLease";

interface FakeWorld {
  readonly key: string;
  readonly serial: number;
}

/** Deferred tasks run only when the test flushes them: the macrotask after React's StrictMode remount. */
function manualDefer(): { readonly defer: (task: () => void) => () => void; readonly flush: () => void; readonly pending: () => number } {
  const tasks = new Set<() => void>();
  return {
    defer: (task) => {
      tasks.add(task);
      return () => tasks.delete(task);
    },
    flush: () => {
      const due = [...tasks];
      tasks.clear();
      for (const task of due) task();
    },
    pending: () => tasks.size,
  };
}

function setup(build?: (key: string) => Promise<FakeWorld>): {
  readonly cache: WorldCache<FakeWorld>;
  readonly built: string[];
  readonly freed: FakeWorld[];
  readonly clock: ReturnType<typeof manualDefer>;
} {
  const built: string[] = [];
  const freed: FakeWorld[] = [];
  const clock = manualDefer();
  let serial = 0;
  const cache = createWorldCache<FakeWorld>({
    build:
      build ??
      ((key) => {
        built.push(key);
        serial += 1;
        return Promise.resolve({ key, serial });
      }),
    free: (world) => freed.push(world),
    defer: clock.defer,
  });
  return { cache, built, freed, clock };
}

describe("worldCache: one built world per island, freed exactly once", () => {
  it("shares one build between two users of the same island", async () => {
    const { cache, built } = setup();
    const a = cache.acquire("home-farm");
    const b = cache.acquire("home-farm");
    expect(await a.world).toBe(await b.world);
    expect(built).toEqual(["home-farm"]);
    expect(cache.users("home-farm")).toBe(2);
  });

  it("frees only after the last user leaves and the deferred task runs, then forgets the island", async () => {
    const { cache, freed, clock } = setup();
    const a = cache.acquire("home-farm");
    const b = cache.acquire("home-farm");
    const world = await a.world;
    a.release();
    clock.flush();
    expect(freed).toEqual([]);
    b.release();
    expect(freed).toEqual([]);
    clock.flush();
    expect(freed).toEqual([world]);
    expect(cache.has("home-farm")).toBe(false);
  });

  it("survives StrictMode's release-then-acquire in one macrotask: never freed, never rebuilt", async () => {
    const { cache, built, freed, clock } = setup();
    const first = cache.acquire("home-farm");
    first.release();
    const second = cache.acquire("home-farm");
    clock.flush();
    expect(await second.world).toBe(await first.world);
    expect([built, freed]).toEqual([["home-farm"], []]);
  });

  it("frees the old island once on an island switch and keeps the new one", async () => {
    const { cache, freed, clock } = setup();
    const home = cache.acquire("home-farm");
    const homeWorld = await home.world;
    const market = cache.acquire("market-town");
    home.release();
    clock.flush();
    expect(freed).toEqual([homeWorld]);
    expect(cache.users("market-town")).toBe(1);
    await market.world;
    clock.flush();
    expect(freed).toEqual([homeWorld]);
  });

  it("frees a world whose build was still running when its last user left, once the build ends", async () => {
    let finish: (world: FakeWorld) => void = () => undefined;
    const { cache, freed, clock } = setup(() => new Promise((resolve) => (finish = resolve)));
    cache.acquire("home-farm").release();
    clock.flush();
    expect(freed).toEqual([]);
    finish({ key: "home-farm", serial: 1 });
    await Promise.resolve();
    await Promise.resolve();
    expect(freed).toEqual([{ key: "home-farm", serial: 1 }]);
    expect(cache.has("home-farm")).toBe(false);
  });

  it("revives a pending build when a user returns before it ends: no second build, no free", async () => {
    let finish: (world: FakeWorld) => void = () => undefined;
    let builds = 0;
    const { cache, freed, clock } = setup(() => {
      builds += 1;
      return new Promise((resolve) => (finish = resolve));
    });
    cache.acquire("home-farm").release();
    clock.flush();
    const back = cache.acquire("home-farm");
    finish({ key: "home-farm", serial: 1 });
    expect(await back.world).toEqual({ key: "home-farm", serial: 1 });
    expect([builds, freed.length]).toEqual([1, 0]);
  });

  it("rejects every lease of a failed build, frees nothing, and builds again next time", async () => {
    let attempt = 0;
    const { cache, freed, clock } = setup((key) => {
      attempt += 1;
      return attempt === 1 ? Promise.reject(new Error("worker crashed")) : Promise.resolve({ key, serial: attempt });
    });
    const a = cache.acquire("home-farm");
    const b = cache.acquire("home-farm");
    await expect(a.world).rejects.toThrow("worker crashed");
    await expect(b.world).rejects.toThrow("worker crashed");
    expect(cache.has("home-farm")).toBe(false);
    a.release();
    b.release();
    clock.flush();
    expect(freed).toEqual([]);
    expect(await cache.acquire("home-farm").world).toEqual({ key: "home-farm", serial: 2 });
  });

  it("counts a lease released twice only once, so another user's world stays", async () => {
    const { cache, freed, clock } = setup();
    const a = cache.acquire("home-farm");
    const b = cache.acquire("home-farm");
    await b.world;
    a.release();
    a.release();
    clock.flush();
    expect([cache.users("home-farm"), freed.length]).toEqual([1, 0]);
  });

  it("forgets the island before calling free, so a free that throws cannot leave a half-freed entry", async () => {
    const clock = manualDefer();
    const cache = createWorldCache<FakeWorld>({
      build: (key) => Promise.resolve({ key, serial: 1 }),
      free: () => {
        throw new Error("dispose failed");
      },
      defer: clock.defer,
    });
    const lease = cache.acquire("home-farm");
    await lease.world;
    lease.release();
    expect(() => clock.flush()).toThrow("dispose failed");
    expect(cache.has("home-farm")).toBe(false);
  });
});

describe("useWorldLease under React StrictMode", () => {
  function Probe({ cache, island }: { readonly cache: WorldCache<FakeWorld>; readonly island: string }): null {
    useWorldLease(cache, island);
    return null;
  }

  it("builds once through the double mount, and frees once after the real unmount", async () => {
    const { cache, built, freed, clock } = setup();
    const view = render(createElement(StrictMode, null, createElement(Probe, { cache, island: "home-farm" })));
    await act(async () => Promise.resolve());
    clock.flush();
    expect([built, freed.length, cache.users("home-farm")]).toEqual([["home-farm"], 0, 1]);
    view.unmount();
    clock.flush();
    expect([built.length, freed.length, cache.has("home-farm")]).toEqual([1, 1, false]);
  });

  it("reports the built world, and frees the old island once when the island changes", async () => {
    const { cache, freed, clock } = setup();
    const states: string[] = [];
    function Reporter({ island }: { readonly island: string }): null {
      const lease = useWorldLease(cache, island);
      states.push(lease.status === "ready" ? `ready:${lease.world.key}` : lease.status);
      return null;
    }
    const view = render(createElement(StrictMode, null, createElement(Reporter, { island: "home-farm" })));
    await act(async () => Promise.resolve());
    expect(states.at(-1)).toBe("ready:home-farm");
    view.rerender(createElement(StrictMode, null, createElement(Reporter, { island: "market-town" })));
    await act(async () => Promise.resolve());
    clock.flush();
    expect(states.at(-1)).toBe("ready:market-town");
    expect(freed.map((world) => world.key)).toEqual(["home-farm"]);
  });
});
