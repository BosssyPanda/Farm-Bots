// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, blocky/grid.js). Changes: D0, D8, DH1, D21, CW1, D25, D22. To re-sync: copy the file again and re-apply the named changes.
// The block world, without any drawing code (it runs in the browser and in the Node preview tool).
// One block is HALF A METRE. Every block is one plain colour; neighbours differ by a shade, and patterns
// (roof courses, wall boards, field furrows) come from which shade each block picks.

import { hash3, mulberry32 } from './shared/util.mjs';

// ---------------------------------------------------------------- palette
// c: shades (sRGB hex). mode: how a block picks its shade. vary: random brightness spread (+/-).
//   mix     any shade, at random
//   rows    alternate by height (roof courses, horizontal planks)
//   boards  alternate along the wall (vertical boards)
//   checker alternate in all three directions (brick)
//   furrow  alternate north-south (field rows running east-west)
//   layers  change every two blocks of height (rock strata)
//   bands   every fourth block of height is the second shade (metal hoops)
export const PALETTE = {
  // ground
  grass: { c: [0x6e9f45, 0x79aa4c, 0x63933e, 0x74a549], mode: 'mix', vary: 0.05 },
  grass_dry: { c: [0x8fae52, 0x9bb85c, 0x84a34a], mode: 'mix', vary: 0.05 },
  dirt: { c: [0x7a5236, 0x86603f, 0x6e482e], mode: 'mix', vary: 0.05 },
  soil: { c: [0x5a3b28, 0x4a2f1f], mode: 'furrow', vary: 0.05 },
  path: { c: [0xc7b291, 0xb9a583, 0xd2be9c, 0xad9876], mode: 'mix', vary: 0.04 },
  sand: { c: [0xe2cfa0, 0xd8c492, 0xe9d8ad], mode: 'mix', vary: 0.04 },
  stone: { c: [0x8a7f73, 0x968b7f, 0x7d7368], mode: 'mix', vary: 0.05 },
  cobble: { c: [0x7d7368, 0x8f857a, 0x6c635a, 0x9a9085], mode: 'mix', vary: 0.06 },
  moss: { c: [0x6f8f4a, 0x7d7368, 0x7fa256, 0x8a7f73], mode: 'mix', vary: 0.05 },
  rock: { c: [0x5e564e, 0x6a6159, 0x534c45], mode: 'mix', vary: 0.05 },
  deep: { c: [0x4a4550, 0x54505c, 0x403c46], mode: 'mix', vary: 0.05 },
  strata: { c: [0x9a6a4a, 0x8a5a3e, 0xa87a56, 0x7a6a5e], mode: 'layers', vary: 0.05 },
  crystal: { c: [0x7fe3f0, 0xb8f4fa, 0x4fc3d6], mode: 'mix', vary: 0.04, emissive: 1, cool: 12 },
  // wood and walls
  plank: { c: [0xb88a55, 0xc4955e], mode: 'rows', vary: 0.04 },
  plank_dark: { c: [0x6b4a2f, 0x77542f], mode: 'rows', vary: 0.04 },
  timber: { c: [0x4a3323, 0x533a28], mode: 'mix', vary: 0.04 },
  log: { c: [0x5c4030, 0x664838], mode: 'boards', vary: 0.05 },
  log_end: { c: [0xc79a63, 0xb88a55], mode: 'mix', vary: 0.03 },
  barn_red: { c: [0xb4483a, 0xa64034], mode: 'boards', vary: 0.04 },
  cream: { c: [0xf1e3c6, 0xeadbbb], mode: 'mix', vary: 0.025 },
  plaster: { c: [0xe9dfcc, 0xe3d8c2], mode: 'mix', vary: 0.025 },
  brick: { c: [0x9c4a38, 0xab5846, 0x8e3f30], mode: 'mix', vary: 0.05 },
  door: { c: [0x5b3a24, 0x67432a], mode: 'boards', vary: 0.03 },
  shutter_green: { c: [0x4f7a5a], mode: 'mix', vary: 0.03 },
  shutter_blue: { c: [0x4a6b8f], mode: 'mix', vary: 0.03 },
  // roofs, metal
  roof_terra: { c: [0xb4583a, 0xc46646], mode: 'rows', vary: 0.05 },
  roof_terra_cap: { c: [0x98452d], mode: 'mix', vary: 0.03 },
  roof_slate: { c: [0x46536b, 0x525f79], mode: 'rows', vary: 0.05 },
  roof_slate_cap: { c: [0x343e52], mode: 'mix', vary: 0.03 },
  thatch: { c: [0xd8a84e, 0xcd9c44, 0xe2b45a], mode: 'mix', vary: 0.05 },
  metal: { c: [0xb9c0c4, 0x9fa8ad], mode: 'bands', vary: 0.03 },
  silo_red: { c: [0x9e3b30, 0xab463a], mode: 'rows', vary: 0.04 },
  iron: { c: [0x3a3d42, 0x44474d], mode: 'mix', vary: 0.03 },
  // light
  window: { c: [0xffe2a0, 0xffd58a], mode: 'mix', vary: 0.02, emissive: 1, warm: 11 },
  lantern: { c: [0xffe9b0], mode: 'mix', vary: 0, emissive: 1, warm: 14 },
  // plants
  leaf: { c: [0x5e9440, 0x6ba648, 0x528538, 0x76b052], mode: 'mix', vary: 0.06 },
  leaf_dark: { c: [0x4f7f3a, 0x5a8c42, 0x446f32], mode: 'mix', vary: 0.06 },
  leaf_light: { c: [0x86b85a, 0x94c466, 0x7aac50], mode: 'mix', vary: 0.05 },
  blossom: { c: [0xf4b6c8, 0xfad0dc, 0xe88fae, 0xfff0f4], mode: 'mix', vary: 0.04 },
  hedge: { c: [0x4b7c33, 0x558a3a], mode: 'mix', vary: 0.05 },
  stem: { c: [0x4f8a3c, 0x5a9644], mode: 'mix', vary: 0.04 },
  flower_red: { c: [0xe0653c, 0xd9482e], mode: 'mix', vary: 0.04 },
  flower_yellow: { c: [0xffd27a, 0xf5bd4a], mode: 'mix', vary: 0.04 },
  flower_cream: { c: [0xf6efe2, 0xfffaf0], mode: 'mix', vary: 0.03 },
  flower_pink: { c: [0xf4b6c8, 0xe88fae], mode: 'mix', vary: 0.04 },
  wheat: { c: [0xd8a84e, 0xe7bc62, 0xc89a40], mode: 'mix', vary: 0.05 },
  // things
  hay: { c: [0xd8a84e, 0xe7bc62, 0xc89a40], mode: 'mix', vary: 0.05 },
  pumpkin: { c: [0xe08a2e, 0xea963a], mode: 'mix', vary: 0.04 },
  cloth: { c: [0xf3e9d2, 0xeadfc6], mode: 'mix', vary: 0.02 },
  cloth_red: { c: [0xc9503c], mode: 'mix', vary: 0.03 },
  cloth_blue: { c: [0x5b7fb0], mode: 'mix', vary: 0.03 },
  rope: { c: [0xb89a6a], mode: 'mix', vary: 0.03 },
  white: { c: [0xf7f4ee], mode: 'mix', vary: 0.02 },
  ink: { c: [0x2a2421], mode: 'mix', vary: 0.03 },
  fur: { c: [0xece5d8], mode: 'mix', vary: 0.02 },
  hat: { c: [0xffd27a], mode: 'mix', vary: 0.02 },
  hat_dark: { c: [0xe5b55a], mode: 'mix', vary: 0.02 },
  vest_dark: { c: [0xc2522d], mode: 'mix', vary: 0.02 },
  iris: { c: [0x3d2817], mode: 'mix', vary: 0.02 },
  steel: { c: [0x9aa1a8], mode: 'mix', vary: 0.02 },
  blush: { c: [0xf2b8a8], mode: 'mix', vary: 0.02 },
  pack: { c: [0x3a3d42], mode: 'mix', vary: 0.03 },
  paper: { c: [0xfaf4e6], mode: 'mix', vary: 0.02 },
  vest: { c: [0xe0653c], mode: 'mix', vary: 0.02 },
  water: { c: [0x3e8fb0], mode: 'mix', vary: 0, liquid: true },
  // D8: Market Town's colours (look-samples commit 3541bc7), appended after every Home Farm entry so no index changes.
  awning_teal: { c: [0x2f8f8b, 0x2a8380], mode: 'mix', vary: 0.03 },
  awning_saffron: { c: [0xf0a93a, 0xe89f30], mode: 'mix', vary: 0.03 },
  awning_plum: { c: [0x7a3b5e, 0x6f3355], mode: 'mix', vary: 0.03 },
  brass: { c: [0xc8962e, 0xd4a43a, 0xb98826], mode: 'mix', vary: 0.03 },
  verdigris: { c: [0x5e9e8a, 0x6aab96, 0x539180], mode: 'rows', vary: 0.03 },
  flagstone: { c: [0xb9b2a6, 0xc4bdb1, 0xaca598], mode: 'mix', vary: 0.04 },
  plaster_blue: { c: [0xa9c4d6, 0xa1bccf], mode: 'mix', vary: 0.03 },
  plaster_rose: { c: [0xe7b7a4, 0xe0ae9a], mode: 'mix', vary: 0.03 },
  plaster_ochre: { c: [0xe3c07a, 0xdcb870], mode: 'mix', vary: 0.03 },
  chalk_green: { c: [0x2f4a3f, 0x2a4439], mode: 'mix', vary: 0.02 },
  melon: { c: [0x6ba84f], mode: 'mix', vary: 0.03 },
  melon_stripe: { c: [0x3e7d3a], mode: 'mix', vary: 0.03 },
  berry: { c: [0xa83250, 0xb83a5a], mode: 'mix', vary: 0.04 },
  ramp_green: { c: [0x7db48a], mode: 'mix', vary: 0.02 },
  ramp_yellow: { c: [0xe9d36a], mode: 'mix', vary: 0.02 },
  ramp_red: { c: [0xd9573b], mode: 'mix', vary: 0.02 },
  crate: { c: [0xb98a52, 0xa97c46], mode: 'rows', vary: 0.04 },
  crate_dark: { c: [0x7e5a34], mode: 'mix', vary: 0.03 },
  bread: { c: [0xd9a05b, 0xc98f4a], mode: 'mix', vary: 0.04 },
  cheese: { c: [0xf2c94c, 0xe8bc3e], mode: 'mix', vary: 0.03 },
  pigeon: { c: [0x8e96a3, 0x99a1ae], mode: 'mix', vary: 0.03 },
  pigeon_dark: { c: [0x5f6672], mode: 'mix', vary: 0.03 },
  pigeon_neck: { c: [0x5e9e8a], mode: 'mix', vary: 0.02 },
  donkey: { c: [0x8c7b6b, 0x857464], mode: 'mix', vary: 0.03 },
  donkey_dark: { c: [0x5e5148], mode: 'mix', vary: 0.03 },
  donkey_muzzle: { c: [0xe6dccb], mode: 'mix', vary: 0.02 },
  ginger: { c: [0xd98a3d, 0xcf8034], mode: 'mix', vary: 0.03 },
  skin_a: { c: [0xf0c8a0], mode: 'mix', vary: 0.02 },
  skin_b: { c: [0xc68e5e], mode: 'mix', vary: 0.02 },
  skin_c: { c: [0x8d5a3b], mode: 'mix', vary: 0.02 },
  hair_dark: { c: [0x2f2622], mode: 'mix', vary: 0.03 },
  hair_brown: { c: [0x7a4e2c], mode: 'mix', vary: 0.03 },
  hair_grey: { c: [0xb9b4ad], mode: 'mix', vary: 0.03 },
  // DH1: Harbor Warehouse's colours (look-samples commit 587a904, blocky/grid.js), appended after the last entry so no index changes.
  pier_stone: { c: [0x7c8791, 0x8a949d], mode: 'mix', vary: 0.04 },
  wet_plank: { c: [0x8f6b45, 0x9a7650], mode: 'rows', vary: 0.04 },
  crane_orange: { c: [0xe8742a, 0xd9651f], mode: 'mix', vary: 0.03 },
  container_teal: { c: [0x2e8b8b], mode: 'mix', vary: 0.03 },
  container_mustard: { c: [0xd9a23a], mode: 'mix', vary: 0.03 },
  container_navy: { c: [0x35557a], mode: 'mix', vary: 0.03 },
  container_oxblood: { c: [0x8c3a32], mode: 'mix', vary: 0.03 },
  egg_yolk: { c: [0xf5c842], mode: 'mix', vary: 0.02 },
  fog: { c: [0xc9d6e0], mode: 'mix', vary: 0.02 },
  // Hedge Maze (island 8), option B (look-samples commit 59f111a): the silver-blue hedges and the island brief's section 4 blocks.
  hedge_moon: { c: [0x2f5a4a, 0x356350], mode: 'mix', vary: 0.05 },
  leaf_moon: { c: [0x4b8a5f, 0x3f7a5f, 0x44835f], mode: 'mix', vary: 0.05 },
  hedge_yew: { c: [0x2f5a2e, 0x386637], mode: 'mix', vary: 0.05 },
  marble: { c: [0xe6e1d6, 0xdad5c9], mode: 'mix', vary: 0.02 },
  trail_amber: { c: [0xf2a93b], mode: 'mix', vary: 0.02, emissive: 0.6, warm: 7 },
  trail_violet: { c: [0x7b63b8], mode: 'mix', vary: 0.02, emissive: 1, cool: 3 },
  glass: { c: [0xbfe3e0], mode: 'mix', vary: 0.02 },
  // D21: the Observatory's colours (look-samples commit 17ecbbc), appended after every earlier entry so no index changes.
  dome_white: { c: [0xe8ecf4, 0xd6dcea, 0xc9d1e3], mode: 'mix', vary: 0.025 },
  indigo: { c: [0x2e3270, 0x383c7e, 0x262a5e], mode: 'mix', vary: 0.03 },
  board_navy: { c: [0x1b2147, 0x20274f], mode: 'mix', vary: 0.02 },
  aurora: { c: [0x5fe0c0, 0x8af0d8], mode: 'mix', vary: 0.03, emissive: 1, cool: 13 },
  violet_glow: { c: [0x9a7bff, 0xb49cff], mode: 'mix', vary: 0.03, emissive: 1, cool: 12 },
  starlight: { c: [0xcfe0ff], mode: 'mix', vary: 0, emissive: 1, cool: 14 },
  data_blue: { c: [0x4a8fe0, 0x5a9dea], mode: 'mix', vary: 0.03 },
  board_indigo: { c: [0x2e3270, 0x333878], mode: 'mix', vary: 0.02 },
  shed_roof_indigo: { c: [0x383c7e, 0x424790], mode: 'rows', vary: 0.04 },
  shed_cap_indigo: { c: [0x262a5e], mode: 'mix', vary: 0.03 },
  cobble_cream: { c: [0xf2e8d0, 0xe8dcc0, 0xf6eeda], mode: 'mix', vary: 0.04 },
  // D8: Windmill Works' colours (look-samples commit 9f34654, blocky/grid.js), appended after every earlier entry so no index changes (egg_yolk is Harbor's, same colour).
  sail_indigo: { c: [0x5c74c0, 0x6a82cc], mode: 'mix', vary: 0.03 },
  copper: { c: [0xb8693d, 0xc57548], mode: 'rows', vary: 0.03 },
  flour: { c: [0xf2eee4, 0xeae5d8], mode: 'mix', vary: 0.02 },
  barley: { c: [0x7fa54a], mode: 'mix', vary: 0.03 },
  ember: { c: [0xe8873a, 0xff9a3c], mode: 'mix', vary: 0.02, emissive: 1, warm: 12 },
  coal: { c: [0x2b2a2e, 0x35343a], mode: 'mix', vary: 0.03 },
  roof_copper: { c: [0xb8693d, 0xc47548], mode: 'rows', vary: 0.05 },
  roof_copper_cap: { c: [0x8f4d2b], mode: 'mix', vary: 0.03 },
  roof_verd: { c: [0x4fa58c, 0x5bb198], mode: 'rows', vary: 0.05 },
  roof_verd_cap: { c: [0x3a8470], mode: 'mix', vary: 0.03 },
  deck_light: { c: [0xc4955e, 0xcc9d66], mode: 'mix', vary: 0.03 },
  deck_light2: { c: [0xb98a55, 0xc0925c], mode: 'mix', vary: 0.03 },
  brass_glow: { c: [0xd6a63c], mode: 'mix', vary: 0, emissive: 1, warm: 7 },
  // CW1: Clockwork Workshop colours (look-samples commit b452884), appended after the last entry so no index changes. brass and verdigris are above; pier_stone is Harbor Warehouse's (same value); the sample's copper is named copper_cw because Windmill Works already holds copper.
  copper_cw: { c: [0xb8733c, 0xc4804a, 0xa8672f], mode: 'mix', vary: 0.03 },
  steel_blue: { c: [0x5e7a8c, 0x6b8798, 0x52707f], mode: 'mix', vary: 0.03 },
  forge: { c: [0xff9a4a, 0xffb060], mode: 'mix', vary: 0.02, emissive: 1, warm: 13 },
  blueprint: { c: [0x2e5e8e, 0x28557f], mode: 'rows', vary: 0.02 },
  brass_lit: { c: [0xc9a04a], mode: 'mix', vary: 0.01 },
  hot_water: { c: [0xffb070, 0xffc088], mode: 'mix', vary: 0.03, emissive: 0.55, warm: 6 },
  steel_lit: { c: [0x8fa3b5], mode: 'mix', vary: 0.01 },
  // D25: Archive Tower's colours (look-samples commit 8a8aeba), appended after every earlier entry so no index changes. egg_yolk is Harbor Warehouse's (the owl's eyes use it).
  ink_blue: { c: [0x2b3a6b, 0x32447a], mode: 'mix', vary: 0.03 },
  ink_glint: { c: [0x5a74b8], mode: 'mix', vary: 0.03 },
  parchment: { c: [0xead9ae, 0xe2cf9e], mode: 'mix', vary: 0.03 },
  oxblood: { c: [0x7e2d3b, 0x8e3646], mode: 'mix', vary: 0.03 },
  patina: { c: [0x3f8f85, 0x4ba196, 0x357e75], mode: 'mix', vary: 0.03 },
  ginkgo_gold: { c: [0xe6b93c, 0xf2d060, 0xd4a52e], mode: 'mix', vary: 0.04 },
  ginkgo_deep: { c: [0xc98e2a, 0xb87e24, 0xd49a30], mode: 'mix', vary: 0.04 },
  cypress: { c: [0x3e6b45, 0x35593a], mode: 'mix', vary: 0.05 },
  book_green: { c: [0x3f6b52], mode: 'mix', vary: 0.03 },
  book_blue: { c: [0x3c5e8f], mode: 'mix', vary: 0.03 },
  glow_teal: { c: [0x8fe0c8], mode: 'mix', vary: 0, emissive: 1, warm: 6 },
  glow_amber: { c: [0xffc15a], mode: 'mix', vary: 0, emissive: 1, warm: 12 },
  strata_slate: { c: [0x46536b, 0x4d5a74, 0x3f4b63], mode: 'mix', vary: 0.04 },
  // D22: Signal Lighthouse's colours (look-samples commit 012bd1c, option A), appended after every earlier entry so no index changes.
  lh_navy: { c: [0x2e4a78], mode: 'mix', vary: 0.03 },
  beacon: { c: [0xfff3c4], mode: 'mix', vary: 0, emissive: 1, warm: 15 },
  teal_glow: { c: [0x35b6b2], mode: 'mix', vary: 0, emissive: 1, cool: 10 },
  signal_red: { c: [0xd8453b], mode: 'mix', vary: 0.02 },
  lamp_off: { c: [0x3a4658], mode: 'mix', vary: 0.03 },
  lh_window: { c: [0xc98b4a, 0xbf8244], mode: 'mix', vary: 0.02, emissive: 1, warm: 6 },
  lh_navy2: { c: [0x38578c], mode: 'mix', vary: 0.03 },
  lh_grass: { c: [0x8aa352, 0x94ad58, 0x7e9a4c, 0x8fa856], mode: 'mix', vary: 0.05 },
};

