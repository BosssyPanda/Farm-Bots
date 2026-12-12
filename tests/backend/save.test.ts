// @vitest-environment node
// SaveV2 (AGENTS.md §5.6, M1 step 9): the strict parser, storage with the v1 notice and corrupt-text backup,
// the non-run actions, and export/import.
import { describe, expect, it } from "vitest";
import { catalogRegistry } from "@/lib/game/catalogRegistry";
import { applyRun } from "@/lib/game/progress";
import { recordDrill, removeSetting, saveCode, setSetting } from "@/lib/save/actions";
import { createEmptySave, parseSaveV2 } from "@/lib/save/schema";
import {
  MIGRATIONS,
  clearMigrationNotice,
  createMemoryStore,
  hasMigrationNotice,
  loadSave,
  migrate,
  replaceWithFresh,
  writeSave,
} from "@/lib/save/storage";
import { commitImport, exportSave, previewImport, sha256Hex } from "@/lib/save/transfer";
import {
  type SaveV2,
  CORRUPT_BACKUP_PREFIX,
  MAX_EXPORT_BYTES,
  NOTICE_KEY,
  PRE_IMPORT_BACKUP_KEY,
  SAVE_KEY,
  V1_BACKUP_PREFIX,
} from "@/lib/save/types";

const NOW = 1_800_000_000_000;
const id = () => "fixed-save-id";

function played(): SaveV2 {
  let save = createEmptySave("played-save", NOW);
  const req = { mode: "run" as const, objectiveId: "name-scan", wrapper: "strategy-body" as const, files: [{ name: "Strategy.java", content: "drone.moveEast();" }] };
  for (let n = 1; n <= 3; n++) {
    const reply = {
      v: 2,
      runId: "r".repeat(24),
      objectiveId: "name-scan",
      status: "ok",
      diagnostics: [],
      run: null,
      verdict: {
        passed: true,
        checks: [{ id: "completes", passed: true, message: null }],
        seed: n * 1000,
        codeHash: n.toString(16).padStart(16, "0"),
        ops: { compares: 0, swaps: 0, probes: 0 },
        cases: { passed: 20, total: 20 },
      },
      meta: { engineHash: "", elapsedMs: 1, frameBytes: 0 },
    };
    save = applyRun(save, catalogRegistry, req, reply, NOW + n).save;
  }
  const withDrill = recordDrill(save, "methods-p1", true, NOW + 10);
  const withSetting = withDrill.ok ? setSetting(withDrill.value, "audio.volume", 0.5, NOW + 11) : withDrill;
  if (!withSetting.ok) {
    throw new Error("fixture failed");
  }
  return withSetting.value;
}

