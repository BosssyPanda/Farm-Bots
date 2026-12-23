import { describe, expect, it } from "vitest";
import challenges from "@/lib/content/challenges.generated.json";
import { buildRunReplay } from "@/components/world/run/useRunReplay";
import { cropStage } from "@/lib/sim/crops";
import { fieldKey, startFrameOf, type StartField } from "@/lib/sim/startField";
import { kitChallenges } from "@/lib/ui/kitChallenges";
import { islandLessons } from "@/lib/ui/islandLessons";

const PAIR: StartField = { width: 5, height: 2, crops: [{ x: 0, y: 0, crop: "CORN", ripe: true }, { x: 1, y: 0, crop: "PUMPKIN", ripe: false }] };

describe("the field before a run", () => {
  it("has its crops from the first frame: a ripe one ripe, the other one just planted", () => {
    const { display, start } = buildRunReplay(null, "stage:empty", PAIR);
    expect(start).toMatchObject({ width: 5, height: 2, x: 0, y: 0 });
    expect(display.tileAt(0, 0).crop).toBe("CORN");
    expect(cropStage(display.tileAt(0, 0), display.tick)).toBe(3);
    expect(display.tileAt(1, 0).crop).toBe("PUMPKIN");
    expect(cropStage(display.tileAt(1, 0), display.tick)).toBe(1);
    expect(display.tileAt(2, 0).crop).toBe("NONE");
    expect(display.frameCount).toBe(0);
  });

  it("is empty when no crop is named, and 2 fields that look different have different keys", () => {
    expect(startFrameOf({ width: 5, height: 2 }).d).toEqual({});
    const keys = [PAIR, { ...PAIR, width: 6 }, { ...PAIR, crops: [] }, { ...PAIR, crops: [PAIR.crops![0]!] }, { ...PAIR, crops: PAIR.crops!.map((crop) => ({ ...crop, ripe: true })) }].map(fieldKey);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("what a task talks about stands on its field before Run", () => {
  it("every challenge where Bossy acts has the field of its shown test, and Store the Reading shows 2 different ripe crops", () => {
    for (const island of challenges.islands) for (const challenge of island.challenges) expect(challenge.startField !== null, challenge.id).toBe(challenge.kind === "run");
    const swap = kitChallenges("home-farm").find((challenge) => challenge.id === "store-the-reading");
    const crops = swap?.startField?.crops ?? [];
    expect(crops.map(({ x, y, ripe }) => [x, y, ripe])).toEqual([[0, 0, true], [1, 0, true]]);
    expect(crops[0]?.crop).not.toBe(crops[1]?.crop);
  });

  it("a lesson step hands its crops on with the size of its field", async () => {
    const lessons = await islandLessons("home-farm");
    const fill = lessons["B2.1.1"]?.steps.find((step) => step.id === "B2.1.1/fill");
    expect(fill?.plot).toEqual({ width: 5, height: 1, crops: [{ x: 0, y: 0, crop: "CARROT", ripe: true }] });
  });
});