export const BLOCK_NAMES = ['air', ...Object.keys(PALETTE)];
export const B = {};
BLOCK_NAMES.forEach((n, i) => {
  B[n] = i;
});

export const TABLE = BLOCK_NAMES.map((name) => {
  const p = PALETTE[name] || {};
  return {
    name,
    solid: name !== 'air' && !p.liquid,
    opaque: name !== 'air' && !p.liquid,
    liquid: !!p.liquid,
    emissive: p.emissive || 0,
    warm: p.warm || 0,
    cool: p.cool || 0,
  };
});

// The colour of one block, as sRGB bytes. Stable for a given position.
export function blockColor(name, x, y, z, out = [0, 0, 0]) {
  const p = PALETTE[name];
  const n = p.c.length;
  let i = 0;
  switch (p.mode) {
    case 'rows': i = ((y % n) + n) % n; break;
    case 'boards': i = (((x + z) % n) + n) % n; break;
    case 'checker': i = (((x + y + z) % n) + n) % n; break;
    case 'furrow': i = ((z % n) + n) % n; break;
    case 'layers': i = (((y >> 1) % n) + n) % n; break;
    case 'bands': i = ((y % 4) + 4) % 4 === 0 ? 1 % n : 0; break;
    default: i = Math.floor(hash3(x * 3 + 1, y * 5 + 2, z * 7 + 3) * n) % n;
  }
  const hex = p.c[i];
  const f = 1 + (hash3(x, y, z) - 0.5) * 2 * (p.vary || 0);
  out[0] = Math.min(255, ((hex >> 16) & 255) * f);
  out[1] = Math.min(255, ((hex >> 8) & 255) * f);
  out[2] = Math.min(255, (hex & 255) * f);
  return out;
}

