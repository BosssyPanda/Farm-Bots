// @vitest-environment node
// "Bossy flies in" (order fly-in): when it comes, the order of several things, once only, and the keys that close it.
import { describe, expect, it } from "vitest";
import { MACHINES, signOf, wordsOf, CROP_NAMES } from "@/lib/game/flyInWords";
import { isCloseKey, pendingFlyIns, titleIndexOf } from "@/lib/game/flyInPending";
import { markNoticeShown } from "@/lib/game/notices";
import { createEmptySave } from "@/lib/save/schema";
import type { Save } from "@/lib/save/types";

const NOW = Date.UTC(2026, 11, 23, 8, 0, 0);
const base = (): Save => createEmptySave("fly-in", NOW);
const withUnlocks = (save: Save, ids: string[], fieldLevel = save.unlocks.fieldLevel): Save => ({ ...save, unlocks: { ...save.unlocks, ids: [...save.unlocks.ids, ...ids], fieldLevel } });
const withXp = (save: Save, total: number): Save => ({ ...save, xp: { ...save.xp, total } });

describe("when the fly-in comes", () => {
  it("has nothing for a fresh save", () => {
    expect(pendingFlyIns(base())).toEqual([]);
  });

  it("comes for a crop, a machine and a bigger field a pass opened", () => {
    const save = withUnlocks(base(), ["crop:corn", "machine:row-cart"], 1);
    expect(pendingFlyIns(save).map((i) => `${i.kind}:${i.id}`)).toEqual(["crop:corn", "machine:row-cart", "field:8x6"]);
  });

  it("comes for the own farm when First Sprout is passed", () => {
    const save = base();
    const passed = { ...save, progress: { ...save.progress, objectives: { ...save.progress.objectives, "first-sprout": { ...(save.progress.objectives["first-sprout"] ?? {}), status: "passed" } } } } as Save;
    expect(pendingFlyIns(passed)[0]?.kind).toBe("farm");
  });

  it("comes for a new title (level 11 is Row Runner) and not for a level inside the same title", () => {
    expect(titleIndexOf(10)).toBe(1);
    expect(titleIndexOf(11)).toBe(2);
    expect(pendingFlyIns(withXp(base(), 0))).toEqual([]);
    const high = withXp(base(), 1_000_000);
    expect(pendingFlyIns(high).some((i) => i.kind === "title")).toBe(true);
  });
});

describe("several things at once", () => {
  it("makes 1 sign: the farm, then crops, machines, fields, titles; the first is the large one, the others short lines", () => {
    const save = withXp(withUnlocks(base(), ["machine:row-cart", "crop:corn"], 2), 1_000_000);
    const kinds = pendingFlyIns(save).map((i) => i.kind);
    expect(kinds).toEqual(["crop", "machine", "field", "title"]);
    const sign = signOf(pendingFlyIns(save));
    expect(sign?.headline).toBe("Corn is open now");
    expect(sign?.detail).toBe("A new crop for your farm: 4 coins a harvest.");
    expect(sign?.also).toEqual(["Row Cart", "Field 10 by 8", expect.stringMatching(/^Level \d+ · /)]);
  });
});

describe("once only", () => {
  it("is gone once the notices are written, also after a reload (the save holds them)", () => {
    let save = withUnlocks(base(), ["crop:corn"]);
    const first = pendingFlyIns(save);
    expect(first).toHaveLength(1);
    for (const entry of first) {
      const marked = markNoticeShown(save, entry.notice, NOW);
      expect(marked.ok).toBe(true);
      if (marked.ok) save = marked.value;
    }
    expect(pendingFlyIns(save)).toEqual([]);
    expect(pendingFlyIns(withUnlocks(save, ["crop:carrot"])).map((i) => i.id)).toEqual(["carrot"]);
  });

  it("uses notice ids the save accepts", () => {
    const save = withUnlocks(base(), ["crop:corn", "machine:packing-press", "machine:bin-silo"], 3);
    for (const entry of pendingFlyIns(save)) expect(markNoticeShown(save, entry.notice, NOW).ok).toBe(true);
  });
});

describe("closing", () => {
  it("closes on Enter, Space and Escape, and on nothing else", () => {
    for (const key of ["Enter", " ", "Escape"]) expect(isCloseKey(key)).toBe(true);
    for (const key of ["a", "Tab", "ArrowRight", "Shift"]) expect(isCloseKey(key)).toBe(false);
  });
});

describe("the words", () => {
  it("hangs at most 3 other things below as short words, never as \"Also\" lines", () => {
    const save = withXp(withUnlocks(base(), ["crop:corn", "machine:row-cart", "machine:bin-silo", "machine:price-board"], 3), 1_000_000);
    const sign = signOf(pendingFlyIns(save));
    expect(sign?.also).toHaveLength(3);
    expect(sign?.also.some((line) => line.startsWith("Also"))).toBe(false);
  });

  it("has words for all 9 machines (each at most 8 words) and every crop name", () => {
    expect(Object.keys(MACHINES)).toHaveLength(9);
    for (const machine of Object.values(MACHINES)) expect(machine.does.replace(/[.;]/g, "").split(/\s+/).length).toBeLessThanOrEqual(8);
    expect(wordsOf({ kind: "machine", id: "row-cart", notice: "x" }).detail).toBe("The cart picks a whole row for you.");
    expect(Object.keys(CROP_NAMES)).toHaveLength(10);
  });
});
