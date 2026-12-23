import { Color, Matrix4, MeshStandardMaterial, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createField, type FieldCrop } from "@/components/world/blocky/bits.mjs";
import { CROP_BOXES } from "@/components/world/blocky/farm/models.mjs";
import type { Tweens } from "@/components/world/blocky/shared/util.mjs";

const FIELD = { bx0: 0, bz0: 0, cols: 2, rows: 1, y: 0 };
/** Tweens that land at once. */
const tweens = { to: (target: Record<string, number>, end: Record<string, number>, options: { onUpdate?: () => void; onDone?: () => void }) => (Object.assign(target, end), options.onUpdate?.(), options.onDone?.()) } as unknown as Tweens;

function shown(plant: (field: ReturnType<typeof createField>) => void): { readonly boxes: number; readonly colours: ReadonlySet<string>; readonly widest: number }[] {
  const field = createField(new MeshStandardMaterial(), FIELD, tweens);
  plant(field);
  field.update();
  const perTile = field.mesh.count / 2;
  const matrix = new Matrix4();
  const size = new Vector3();
  const colour = new Color();
  return [0, 1].map((tile) => {
    const colours = new Set<string>();
    let boxes = 0;
    let widest = 0;
    for (let i = tile * perTile; i < (tile + 1) * perTile; i += 1) {
      field.mesh.getMatrixAt(i, matrix);
      size.setFromMatrixScale(matrix);
      if (size.x * size.y * size.z < 1e-9) continue;
      boxes += 1;
      widest = Math.max(widest, size.x);
      field.mesh.getColorAt(i, colour);
      colours.add(colour.getHexString());
    }
    return { boxes, colours, widest };
  });
}

describe("the crops on a lesson's or a challenge's field", () => {
  it("a ripe pumpkin beside ripe corn: each has the shape and colours it has on the player's own farm", () => {
    const [pumpkin, corn] = shown((field) => field.preset(() => 3, (c) => (c === 0 ? "PUMPKIN" : "CORN")));
    expect(pumpkin?.boxes).toBe(CROP_BOXES("PUMPKIN", 3).length);
    expect(corn?.boxes).toBe(CROP_BOXES("CORN", 3).length);
    expect(pumpkin?.colours.has(new Color(0xff8a14).getHexString())).toBe(true);
    expect(corn?.colours.has(new Color(0xff8a14).getHexString())).toBe(false);
    // Blocks are half metres: the 0.84 m wide pumpkin.
    expect(pumpkin?.widest).toBeCloseTo(1.68, 5);
  });

  it("wheat keeps its own look, also when no crop is named, and leaves nothing of the crop before it", () => {
    const wheat = shown((field) => field.preset(() => 3));
    expect(wheat[0]?.boxes).toBe(18);
    const after = shown((field) => {
      field.preset(() => 3, () => "CORN");
      field.update();
      field.plant(0, 0);
      field.grow(0, 0, 3);
      field.take(1, 0);
    });
    expect(after[0]?.boxes).toBe(18);
    expect(after[1]?.boxes).toBe(0);
  });

  it.each<FieldCrop>(["CORN", "CARROT", "PUMPKIN", "SUNFLOWER", "BERRY", "PETAL", "MELON", "CLOVER", "GOURD"])("%s shows a plant at every stage", (crop) => {
    for (const stage of [1, 2, 3]) expect(shown((field) => field.preset(() => stage, () => crop))[0]?.boxes, `stage ${stage}`).toBe(CROP_BOXES(crop as never, stage).length);
  });
});