// ---------------------------------------------------------------- storage
export class VoxelWorld {
  constructor(min, max) {
    this.ox = min[0];
    this.oy = min[1];
    this.oz = min[2];
    this.nx = max[0] - min[0] + 1;
    this.ny = max[1] - min[1] + 1;
    this.nz = max[2] - min[2] + 1;
    const n = this.nx * this.ny * this.nz;
    this.cells = new Uint8Array(n);
    this.warm = new Uint8Array(n);
    this.cool = new Uint8Array(n);
    this.extraLights = [];
  }
  inside(x, y, z) {
    const i = x - this.ox;
    const j = y - this.oy;
    const k = z - this.oz;
    return i >= 0 && j >= 0 && k >= 0 && i < this.nx && j < this.ny && k < this.nz;
  }
  index(x, y, z) {
    return (x - this.ox) + this.nx * ((z - this.oz) + this.nz * (y - this.oy));
  }
  get(x, y, z) {
    return this.inside(x, y, z) ? this.cells[this.index(x, y, z)] : 0;
  }
  set(x, y, z, id) {
    if (this.inside(x, y, z)) this.cells[this.index(x, y, z)] = id;
  }
  addLight(x, y, z, level, channel = 'warm') {
    this.extraLights.push({ x: Math.floor(x), y: Math.floor(y), z: Math.floor(z), level, channel });
  }
  lightAt(x, y, z) {
    x = Math.floor(x);
    y = Math.floor(y);
    z = Math.floor(z);
    if (!this.inside(x, y, z)) return [0, 0];
    const i = this.index(x, y, z);
    return [this.warm[i] / 15, this.cool[i] / 15];
  }
}

