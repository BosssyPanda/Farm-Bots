// @vitest-environment node
// The crop counter's "all time" number: every crop harvested in a run the player saw, in its own field of the save.
// Old saves load with 0; a reply is counted once; a run that harvested nothing writes nothing.
import { describe, expect, it } from "vitest";
import { createEmptySave, parseSave } from "@/lib/save/schema";
import { envelope, rig, submission } from "./fixtures/runReplies";

const NOW = 1_800_000_000_000;
const harvest = (n: number) => Array.from({ length: n }, () => ({ t: 1, a: "harvest", x: 1, y: 0, d: { "1,0": { crop: "NONE", plantedAt: -1, moisture: 0 } }, w: {} }));
const end = { t: 1, a: "end", x: 1, y: 0, d: {}, w: {}, shelf: null };

describe("coins.cropsSeen in the save", () => {
  it("starts at 0 and survives a round trip", () => {
    const save = createEmptySave("a", NOW);
    expect(save.coins.cropsSeen).toBe(0);
    expect(parseSave(JSON.parse(JSON.stringify(save)))).toEqual({ ok: true, value: save });
  });

  it("loads an old save that has no cropsSeen, as 0", () => {
    const old = JSON.parse(JSON.stringify(createEmptySave("a", NOW)));
    delete old.coins.cropsSeen;
    const parsed = parseSave(old);
    expect(parsed.ok && parsed.value.coins.cropsSeen).toBe(0);
  });

  it("refuses a negative or fractional count", () => {
    for (const bad of [-1, 1.5, "3"]) {
      const value = JSON.parse(JSON.stringify(createEmptySave("a", NOW)));
      value.coins.cropsSeen = bad;
      expect(parseSave(value).ok).toBe(false);
    }
  });
});

describe("the run controller counts the crops of a run", () => {
  it("adds the harvest frames of one reply once, and nothing for a run that harvested nothing", async () => {
    const { controller, net, saveStore } = rig();
    const read = () => saveStore.getSnapshot().save?.coins.cropsSeen;
    expect(read()).toBe(0);
    const sub = submission();
    const first = controller.submit(sub);
    net.answer({ status: 200, body: JSON.stringify(envelope(sub, { passed: false, runPart: { frames: [...harvest(3), end], frameCount: 4 } })) });
    if (first.accepted) await first.ended;
    expect(read()).toBe(3);
    const again = controller.submit(sub);
    net.answer({ status: 200, body: JSON.stringify(envelope(sub, { passed: false })) });
    if (again.accepted) await again.ended;
    expect(read()).toBe(3);
  });

  it("does not count a harvest frame that took no crop", async () => {
    const { controller, net, saveStore } = rig();
    const sub = submission();
    const result = controller.submit(sub);
    const empty = { t: 1, a: "harvest", x: 1, y: 0, d: {}, w: {} };
    net.answer({ status: 200, body: JSON.stringify(envelope(sub, { passed: false, runPart: { frames: [empty, ...harvest(2), end], frameCount: 4 } })) });
    if (result.accepted) await result.ended;
    expect(saveStore.getSnapshot().save?.coins.cropsSeen).toBe(2);
  });
});
