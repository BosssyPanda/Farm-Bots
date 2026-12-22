import { describe, expect, it } from "vitest";
import { framesFor, fieldInUse } from "@/components/world/host/fieldLooks";
import type { WrongTile } from "@/lib/runner/contract";
import { askedTilesOf } from "@/lib/ui/askedTiles";
import { wrongTilesShown } from "@/lib/ui/wrongTilesShown";

const choices = (...texts: string[]) => ({ text: "Where?", right: 0, choices: texts.map((text) => ({ text, slip: null })) });
const FIELD = { x0: -6, z0: 1, cols: 5, rows: 1 };

describe("which tiles get the orange frame", () => {
  it("takes the tile pairs of a Predict whose every choice is a pair", () => {
    const step = { question: choices("(0, 0)", "(1, 0)", "(2, 0)", "(3, 0)"), plot: { width: 5, height: 1 } };
    expect(askedTilesOf(step, false)).toEqual([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }]);
  });
  it("names no tile for a question about a number, a step without a field or a solved step", () => {
    expect(askedTilesOf({ question: choices("3", "4", "5"), plot: { width: 5, height: 1 } }, false)).toBeNull();
    expect(askedTilesOf({ question: choices("(0, 0)", "ripe"), plot: { width: 5, height: 1 } }, false)).toBeNull();
    expect(askedTilesOf({ question: null, plot: { width: 5, height: 1 } }, false)).toBeNull();
    expect(askedTilesOf({ question: choices("(0, 0)", "(1, 0)"), plot: null }, false)).toBeNull();
    expect(askedTilesOf({ question: choices("(0, 0)", "(1, 0)"), plot: { width: 5, height: 1 } }, true)).toBeNull();
  });
  it("leaves out a tile the step's field does not have, and a tile a wrong run marks", () => {
    expect(framesFor(FIELD, [{ x: 4, y: 0 }, { x: 5, y: 0 }], null)).toEqual([{ x: 4, y: 0 }]);
    const wrong: WrongTile[] = [{ x: 4, y: 0, crop: "CORN" }];
    expect(framesFor(FIELD, [{ x: 3, y: 0 }, { x: 4, y: 0 }], wrong)).toEqual([{ x: 3, y: 0 }]);
    expect(framesFor(FIELD, null, null)).toEqual([]);
  });
  it("uses a farm field only on Home Farm or for a lesson step's own field, while a step or challenge is open", () => {
    expect(fieldInUse("home-farm", true, false)).toBe(true);
    expect(fieldInUse("home-farm", false, false)).toBe(false);
    expect(fieldInUse("market-town", true, false)).toBe(false);
    expect(fieldInUse("market-town", true, true)).toBe(true);
  });
});

describe("when the tiles a wrong run missed go", () => {
  const tiles: WrongTile[] = [{ x: 1, y: 0, crop: "WHEAT" }];
  const base = { tiles, replayEnded: true, ranCode: "a", nowCode: "a" };
  it("shows them once the replay has ended, for as long as the code is the code that ran", () => {
    expect(wrongTilesShown(base)).toBe(tiles);
    expect(wrongTilesShown({ ...base, replayEnded: false })).toBeNull();
  });
  it("drops them when the code changes or a new run clears them", () => {
    expect(wrongTilesShown({ ...base, nowCode: "ab" })).toBeNull();
    expect(wrongTilesShown({ ...base, tiles: null, ranCode: null })).toBeNull();
  });
});