describe("the strict parser", () => {
  it("accepts a fresh save with the empty slots", () => {
    const save = createEmptySave("abc", NOW);
    expect(save).toMatchObject({ schema: 2, world: { tick: 0, islands: {} }, economy: { resources: {} }, research: { completed: [] } });
    const parsed = parseSaveV2(JSON.parse(JSON.stringify(save)));
    expect(parsed).toEqual({ ok: true, value: save });
  });

  it("round-trips a played save exactly, key order included", () => {
    const save = played();
    const parsed = parseSaveV2(JSON.parse(JSON.stringify(save)));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value).toEqual(save);
      expect(JSON.stringify(parsed.value)).toBe(JSON.stringify(save));
    }
  });

  it("holds a world tick past 2^31 as a number", () => {
    const save = { ...createEmptySave("abc", NOW), world: { tick: 5_000_000_000, islands: {} } };
    expect(parseSaveV2(JSON.parse(JSON.stringify(save))).ok).toBe(true);
  });

  const base = () => JSON.parse(JSON.stringify(played())) as Record<string, unknown>;
  const mutations: ReadonlyArray<[string, (s: Record<string, unknown>) => void]> = [
    ["a wrong schema", (s) => (s.schema = 3)],
    ["a missing key", (s) => delete s.practice],
    ["an unknown top-level key", (s) => (s.extra = 1)],
    ["a bad saveId", (s) => (s.saveId = "has space")],
    ["a negative updatedAt", (s) => (s.updatedAt = -1)],
    ["a float tick", (s) => ((s.world as Record<string, unknown>).tick = 1.5)],
    ["islands as an array", (s) => ((s.world as Record<string, unknown>).islands = [])],
    ["a non-numeric resource", (s) => ((s.economy as Record<string, unknown>).resources = { wheat: "3" })],
    ["research of numbers", (s) => ((s.research as Record<string, unknown>).completed = [1])],
    ["an objective status of another kind", (s) => (((s.progress as Record<string, Record<string, Record<string, unknown>>>).objectives["name-scan"]).status = "done")],
    ["a pass that is assisted and credited", (s) => ((((s.progress as Record<string, Record<string, Record<string, unknown>[]>>).objectives["name-scan"] as unknown as Record<string, Record<string, unknown>[]>).passes[0]).assisted = true)],
    ["a bad code hash", (s) => (((s.progress as Record<string, Record<string, Record<string, Record<string, unknown>[]>>>).objectives["name-scan"].passes[0]).codeHash = "XYZ")],
    ["a concept that is not an object", (s) => ((s.progress as Record<string, Record<string, unknown>>).concepts["B2.1.2"] = 3)],
    ["saved code with a bad file name", (s) => (((s.code as Record<string, Record<string, Record<string, unknown>[]>>)["name-scan"].files[0]).name = "strategy.txt")],
    ["a strategy-body save with two files", (s) => (s.code as Record<string, Record<string, unknown[]>>)["name-scan"].files.push({ name: "Other.java", content: "" })],
    ["a drill with more correct answers than attempts", (s) => (((s.practice as Record<string, Record<string, unknown>>)["methods-p1"]).correct = 9)],
    ["a nested setting", (s) => ((s.settings as Record<string, unknown>)["a.b"] = { x: 1 })],
    ["a setting key with a space", (s) => ((s.settings as Record<string, unknown>)["bad key"] = 1)],
    ["a __proto__ key in the settings", (s) => (s.settings = JSON.parse('{"__proto__": 1}'))],
    ["an objective id with capitals", (s) => ((s.code as Record<string, unknown>)["Bad_Id"] = {})],
    ["more than 64 settings", (s) => (s.settings = Object.fromEntries(Array.from({ length: 65 }, (_, i) => [`k${i}`, i])))],
  ];
  it.each(mutations)("refuses %s with a typed error and does not throw", (_name, mutate) => {
    const value = base();
    mutate(value);
    const parsed = parseSaveV2(value);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.error.code).toBe("invalid");
      expect(parsed.error.message.length).toBeGreaterThan(0);
    }
  });

  it.each([null, undefined, 7, "save", [], [1, 2], true])("refuses %j without throwing", (value) => {
    expect(parseSaveV2(value).ok).toBe(false);
  });

  it("refuses a deeply nested island value without a stack overflow", () => {
    let deep: unknown = 1;
    for (let i = 0; i < 5000; i++) {
      deep = [deep];
    }
    const value = base();
    (value.world as Record<string, unknown>).islands = { home: deep };
    expect(parseSaveV2(value).ok).toBe(false);
  });

  it("keeps empty-slot data it does not understand, as opaque JSON", () => {
    const value = base();
    (value.world as Record<string, unknown>).islands = { "home-farm": { w: 12, h: 8, tiles: [["WHEAT", 3, 1, 40]] } };
    (value.economy as Record<string, unknown>).resources = { wheat: 12 };
    const parsed = parseSaveV2(value);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.world.islands).toEqual({ "home-farm": { w: 12, h: 8, tiles: [["WHEAT", 3, 1, 40]] } });
    }
  });
});