// Lantern light: floods outward through open cells, losing one level per block.
const NB = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
export function bakeLight(world) {
  for (const channel of ['warm', 'cool']) {
    const field = world[channel];
    field.fill(0);
    const queue = [];
    const seed = (x, y, z, level) => {
      if (!world.inside(x, y, z)) return;
      if (TABLE[world.get(x, y, z)].opaque) return;
      const i = world.index(x, y, z);
      if (field[i] >= level) return;
      field[i] = level;
      queue.push(x, y, z, level);
    };
    const { ox, oy, oz, nx, ny, nz } = world;
    for (let y = oy; y < oy + ny; y++)
      for (let z = oz; z < oz + nz; z++)
        for (let x = ox; x < ox + nx; x++) {
          const level = TABLE[world.get(x, y, z)][channel];
          if (level > 0) for (const [dx, dy, dz] of NB) seed(x + dx, y + dy, z + dz, level - 1);
        }
    for (const l of world.extraLights) if (l.channel === channel) seed(l.x, l.y, l.z, l.level);
    let head = 0;
    while (head < queue.length) {
      const x = queue[head++];
      const y = queue[head++];
      const z = queue[head++];
      const level = queue[head++];
      if (level <= 1) continue;
      for (const [dx, dy, dz] of NB) seed(x + dx, y + dy, z + dz, level - 1);
    }
  }
}

