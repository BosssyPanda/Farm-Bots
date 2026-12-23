// @vitest-environment node
// Progress as a file (Settings screen): what the Save and Load buttons rely on. A file that is not a save changes
// nothing; a file from an older version loads as the current version; a saved file loads back what was saved.
import { describe, expect, it } from "vitest";
import { buildSaveFile, confirmLoad, prepareLoad, saveFileName } from "@/lib/client/saveFile";
import { createSaveStore } from "@/lib/client/saveStore";
import { catalogRegistry as registry } from "@/lib/game/catalogRegistry";
import { createMemoryStore } from "@/lib/save/storage";
import { sha256Hex } from "@/lib/save/transfer";
import { BASICS_KEY } from "@/lib/ui/basics/progress";
import { INTRO_SEEN_KEY } from "@/lib/ui/islandIntro";

const NOW = 1_800_000_000_000;
const makeStore = (id: string) => createSaveStore({ registry, kv: createMemoryStore(), now: () => NOW, newId: () => id });

const v2Save = {
  schema: 2,
  saveId: "old-save",
  updatedAt: NOW - 1000,
  world: { tick: 0, islands: {} },
  economy: { resources: {} },
  research: { completed: [] },
  progress: {
    objectives: {
      "first-sprout": {
        status: "passed",
        passes: [{ at: NOW - 5, codeHash: "0123456789abcdef", seed: 11, assisted: false, credited: true }],
        failedRuns: 1,
        lastRunHash: "fedcba9876543210",
        solutionUnlocked: false,
        assistNext: false,
      },
    },
    concepts: { "B2.3.1": { credits: 1, failStreak: 0, recapDue: false, mastered: false } },
    current: "first-sprout",
  },
  code: { "first-sprout": { wrapper: "strategy-body", files: [{ name: "Strategy.java", content: "drone.plant(Crop.WHEAT);" }] } },
  practice: {},
  settings: {},
};

describe("progress as a file", () => {
  it("names the file with the day", () => {
    expect(saveFileName(new Date("2026-12-23T10:00:00Z"))).toBe("aetherscript-progress-2026-12-23.json");
  });

  it("refuses text that is not a save and leaves the progress as it was", async () => {
    const store = makeStore("mine");
    const before = store.getSnapshot();
    for (const text of ["", "not json", "{}", JSON.stringify({ format: "other" })]) {
      expect(await prepareLoad(text, store)).toEqual({ kind: "refused" });
    }
    expect(store.getSnapshot()).toBe(before);
  });

  it("refuses a file whose checksum no longer matches", async () => {
    const source = makeStore("other");
    const built = await buildSaveFile(source, new Date(NOW));
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const tampered = built.value.text.replace('"saveId":"other"', '"saveId":"hacked"');
    expect(await prepareLoad(tampered, makeStore("mine"))).toEqual({ kind: "refused" });
  });

  it("loads what was saved, on another computer", async () => {
    const source = makeStore("first-computer");
    source.update((save) => ({ ...save, updatedAt: NOW + 5 }));
    const built = await buildSaveFile(source, new Date(NOW));
    if (!built.ok) throw new Error("build failed");
    const target = makeStore("second-computer");
    const asked = await prepareLoad(built.value.text, target);
    expect(asked.kind).toBe("ask");
    if (asked.kind !== "ask") return;
    expect(confirmLoad(target, asked.preview)).toEqual({ ok: true });
    expect(target.getSnapshot().save).toMatchObject({ saveId: "first-computer", updatedAt: NOW + 5 });
  });

  it("loads a file from an older version as the current version, progress kept", async () => {
    const file = { format: "farmbots-save", schema: 2, exportedAt: "2026-12-12T10:00:00.000Z", sha256: await sha256Hex(JSON.stringify(v2Save)), save: v2Save };
    const target = makeStore("mine");
    const asked = await prepareLoad(JSON.stringify(file), target);
    expect(asked.kind).toBe("ask");
    if (asked.kind !== "ask") return;
    expect(asked.preview.fromSchema).toBe(2);
    expect(confirmLoad(target, asked.preview)).toEqual({ ok: true });
    const loaded = target.getSnapshot().save;
    expect(loaded).toMatchObject({ schema: 3, saveId: "old-save" });
    expect(loaded?.progress.objectives["first-sprout"]?.status).toBe("passed");
  });
});

describe("the tutorial and the greeting marks travel in the file", () => {
  const basics = { v: 1, status: "done", step: 14, done: [1, 2, 3], carry: null };
  const intro = { v: 1, seen: ["home-farm", "market-town"] };

  it("carries them from one computer to another", async () => {
    const from = createMemoryStore({ [BASICS_KEY]: JSON.stringify(basics), [INTRO_SEEN_KEY]: JSON.stringify(intro) });
    const built = await buildSaveFile(makeStore("first"), new Date(NOW), from);
    if (!built.ok) throw new Error("build failed");
    const to = createMemoryStore();
    const target = makeStore("second");
    const asked = await prepareLoad(built.value.text, target);
    if (asked.kind !== "ask") throw new Error("expected a question");
    expect(confirmLoad(target, asked.preview, asked.extras, to)).toEqual({ ok: true });
    expect(JSON.parse(String(to.getItem(BASICS_KEY)))).toEqual(basics);
    expect(JSON.parse(String(to.getItem(INTRO_SEEN_KEY)))).toEqual(intro);
  });

  it("loads a file without them (an older file) and leaves this computer's tutorial state alone", async () => {
    const built = await buildSaveFile(makeStore("first"), new Date(NOW), createMemoryStore());
    if (!built.ok) throw new Error("build failed");
    expect(JSON.parse(built.value.text)).not.toHaveProperty("extras.basics");
    const to = createMemoryStore({ [BASICS_KEY]: JSON.stringify(basics) });
    const target = makeStore("second");
    const asked = await prepareLoad(built.value.text, target);
    if (asked.kind !== "ask") throw new Error("expected a question");
    expect(confirmLoad(target, asked.preview, asked.extras, to)).toEqual({ ok: true });
    expect(JSON.parse(String(to.getItem(BASICS_KEY)))).toEqual(basics);
    expect(to.getItem(INTRO_SEEN_KEY)).toBeNull();
  });

  it("ignores extras that are not a tutorial state or a list of islands, and still loads the progress", async () => {
    const built = await buildSaveFile(makeStore("first"), new Date(NOW), createMemoryStore());
    if (!built.ok) throw new Error("build failed");
    const file = { ...JSON.parse(built.value.text), extras: { basics: { v: 9 }, introSeen: [1, "home-farm", {}] } };
    const to = createMemoryStore();
    const target = makeStore("second");
    const asked = await prepareLoad(JSON.stringify(file), target);
    if (asked.kind !== "ask") throw new Error("expected a question");
    confirmLoad(target, asked.preview, asked.extras, to);
    expect(to.getItem(BASICS_KEY)).toBeNull();
    expect(JSON.parse(String(to.getItem(INTRO_SEEN_KEY)))).toEqual({ v: 1, seen: ["home-farm"] });
  });
});