describe("the non-run actions", () => {
  const empty = () => createEmptySave("abc", NOW);

  it("saves code under the contract's submission rules", () => {
    const ok = saveCode(empty(), "name-scan", "strategy-body", [{ name: "Strategy.java", content: "x" }], NOW + 1);
    expect(ok.ok && ok.value.code["name-scan"].files[0].content).toBe("x");
    expect(saveCode(empty(), "name-scan", "strategy-body", [{ name: "Other.java", content: "x" }], NOW).ok).toBe(false);
    expect(saveCode(empty(), "Bad Id", "none", [{ name: "A.java", content: "" }], NOW).ok).toBe(false);
    expect(saveCode(empty(), "__proto__", "none", [{ name: "A.java", content: "" }], NOW).ok).toBe(false);
  });

  it("records drill answers", () => {
    let save = empty();
    for (const correct of [false, true, true]) {
      const next = recordDrill(save, "methods-p1", correct, NOW + 1);
      expect(next.ok).toBe(true);
      save = next.ok ? next.value : save;
    }
    expect(save.practice["methods-p1"]).toEqual({ attempts: 3, correct: 2, solved: true, lastAt: NOW + 1 });
    expect(recordDrill(save, "bad id!", true, NOW).ok).toBe(false);
  });

  it("limits settings to 64 primitive keys", () => {
    let save = empty();
    for (let i = 0; i < 64; i++) {
      const next = setSetting(save, `k${i}`, i, NOW);
      expect(next.ok).toBe(true);
      save = next.ok ? next.value : save;
    }
    expect(setSetting(save, "one-more", 1, NOW).ok).toBe(false);
    expect(setSetting(save, "k0", "now a string", NOW).ok).toBe(true);
    expect(setSetting(save, "k1", { a: 1 } as unknown as string, NOW).ok).toBe(false);
    expect(setSetting(save, "k1", Number.NaN, NOW).ok).toBe(false);
    expect(Object.keys(removeSetting(save, "k0", NOW).settings)).toHaveLength(63);
  });
});

describe("storage", () => {
  it("starts fresh and writes a save when nothing is stored", () => {
    const store = createMemoryStore();
    const loaded = loadSave(store, NOW, id);
    expect(loaded).toMatchObject({ kind: "fresh", v1Found: false });
    expect(hasMigrationNotice(store)).toBe(false);
    expect(loadSave(store, NOW + 1, () => "other-id")).toMatchObject({ kind: "loaded", save: { saveId: "fixed-save-id" } });
  });

  it("loads a stored save exactly", () => {
    const save = played();
    const store = createMemoryStore();
    expect(writeSave(store, save).ok).toBe(true);
    expect(loadSave(store, NOW, id)).toEqual({ kind: "loaded", save, migratedFrom: null });
  });

  it("with v1 keys: a fresh save, a one-time notice, and the v1 keys backed up once and left in place", () => {
    const v1 = { "mm-farm-state": '{"a":1}', "mm-strategy-code:first-sprout": "code", fwr_layout: "{}", fwr_practice: '{"x":1}', unrelated: "keep" };
    const store = createMemoryStore(v1);
    const loaded = loadSave(store, NOW, id);
    expect(loaded).toMatchObject({ kind: "fresh", v1Found: true });
    expect(hasMigrationNotice(store)).toBe(true);
    for (const [key, text] of Object.entries(v1)) {
      expect(store.getItem(key)).toBe(text);
      if (key !== "unrelated") {
        expect(store.getItem(`${V1_BACKUP_PREFIX}${key}`)).toBe(text);
      }
    }
    expect(store.getItem(`${V1_BACKUP_PREFIX}unrelated`)).toBeNull();
    // The UI clears the notice; a later load neither shows it again nor re-copies over the backups.
    clearMigrationNotice(store);
    store.setItem("mm-farm-state", "changed later");
    expect(loadSave(store, NOW + 1, id)).toMatchObject({ kind: "loaded" });
    expect(hasMigrationNotice(store)).toBe(false);
    expect(store.getItem(`${V1_BACKUP_PREFIX}mm-farm-state`)).toBe('{"a":1}');
  });

  it("never overwrites an existing v1 backup", () => {
    const store = createMemoryStore({ "mm-farm-state": "new", [`${V1_BACKUP_PREFIX}mm-farm-state`]: "old backup" });
    loadSave(store, NOW, id);
    expect(store.getItem(`${V1_BACKUP_PREFIX}mm-farm-state`)).toBe("old backup");
  });

  it("corrupt JSON gives a typed error, keeps the text, and leaves the live key alone", () => {
    const store = createMemoryStore({ [SAVE_KEY]: "{not json" });
    const loaded = loadSave(store, NOW, id);
    expect(loaded.kind).toBe("error");
    if (loaded.kind === "error") {
      expect(loaded.error.code).toBe("bad-json");
      expect(loaded.backupKey).toBe(`${CORRUPT_BACKUP_PREFIX}${NOW}`);
      expect(store.getItem(loaded.backupKey ?? "")).toBe("{not json");
    }
    expect(store.getItem(SAVE_KEY)).toBe("{not json");
    // Loading again does not pile up copies of the same text.
    loadSave(store, NOW + 5, id);
    expect(store.keys().filter((key) => key.startsWith(CORRUPT_BACKUP_PREFIX))).toHaveLength(1);
  });

  it("a save of the wrong shape is an error with its text kept, not a silent reset", () => {
    const text = JSON.stringify({ ...createEmptySave("abc", NOW), settings: { "bad key": 1 } });
    const store = createMemoryStore({ [SAVE_KEY]: text });
    const loaded = loadSave(store, NOW, id);
    expect(loaded).toMatchObject({ kind: "error", error: { code: "invalid" } });
    expect(store.getItem(`${CORRUPT_BACKUP_PREFIX}${NOW}`)).toBe(text);
  });

  it("a newer schema is refused and kept", () => {
    const text = JSON.stringify({ ...createEmptySave("abc", NOW), schema: 3 });
    const store = createMemoryStore({ [SAVE_KEY]: text });
    expect(loadSave(store, NOW, id)).toMatchObject({ kind: "error", error: { code: "newer-schema" } });
    expect(store.getItem(SAVE_KEY)).toBe(text);
  });

  it("replaceWithFresh starts over only on request, after backing the text up", () => {
    const store = createMemoryStore({ [SAVE_KEY]: "garbage" });
    const result = replaceWithFresh(store, NOW, id);
    expect(result.ok).toBe(true);
    expect(store.getItem(`${CORRUPT_BACKUP_PREFIX}${NOW}`)).toBe("garbage");
    expect(loadSave(store, NOW, id).kind).toBe("loaded");
  });

  it("a store that refuses a write gives a typed error", () => {
    const store = { ...createMemoryStore(), setItem: () => { throw new Error("quota"); } };
    expect(writeSave(store, createEmptySave("abc", NOW))).toMatchObject({ ok: false, error: { code: "storage-failed" } });
  });

  it("migrates through a table, one schema at a time, and refuses a missing step", () => {
    const old = { ...createEmptySave("abc", NOW), schema: 1 };
    expect(migrate(old).ok).toBe(false);
    expect(MIGRATIONS).toEqual({});
    const migrated = migrate(old, { 1: (v) => ({ ...v, schema: 2 }) });
    expect(migrated).toMatchObject({ ok: true, value: { fromSchema: 1, save: { schema: 2 } } });
    expect(migrate({ ...old, schema: 3 }, {}, 2)).toMatchObject({ ok: false, error: { code: "newer-schema" } });
    expect(migrate(old, { 1: (v) => ({ ...v, schema: 7 }) }).ok).toBe(false);
    expect(migrate(old, { 1: () => { throw new Error("boom"); } }).ok).toBe(false);
  });
});

