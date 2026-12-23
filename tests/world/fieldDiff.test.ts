// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readHandoffEnvelope, type HandoffEnvelopeName } from "@/app/dev/playback/envelopes";
import {
  EMPTY_VISUAL,
  SPROUT_SCALE,
  changedTiles,
  cropCounts,
  emptyField,
  fieldVisuals,
  tileVisual,
  type TileVisual,
} from "@/components/world/field/fieldDiff";
import { FarmModel } from "@/lib/sim/farmModel";
import { FREE_PLOT, FREE_PLOT_START, type CropName, type PlotSize, type TileState } from "@/lib/sim/types";

const tile = (crop: CropName, plantedAt: number): TileState => ({ crop, plantedAt, moisture: 0 });

function modelOf(name: HandoffEnvelopeName): FarmModel {
  const run = readHandoffEnvelope(name).run;
  if (run === null) throw new Error(`${name} has no run`);
  return new FarmModel(run.frames, FREE_PLOT_START);
}

const visualsOf = (model: FarmModel): TileVisual[] =>
  fieldVisuals((x, y) => model.tileAt(x, y), model.plot, model.tick);

describe("tileVisual", () => {
  it("hides an empty tile", () => {
    expect(tileVisual(tile("NONE", -1), 9)).toEqual(EMPTY_VISUAL);
    expect(EMPTY_VISUAL).toEqual({ crop: "NONE", scale: 0 });
  });

  it("scales a crop from a sprout on the plant tick to full size when ripe", () => {
    expect(tileVisual(tile("WHEAT", 2), 2)).toEqual({ crop: "WHEAT", scale: SPROUT_SCALE });
    expect(tileVisual(tile("WHEAT", 2), 4).scale).toBeCloseTo(SPROUT_SCALE + (1 - SPROUT_SCALE) * 0.5, 12);
    expect(tileVisual(tile("WHEAT", 2), 6)).toEqual({ crop: "WHEAT", scale: 1 });
    expect(tileVisual(tile("WHEAT", 2), 60)).toEqual({ crop: "WHEAT", scale: 1 });
  });
});

describe("fieldVisuals", () => {
  it("reads tiles row by row (index y * width + x) at the given tick", () => {
    const plot: PlotSize = { width: 3, height: 2 };
    const visuals = fieldVisuals((x, y) => (x === 2 && y === 1 ? tile("CORN", 0) : tile("NONE", -1)), plot, 6);
    expect(visuals).toHaveLength(6);
    expect(visuals[5]).toEqual({ crop: "CORN", scale: 1 });
    expect(visuals.slice(0, 5).every((visual) => visual === EMPTY_VISUAL)).toBe(true);
  });
});

describe("changedTiles", () => {
  const before: TileVisual[] = [EMPTY_VISUAL, { crop: "WHEAT", scale: 0.5 }, { crop: "CORN", scale: 1 }];

  it("finds nothing when nothing changed", () => {
    expect(changedTiles(before, [...before])).toEqual([]);
  });

  it("finds tiles whose crop or scale changed, in index order", () => {
    const after: TileVisual[] = [{ crop: "PUMPKIN", scale: SPROUT_SCALE }, { crop: "WHEAT", scale: 0.75 }, before[2]];
    expect(changedTiles(before, after)).toEqual([0, 1]);
    expect(changedTiles(after, [EMPTY_VISUAL, after[1], EMPTY_VISUAL])).toEqual([0, 2]);
  });

  it("rejects fields of different sizes", () => {
    expect(() => changedTiles(before, before.slice(1))).toThrow(RangeError);
  });

  it("counts the tiles of each crop", () => {
    expect(cropCounts(before)).toEqual({ WHEAT: 1, CORN: 1, PUMPKIN: 0, CARROT: 0, SUNFLOWER: 0, BERRY: 0, PETAL: 0, MELON: 0, CLOVER: 0, GOURD: 0 });
  });

  it.each<HandoffEnvelopeName>(["1-ok-mix", "2-watch-heavy", "3-runtime-error", "4-time-limit"])(
    "rebuilds every frame of %s by updating only the changed tiles",
    (name) => {
      const model = modelOf(name);
      let shown: TileVisual[] = emptyField(FREE_PLOT);
      for (let index = -1; index < model.frameCount; index += 1) {
        model.seek(index);
        const next = visualsOf(model);
        const patched = [...shown];
        for (const changed of changedTiles(shown, next)) {
          expect(shown[changed], `${name} frame ${index} tile ${changed} did not change`).not.toEqual(next[changed]);
          patched[changed] = next[changed];
        }
        expect(patched, `${name} frame ${index}`).toEqual(next);
        shown = patched;
      }
    },
  );
});