// ---------------------------------------------------------------- the building kit
// Everything a building script needs. Coordinates are in BLOCKS (half metres). The ground's top surface is
// y = 0: ground blocks sit at y = -1 and below, and a building's first course is y = 0.
// North is -z, south is +z (the camera looks from the south), east is +x.
export function createKit(world, seed = 1) {
  const rnd = mulberry32(seed);
  const details = []; // free boxes: [x0, y0, z0, x1, y1, z1, colourName, opts]
  const bits = []; // tiny plant cubes: { x, y, z, sx, sy, sz, color, sway }
  const anchors = {};
  const inventory = {};
  const glows = [];
  const id = (name) => {
    const v = B[name];
    if (v === undefined) throw new Error(`unknown block "${name}"`);
    return v;
  };
  const kit = {
    world,
    details,
    bits,
    anchors,
    inventory,
    glows,
    rnd,
    set(x, y, z, name) {
      world.set(x, y, z, id(name));
    },
    // Only where nothing stands yet.
    add(x, y, z, name) {
      if (world.inside(x, y, z) && world.get(x, y, z) === 0) world.set(x, y, z, id(name));
    },
    get(x, y, z) {
      const v = world.get(x, y, z);
      return v === 0 ? null : BLOCK_NAMES[v];
    },
    clear(x0, y0, z0, x1, y1, z1) {
      kit.fill(x0, y0, z0, x1, y1, z1, 'air');
    },
    // Inclusive on both ends.
    fill(x0, y0, z0, x1, y1, z1, name) {
      const v = id(name);
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
        for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++)
          for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) world.set(x, y, z, v);
    },
    // Four walls, no floor or ceiling.
    walls(x0, y0, z0, x1, y1, z1, name) {
      const v = id(name);
      for (let y = y0; y <= y1; y++)
        for (let z = z0; z <= z1; z++)
          for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || z === z0 || z === z1) world.set(x, y, z, v);
    },
    // A vertical cylinder. cx, cz may end in .5 to sit on a block edge. hollow keeps only the shell.
    cyl(cx, cz, y0, y1, r, name, { hollow = false } = {}) {
      const v = id(name);
      const R = Math.ceil(r) + 1;
      for (let y = y0; y <= y1; y++)
        for (let z = Math.floor(cz) - R; z <= Math.floor(cz) + R; z++)
          for (let x = Math.floor(cx) - R; x <= Math.floor(cx) + R; x++) {
            const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
            if (d < r && (!hollow || d >= r - 1.2)) world.set(x, y, z, v);
          }
    },
    // A ball or ellipsoid. ry defaults to r. add: only fill empty cells (good for tree crowns).
    blob(cx, cy, cz, r, name, { ry = r, add = false } = {}) {
      const v = id(name);
      const R = Math.ceil(Math.max(r, ry)) + 1;
      for (let y = Math.floor(cy) - R; y <= Math.floor(cy) + R; y++)
        for (let z = Math.floor(cz) - R; z <= Math.floor(cz) + R; z++)
          for (let x = Math.floor(cx) - R; x <= Math.floor(cx) + R; x++) {
            const q = ((x + 0.5 - cx) / r) ** 2 + ((y + 0.5 - cy) / ry) ** 2 + ((z + 0.5 - cz) / r) ** 2;
            if (q < 1 && world.inside(x, y, z) && (!add || world.get(x, y, z) === 0)) world.set(x, y, z, v);
          }
    },
    // A straight run of blocks between two points.
    line(x0, y0, z0, x1, y1, z1, name) {
      const v = id(name);
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), 1);
      for (let i = 0; i <= n; i++) world.set(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), Math.round(z0 + ((z1 - z0) * i) / n), v);
    },
    // A free box, for things thinner than a block (rails, frames, ropes, signs). Coordinates may be fractions.
    detail(x0, y0, z0, x1, y1, z1, color, opts = {}) {
      if (!PALETTE[color]) throw new Error(`unknown colour "${color}"`);
      details.push([Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), color, opts]);
    },
    // A tiny cube that sways in the wind (flower heads, grass blades, reeds). Sizes in blocks.
    bit(x, y, z, sx, sy, sz, color, sway = 1) {
      if (!PALETTE[color]) throw new Error(`unknown colour "${color}"`);
      bits.push({ x, y, z, sx, sy, sz, color, sway });
    },
    // Light without a block (0..15), and a ready-made lantern: a glowing cube under a small cap.
    light(x, y, z, level = 13) {
      world.addLight(x, y, z, level);
    },
    lantern(x, y, z) {
      kit.detail(x - 0.4, y - 0.45, z - 0.4, x + 0.4, y + 0.45, z + 0.4, 'lantern', { emissive: 1 });
      kit.detail(x - 0.5, y + 0.45, z - 0.5, x + 0.5, y + 0.65, z + 0.5, 'iron');
      world.addLight(x, y, z, 13);
      glows.push([x, y, z]);
      kit.count('lanterns');
    },
    anchor(name, x, y, z) {
      anchors[name] = [x, y, z];
    },
    count(name, n = 1) {
      inventory[name] = (inventory[name] || 0) + n;
    },
  };
  return kit;
}