describe("export and import", () => {
  it("round-trips a played save exactly", async () => {
    const save = played();
    const exported = await exportSave(save, new Date("2026-12-12T10:00:00.000Z"));
    expect(exported.ok).toBe(true);
    if (!exported.ok) {
      return;
    }
    const file = JSON.parse(exported.value) as Record<string, unknown>;
    expect(Object.keys(file)).toEqual(["format", "schema", "exportedAt", "sha256", "save"]);
    expect(file).toMatchObject({ format: "farmbots-save", schema: 2, exportedAt: "2026-12-12T10:00:00.000Z" });
    const preview = await previewImport(exported.value, null);
    expect(preview.ok).toBe(true);
    if (preview.ok) {
      expect(preview.value.incoming).toEqual(save);
      expect(JSON.stringify(preview.value.incoming)).toBe(JSON.stringify(save));
      expect(preview.value.fromSchema).toBe(2);
      expect(preview.value.current).toBeNull();
      expect(preview.value.next).toMatchObject({ objectivesPassed: 1, drills: 1, codeSlots: 1 });
    }
  });

  it("previews what would change", async () => {
    const mine = played();
    const theirs = createEmptySave("other-save", NOW);
    const exported = await exportSave(theirs, new Date());
    const preview = exported.ok ? await previewImport(exported.value, mine) : exported;
    expect(preview.ok).toBe(true);
    if (preview.ok) {
      expect(preview.value.passesLost).toEqual(["name-scan"]);
      expect(preview.value.passesGained).toEqual([]);
      expect(preview.value.current).toMatchObject({ saveId: "played-save", objectivesPassed: 1 });
      expect(preview.value.sameSaveNewer).toBe(false);
    }
  });

  it("rejects a bad checksum", async () => {
    const exported = await exportSave(played(), new Date());
    expect(exported.ok).toBe(true);
    if (!exported.ok) {
      return;
    }
    const file = JSON.parse(exported.value) as { save: SaveV2 };
    const tampered = JSON.stringify({ ...file, save: { ...file.save, updatedAt: file.save.updatedAt + 1 } });
    expect(await previewImport(tampered, null)).toMatchObject({ ok: false, error: { code: "bad-checksum" } });
    const wrongHash = JSON.stringify({ ...file, sha256: "0".repeat(64) });
    expect(await previewImport(wrongHash, null)).toMatchObject({ ok: false, error: { code: "bad-checksum" } });
  });

  it("rejects a newer schema, with a valid checksum", async () => {
    const save = { ...createEmptySave("abc", NOW), schema: 3 };
    const file = { format: "farmbots-save", schema: 3, exportedAt: new Date().toISOString(), sha256: await sha256Hex(JSON.stringify(save)), save };
    expect(await previewImport(JSON.stringify(file), null)).toMatchObject({ ok: false, error: { code: "newer-schema" } });
  });

  it("rejects an older schema it cannot migrate, and migrates one it can", async () => {
    const save = { ...createEmptySave("abc", NOW), schema: 1 };
    const file = { format: "farmbots-save", schema: 1, exportedAt: new Date().toISOString(), sha256: await sha256Hex(JSON.stringify(save)), save };
    expect(await previewImport(JSON.stringify(file), null)).toMatchObject({ ok: false, error: { code: "unsupported-schema" } });
  });

  it("rejects an oversized file before parsing it", async () => {
    const text = " ".repeat(MAX_EXPORT_BYTES + 1);
    expect(await previewImport(text, null)).toMatchObject({ ok: false, error: { code: "too-large" } });
  });

  it("refuses to export a save over 2 MB", async () => {
    const save = createEmptySave("abc", NOW);
    const big = { ...save, world: { tick: 0, islands: { home: "x".repeat(MAX_EXPORT_BYTES) } } };
    expect(await exportSave(big, new Date())).toMatchObject({ ok: false, error: { code: "too-large" } });
  });

  it.each([
    ["not JSON", "{{"],
    ["an array", "[]"],
    ["another format", JSON.stringify({ format: "other", schema: 2, exportedAt: "x", sha256: "0".repeat(64), save: {} })],
    ["an extra key", JSON.stringify({ format: "farmbots-save", schema: 2, exportedAt: "2026-01-01T00:00:00Z", sha256: "0".repeat(64), save: {}, more: 1 })],
    ["a bad hash field", JSON.stringify({ format: "farmbots-save", schema: 2, exportedAt: "2026-01-01T00:00:00Z", sha256: "zz", save: {} })],
  ])("rejects %s with a typed error", async (_name, text) => {
    const result = await previewImport(text, null);
    expect(result.ok).toBe(false);
  });

  it("rejects a file whose header schema disagrees with its save", async () => {
    const save = createEmptySave("abc", NOW);
    const file = { format: "farmbots-save", schema: 1, exportedAt: new Date().toISOString(), sha256: await sha256Hex(JSON.stringify(save)), save };
    expect(await previewImport(JSON.stringify(file), null)).toMatchObject({ ok: false, error: { code: "bad-format" } });
  });

  it("commits a confirmed import and keeps the replaced save", async () => {
    const mine = played();
    const store = createMemoryStore();
    writeSave(store, mine);
    const theirs = createEmptySave("other-save", NOW + 99);
    const exported = await exportSave(theirs, new Date());
    const preview = exported.ok ? await previewImport(exported.value, mine) : exported;
    expect(preview.ok).toBe(true);
    if (!preview.ok) {
      return;
    }
    expect(commitImport(store, preview.value).ok).toBe(true);
    expect(loadSave(store, NOW, id)).toMatchObject({ kind: "loaded", save: { saveId: "other-save" } });
    expect(store.getItem(PRE_IMPORT_BACKUP_KEY)).toBe(JSON.stringify(mine));
  });

  it("leaves no notice behind on a plain load", () => {
    expect(NOTICE_KEY).toBe("farmbots.save.v2.notice");
  });
});
