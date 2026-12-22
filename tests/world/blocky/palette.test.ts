// @vitest-environment node
import { describe, expect, it } from "vitest";
import { B, BLOCK_NAMES, PALETTE, TABLE, blockColor } from "@/components/world/blocky/grid.mjs";

const KNOWN_MODES = new Set(["mix", "rows", "boards", "checker", "furrow", "layers", "bands"]);

describe("blocky palette", () => {
  it("gives every entry at least one colour and a known mode", () => {
    for (const [name, entry] of Object.entries(PALETTE)) {
      expect(entry.c.length, name).toBeGreaterThan(0);
      for (const hex of entry.c) expect(hex, name).toBeLessThanOrEqual(0xffffff);
      expect(KNOWN_MODES.has(entry.mode), `${name} mode ${entry.mode}`).toBe(true);
    }
  });

  it("keeps the block-name order (worker arrays carry block ids)", () => {
    expect(BLOCK_NAMES).toMatchInlineSnapshot(`
      [
        "air",
        "grass",
        "grass_dry",
        "dirt",
        "soil",
        "path",
        "sand",
        "stone",
        "cobble",
        "moss",
        "rock",
        "deep",
        "strata",
        "crystal",
        "plank",
        "plank_dark",
        "timber",
        "log",
        "log_end",
        "barn_red",
        "cream",
        "plaster",
        "brick",
        "door",
        "shutter_green",
        "shutter_blue",
        "roof_terra",
        "roof_terra_cap",
        "roof_slate",
        "roof_slate_cap",
        "thatch",
        "metal",
        "silo_red",
        "iron",
        "window",
        "lantern",
        "leaf",
        "leaf_dark",
        "leaf_light",
        "blossom",
        "hedge",
        "stem",
        "flower_red",
        "flower_yellow",
        "flower_cream",
        "flower_pink",
        "wheat",
        "hay",
        "pumpkin",
        "cloth",
        "cloth_red",
        "cloth_blue",
        "rope",
        "white",
        "ink",
        "fur",
        "hat",
        "hat_dark",
        "vest_dark",
        "iris",
        "steel",
        "blush",
        "pack",
        "paper",
        "vest",
        "water",
        "awning_teal",
        "awning_saffron",
        "awning_plum",
        "brass",
        "verdigris",
        "flagstone",
        "plaster_blue",
        "plaster_rose",
        "plaster_ochre",
        "chalk_green",
        "melon",
        "melon_stripe",
        "berry",
        "ramp_green",
        "ramp_yellow",
        "ramp_red",
        "crate",
        "crate_dark",
        "bread",
        "cheese",
        "pigeon",
        "pigeon_dark",
        "pigeon_neck",
        "donkey",
        "donkey_dark",
        "donkey_muzzle",
        "ginger",
        "skin_a",
        "skin_b",
        "skin_c",
        "hair_dark",
        "hair_brown",
        "hair_grey",
        "pier_stone",
        "wet_plank",
        "crane_orange",
        "container_teal",
        "container_mustard",
        "container_navy",
        "container_oxblood",
        "egg_yolk",
        "fog",
        "hedge_moon",
        "leaf_moon",
        "hedge_yew",
        "marble",
        "trail_amber",
        "trail_violet",
        "glass",
        "dome_white",
        "indigo",
        "board_navy",
        "aurora",
        "violet_glow",
        "starlight",
        "data_blue",
        "board_indigo",
        "shed_roof_indigo",
        "shed_cap_indigo",
        "cobble_cream",
        "sail_indigo",
        "copper",
        "flour",
        "barley",
        "ember",
        "coal",
        "roof_copper",
        "roof_copper_cap",
        "roof_verd",
        "roof_verd_cap",
        "deck_light",
        "deck_light2",
        "brass_glow",
        "copper_cw",
        "steel_blue",
        "forge",
        "blueprint",
        "brass_lit",
        "hot_water",
        "steel_lit",
        "ink_blue",
        "ink_glint",
        "parchment",
        "oxblood",
        "patina",
        "ginkgo_gold",
        "ginkgo_deep",
        "cypress",
        "book_green",
        "book_blue",
        "glow_teal",
        "glow_amber",
        "strata_slate",
        "lh_navy",
        "beacon",
        "teal_glow",
        "signal_red",
        "lamp_off",
        "lh_window",
        "lh_navy2",
        "lh_grass",
      ]
    `);
    expect(BLOCK_NAMES[0]).toBe("air");
    BLOCK_NAMES.forEach((name, id) => expect(B[name]).toBe(id));
    expect(TABLE).toHaveLength(BLOCK_NAMES.length);
  });

  it("varies block colour deterministically", () => {
    const a = blockColor("grass", 3, 0, 4);
    const b = blockColor("grass", 3, 0, 4);
    expect(b).toEqual(a);
    const sample = new Set<string>();
    for (let x = 0; x < 20; x++) sample.add(blockColor("grass", x, 0, 0).join(","));
    expect(sample.size).toBeGreaterThan(1);
    for (const v of a) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(255);
    }
  });

  it("never varies a zero-variation entry", () => {
    expect(PALETTE.water.vary).toBe(0);
    expect(blockColor("water", 1, 2, 3)).toEqual(blockColor("water", 40, -5, 9));
  });
});
