// @vitest-environment node
import { describe, expect, it } from "vitest";
import * as bits from "@/components/world/blocky/bits.mjs";
import * as bossyModel from "@/components/world/blocky/buildings/bossy-model.mjs";
import * as barn from "@/components/world/blocky/buildings/barn.mjs";
import * as farmhouse from "@/components/world/blocky/buildings/farmhouse.mjs";
import * as props from "@/components/world/blocky/buildings/props.mjs";
import * as smalls from "@/components/world/blocky/buildings/smalls.mjs";
import * as trees from "@/components/world/blocky/buildings/trees.mjs";
import * as windmill from "@/components/world/blocky/buildings/windmill.mjs";
import * as grid from "@/components/world/blocky/grid.mjs";
import * as life from "@/components/world/blocky/life.mjs";
import * as materials from "@/components/world/blocky/materials.mjs";
import * as sky from "@/components/world/blocky/sky.mjs";
import * as voxels from "@/components/world/blocky/voxels.mjs";
import * as voxelsCore from "@/components/world/blocky/voxels-core.mjs";
import * as world from "@/components/world/blocky/world.mjs";
import * as audio from "@/components/world/blocky/shared/audio.mjs";
import * as camera from "@/components/world/blocky/shared/camera.mjs";
import * as demo from "@/components/world/blocky/shared/demo.mjs";
import * as fx from "@/components/world/blocky/shared/fx.mjs";
import * as timeofday from "@/components/world/blocky/shared/timeofday.mjs";
import * as util from "@/components/world/blocky/shared/util.mjs";

// Each .d.mts names the same exports as its module: this fails when a declaration and its module drift apart.
const exported = (m: object): string[] => Object.keys(m).sort();

describe("declarations match the modules", () => {
  it("lists every runtime export", () => {
    expect(exported(grid)).toEqual(["B", "BLOCK_NAMES", "PALETTE", "TABLE", "VoxelWorld", "bakeLight", "blockColor", "createKit"]);
    expect(exported(voxels)).toEqual(["GeoBuilder", "meshWorld", "paletteColor", "toGeometry"]);
    expect(exported(voxelsCore)).toEqual(["GeoBuilder", "meshWorld", "paletteColor", "registerGeometryFactory"]);
    expect(exported(bits)).toEqual(["createField", "createGrowth"]);
    expect(exported(life)).toEqual(["createLife"]);
    expect(exported(materials)).toEqual(["createMaterials"]);
    expect(exported(sky)).toEqual(["createSky"]);
    expect(exported(world)).toEqual(["createWorld"]);
    expect(exported(barn)).toEqual(["build", "silo"]);
    expect(exported(farmhouse)).toEqual(["build"]);
    expect(exported(windmill)).toEqual(["SAIL_LENGTH", "build", "sailArm"]);
    expect(exported(bossyModel)).toEqual(["BOSSY", "build"]);
    expect(exported(smalls)).toEqual(["build", "coop", "fenceRun", "lampPost", "millHut", "well", "wheelSegment"]);
    expect(exported(trees)).toEqual(["blossom", "build", "bush", "oak", "roundTree", "sapling"]);
    expect(exported(props)).toEqual([
      "barrel", "beehive", "build", "cart", "crate", "flowerPatch", "flowerRow", "grassTufts", "hayBale", "hayStack", "laundryLine",
      "pumpkin", "rock", "scarecrow", "signpost", "steppingStones", "toolRack", "trough", "woodpile",
    ]);
    expect(exported(audio)).toEqual(["createAudio"]);
    expect(exported(camera)).toEqual(["createRig", "heroPoseOf"]);
    expect(exported(demo)).toEqual(["createDemo"]);
    expect(exported(fx)).toEqual(["FIREWORK_PALETTES", "Particles", "launchFirework", "srgb"]);
    expect(exported(timeofday)).toEqual(["PRESETS", "blendEnv", "cycleEnv", "makeEnv"]);
    expect(exported(util)).toEqual(["Emitter", "Timeline", "Tweens", "clamp", "ease", "fbm2", "hash2", "hash3", "lerp", "mulberry32", "noise2", "smoothstep"]);
  });
});
