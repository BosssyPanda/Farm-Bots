// @vitest-environment node
// The client save store (M1 step 10): one SaveV2 per browser, a stable snapshot, writes only on a real change,
// a corrupt save that refuses updates until the player starts over, and two tabs sharing one stored save.
import { describe, expect, it, vi } from "vitest";
import { createSaveStore } from "@/lib/client/saveStore";
import { setSetting } from "@/lib/save/actions";
import { createEmptySave } from "@/lib/save/schema";
import { createMemoryStore, writeSave, type KeyValueStore } from "@/lib/save/storage";
import type { SaveV2 } from "@/lib/save/types";
import { CORRUPT_BACKUP_PREFIX, NOTICE_KEY, SAVE_KEY, V1_BACKUP_PREFIX } from "@/lib/save/types";

const NOW = 1_800_000_000_000;
const newId = () => "store-test-id";

function counting(kv: KeyValueStore): { kv: KeyValueStore; writes: () => number } {
  let writes = 0;
  return {
    kv: { ...kv, setItem: (key, value) => { if (key === SAVE_KEY) { writes += 1; } kv.setItem(key, value); } },
    writes: () => writes,
  };
}

describe("createSaveStore", () => {
  it("loads a fresh save and keeps one snapshot object until something changes", () => {
    const store = createSaveStore({ kv: createMemoryStore(), now: () => NOW, newId });
    const first = store.getSnapshot();
    expect(first.save?.saveId).toBe("store-test-id");
    expect(first.corrupt).toBeNull();
    expect(store.getSnapshot()).toBe(first);
    const result = store.update((save) => ({ ...save, updatedAt: NOW + 1 }));
    expect(result).toMatchObject({ ok: true, changed: true, persisted: true });
    expect(store.getSnapshot()).not.toBe(first);
    expect(store.getSnapshot()).toBe(store.getSnapshot());
  });

  it("notifies and writes only for a new object; a no-op update does neither", () => {
    const memory = createMemoryStore();
    const spy = counting(memory);
    const store = createSaveStore({ kv: spy.kv, now: () => NOW, newId });
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    const writesAfterLoad = spy.writes();
    const noop = store.update((save) => save);
    expect(noop).toMatchObject({ ok: true, changed: false });
    expect(listener).not.toHaveBeenCalled();
    expect(spy.writes()).toBe(writesAfterLoad);
    store.update((save) => {
      const next = setSetting(save, "music", true, NOW + 1);
      return next.ok ? next.value : save;
    });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(spy.writes()).toBe(writesAfterLoad + 1);
    expect(JSON.parse(memory.getItem(SAVE_KEY) ?? "{}").settings).toEqual({ music: true });
    unsubscribe();
    store.update((save) => ({ ...save, updatedAt: NOW + 2 }));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("keeps a change in memory and reports persisted: false when storage refuses the write", () => {
    const memory = createMemoryStore();
    let refuse = false;
    const kv: KeyValueStore = { ...memory, setItem: (key, value) => { if (refuse) { throw new Error("quota"); } memory.setItem(key, value); } };
    const store = createSaveStore({ kv, now: () => NOW, newId });
    refuse = true;
    const result = store.update((save) => ({ ...save, updatedAt: NOW + 5 }));
    expect(result).toMatchObject({ ok: true, changed: true, persisted: false });
    expect(store.getSnapshot().save?.updatedAt).toBe(NOW + 5);
  });

  it("refuses updates while the stored save will not load, until replaceWithFresh", () => {
    const memory = createMemoryStore({ [SAVE_KEY]: "{not json" });
    const store = createSaveStore({ kv: memory, now: () => NOW, newId });
    const snapshot = store.getSnapshot();
    expect(snapshot.save).toBeNull();
    expect(snapshot.corrupt?.error.code).toBe("bad-json");
    expect(snapshot.corrupt?.backupKey?.startsWith(CORRUPT_BACKUP_PREFIX)).toBe(true);
    const listener = vi.fn();
    store.subscribe(listener);
    expect(store.update((save) => ({ ...save, updatedAt: 1 }))).toEqual({ ok: false, reason: "no-save" });
    expect(memory.getItem(SAVE_KEY)).toBe("{not json");
    expect(listener).not.toHaveBeenCalled();
    expect(store.replaceWithFresh()).toEqual({ ok: true });
    expect(store.getSnapshot().save?.saveId).toBe("store-test-id");
    expect(store.getSnapshot().corrupt).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.update((save) => ({ ...save, updatedAt: NOW + 9 }))).toMatchObject({ ok: true, changed: true });
  });

  it("will not replace a save that loaded", () => {
    const store = createSaveStore({ kv: createMemoryStore(), now: () => NOW, newId });
    const before = store.getSnapshot();
    expect(store.replaceWithFresh()).toMatchObject({ ok: false, error: { code: "rejected" } });
    expect(store.getSnapshot()).toBe(before);
  });

  it("exposes the old-save notice until it is dismissed", () => {
    const memory = createMemoryStore({ "mm-farm-state": "{}" });
    const store = createSaveStore({ kv: memory, now: () => NOW, newId });
    expect(store.getSnapshot().oldSaveNotice).toBe(true);
    expect(memory.getItem(NOTICE_KEY)).toBe("v1-reset");
    expect(memory.getItem(`${V1_BACKUP_PREFIX}mm-farm-state`)).toBe("{}");
    const listener = vi.fn();
    store.subscribe(listener);
    store.dismissOldSaveNotice();
    expect(store.getSnapshot().oldSaveNotice).toBe(false);
    expect(memory.getItem(NOTICE_KEY)).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
    store.dismissOldSaveNotice();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("two tabs: an update applies on top of what the other tab wrote", () => {
    const shared = createMemoryStore();
    const tabA = createSaveStore({ kv: shared, now: () => NOW, newId });
    const tabB = createSaveStore({ kv: shared, now: () => NOW, newId });
    tabA.update((save) => {
      const next = setSetting(save, "music", true, NOW + 1);
      return next.ok ? next.value : save;
    });
    // Tab B has not heard of it, but its next update starts from the stored save.
    tabB.update((save) => {
      const next = setSetting(save, "sfx", false, NOW + 2);
      return next.ok ? next.value : save;
    });
    const stored = JSON.parse(shared.getItem(SAVE_KEY) ?? "{}");
    expect(stored.settings).toEqual({ music: true, sfx: false });
    expect(tabB.getSnapshot().save?.settings).toEqual({ music: true, sfx: false });
    // Tab A adopts it on refresh (the screens call it from a `storage` event).
    const listener = vi.fn();
    tabA.subscribe(listener);
    expect(tabA.refresh()).toBe(true);
    expect(tabA.getSnapshot().save?.settings).toEqual({ music: true, sfx: false });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(tabA.refresh()).toBe(false);
  });

  it("ignores another tab's write that does not parse", () => {
    const shared = createMemoryStore();
    const store = createSaveStore({ kv: shared, now: () => NOW, newId });
    shared.setItem(SAVE_KEY, "garbage");
    expect(store.refresh()).toBe(false);
    expect(store.getSnapshot().conflict).toBe(true);
    const save = createEmptySave("other", NOW);
    writeSave(shared, save);
    expect(store.refresh()).toBe(true);
    expect(store.getSnapshot().save?.saveId).toBe("other");
    expect(store.getSnapshot().conflict).toBe(false);
  });

  it("storage conflict: another tab's newer-schema save is never overwritten", () => {
    const shared = createMemoryStore();
    const store = createSaveStore({ kv: shared, now: () => NOW, newId });
    const newer = JSON.stringify({ ...createEmptySave("future", NOW), schema: 3, extra: "from a newer deploy" });
    shared.setItem(SAVE_KEY, newer);
    const listener = vi.fn();
    store.subscribe(listener);
    const action = vi.fn((save: SaveV2) => ({ ...save, updatedAt: NOW + 1 }));
    expect(store.update(action)).toEqual({ ok: false, reason: "storage-conflict" });
    expect(action).not.toHaveBeenCalled();
    expect(shared.getItem(SAVE_KEY)).toBe(newer);
    expect(store.getSnapshot().conflict).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1); // the flag, once
    expect(store.update(action)).toEqual({ ok: false, reason: "storage-conflict" });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(shared.getItem(SAVE_KEY)).toBe(newer);
  });

  it("writeFailed is true after a refused write and false again after a successful one", () => {
    const memory = createMemoryStore();
    let refuse = false;
    const kv: KeyValueStore = { ...memory, setItem: (key, value) => { if (refuse) { throw new Error("quota"); } memory.setItem(key, value); } };
    const store = createSaveStore({ kv, now: () => NOW, newId });
    expect(store.getSnapshot().writeFailed).toBe(false);
    refuse = true;
    store.update((save) => ({ ...save, updatedAt: NOW + 1 }));
    expect(store.getSnapshot().writeFailed).toBe(true);
    refuse = false;
    store.update((save) => ({ ...save, updatedAt: NOW + 2 }));
    expect(store.getSnapshot().writeFailed).toBe(false);
  });

  it("reports a throwing action as action-failed and a throwing listener to onError, never swallowing", () => {
    const onError = vi.fn();
    const store = createSaveStore({ kv: createMemoryStore(), now: () => NOW, newId, onError });
    const before = store.getSnapshot();
    const boom = new Error("action bug");
    expect(store.update(() => { throw boom; })).toEqual({ ok: false, reason: "action-failed" });
    expect(onError).toHaveBeenCalledWith(boom);
    expect(store.getSnapshot()).toBe(before);
    const bad = new Error("listener bug");
    const later = vi.fn();
    store.subscribe(() => { throw bad; });
    store.subscribe(later);
    store.update((save) => ({ ...save, updatedAt: NOW + 1 }));
    expect(onError).toHaveBeenCalledWith(bad);
    expect(later).toHaveBeenCalledTimes(1);
  });

  it("the default reporter rethrows in a microtask", () => {
    const queued: Array<() => void> = [];
    const spy = vi.spyOn(globalThis, "queueMicrotask").mockImplementation((callback) => void queued.push(callback));
    try {
      const store = createSaveStore({ kv: createMemoryStore(), now: () => NOW, newId });
      const boom = new Error("action bug");
      store.update(() => { throw boom; });
      expect(queued).toHaveLength(1);
      expect(queued[0]).toThrow(boom);
    } finally {
      spy.mockRestore();
    }
  });
});
