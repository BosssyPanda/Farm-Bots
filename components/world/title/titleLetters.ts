/**
 * The title's wooden block letters, made of the game's own blocks (grid.mjs palette) with the game's mesher: cream faces
 * with a dark plank rim and a bright top edge, a timber body, and small life on them (vines, flower tufts, 2 birds, 2 hanging
 * lanterns). The look is the founder-approved "Golden evening" title picture (22 Dec 2026). Loaded with the live scene only.
 */
import type { BufferGeometry } from "three";
import { B, VoxelWorld } from "@/components/world/blocky/grid.mjs";
import { mulberry32 } from "@/components/world/blocky/shared/util.mjs";
import { meshWorld } from "@/components/world/blocky/voxels.mjs";

/** A glyph is 3 pixels wide and 5 tall; the A has a pointed top so it never reads as a struck H. */
const FONT: Readonly<Record<string, readonly string[]>> = {
  A: [".#.", "#.#", "###", "#.#", "#.#"],
  E: ["###", "#..", "###", "#..", "###"],
  T: ["###", ".#.", ".#.", ".#.", ".#."],
  H: ["#.#", "#.#", "###", "#.#", "#.#"],
  R: ["###", "#.#", "##.", "#.#", "#.#"],
  S: ["###", "#..", "###", "..#", "###"],
  C: ["###", "#..", "#..", "#..", "###"],
  I: ["###", ".#.", ".#.", ".#.", "###"],
  P: ["###", "#.#", "###", "#..", "#.."],
};

export const TITLE_NAME = "AETHERSCRIPT";
/** The letters' blocks per glyph pixel and their depth in glyph pixels. */
export const LETTER_PX = 3;
const DEPTH = 3;

/** Block names of the approved look (grid.mjs PALETTE). */
const STYLE = { front: "cream", rim: "plank_dark", top: "hat", body: "timber", mid: "plank_dark" } as const;

export interface LetterBuild {
  readonly geometry: BufferGeometry;
  /** Width and height in blocks. */
  readonly w: number;
  readonly h: number;
  readonly d: number;
}

function box(world: VoxelWorld, x0: number, y0: number, z0: number, sx: number, sy: number, sz: number, name: string): void {
  const id = B[name];
  if (id === undefined) throw new RangeError(`block "${name}" is not in the palette`);
  for (let x = 0; x < sx; x += 1) for (let y = 0; y < sy; y += 1) for (let z = 0; z < sz; z += 1) world.set(x0 + x, y0 + y, z0 + z, id);
}

function put(world: VoxelWorld, x: number, y: number, z: number, name: string): void {
  const id = B[name];
  if (id === undefined) throw new RangeError(`block "${name}" is not in the palette`);
  world.set(x, y, z, id);
}

/** A chunky bird about 3 m long; `flip` -1 faces left. */
function bird(world: VoxelWorld, x: number, y: number, z: number, flip: 1 | -1, red: boolean): void {
  const body = red ? "flower_red" : "cloth_blue";
  const at = (cx: number, cy: number, cz: number, name: string): void => box(world, x + cx * 2 * flip - (flip < 0 ? 1 : 0), y + cy * 2, z + cz * 2, 2, 2, 2, name);
  at(0, 0, 0, body);
  at(1, 0, 0, body);
  at(2, 1, 0, body);
  at(3, 1, 0, "hat");
  at(-1, 0, 0, "iron");
  put(world, x + flip * 3, y + 3, z + 4, "ink");
  put(world, x + flip, y + 3, z + 1, "white");
  put(world, x + flip + 1, y + 3, z + 1, "white");
}

/** A lantern hanging below y, about 2 m high. */
function lantern(world: VoxelWorld, x: number, y: number, z: number): void {
  box(world, x, y - 6, z, 1, 6, 1, "rope");
  box(world, x - 2, y - 8, z - 2, 5, 1, 5, "timber");
  box(world, x - 2, y - 14, z - 2, 5, 6, 5, "lantern");
  box(world, x - 2, y - 15, z - 2, 5, 1, 5, "timber");
  box(world, x, y - 18, z, 1, 3, 1, "cloth_red");
}

function vine(world: VoxelWorld, x: number, y: number, z: number, len: number, flip: number): void {
  for (let q = 0; q < len; q += 1) put(world, x, y - q, z, (q + flip) % 3 === 0 ? "leaf_light" : "leaf");
  if (len > 2) put(world, x + 1, y - len + 1, z, "leaf_dark");
  if (len > 3) put(world, x - 1, y - 1, z, "leaf_light");
}

const FLOWERS = ["flower_yellow", "flower_red", "flower_cream", "flower_pink"] as const;

function flowerTuft(world: VoxelWorld, x: number, y: number, z: number, rnd: () => number): void {
  put(world, x, y, z, "stem");
  put(world, x, y + 1, z, FLOWERS[Math.floor(rnd() * FLOWERS.length)] ?? "flower_yellow");
  if (rnd() < 0.7) put(world, x + 1, y, z, "leaf_light");
}

/** One letter as a geometry in blocks, origin at the bottom centre of its footprint. */
export function buildLetter(ch: string, index: number): LetterBuild {
  const rows = FONT[ch];
  if (rows === undefined) throw new RangeError(`the title font has no "${ch}"`);
  const px = LETTER_PX;
  const w = 3 * px;
  const h = 5 * px;
  const d = DEPTH * px;
  const world = new VoxelWorld([-4, -22, -2], [w + 4, h + 10, d + 3]);
  const rnd = mulberry32(900 + index * 31);
  const on = (i: number, j: number): boolean => i >= 0 && i < 3 && j >= 0 && j < 5 && rows[4 - j]?.[i] === "#";
  const inGlyph = (x: number, y: number): boolean => (x < 0 || y < 0 || x >= w || y >= h ? false : on(Math.floor(x / px), Math.floor(y / px)));
  for (let x = 0; x < w; x += 1) {
    for (let y = 0; y < h; y += 1) {
      if (!inGlyph(x, y)) continue;
      const top = !inGlyph(x, y + 1);
      const edge = top || !inGlyph(x - 1, y) || !inGlyph(x + 1, y) || !inGlyph(x, y - 1);
      for (let z = 0; z < d; z += 1) {
        let name: string = STYLE.body;
        if (z === d - 1) name = top ? STYLE.top : edge ? STYLE.rim : STYLE.front;
        else if (z === d - 2) name = STYLE.mid;
        put(world, x, y, z, name);
      }
    }
  }
  const topCols: Array<[number, number]> = [];
  const botCols: Array<[number, number]> = [];
  for (let i = 0; i < 3; i += 1) {
    for (let j = 0; j < 5; j += 1) {
      if (!on(i, j)) continue;
      if (!on(i, j + 1)) topCols.push([i, j]);
      if (!on(i, j - 1)) botCols.push([i, j]);
    }
  }
  botCols.forEach(([i, j], n) => {
    if ((index + n) % 3 === 0) vine(world, i * px + Math.floor(px / 2), j * px - 1, d, 3 + ((index + n) % 3), index);
  });
  topCols.forEach(([i, j], n) => {
    if ((index * 2 + n) % 4 === 1) flowerTuft(world, i * px + 1 + (n % 2), (j + 1) * px, 1 + (n % 2) * (d - 3), rnd);
  });
  if (ch === "H") bird(world, 1, h, 2, 1, false);
  if (ch === "P") bird(world, w - 4, h, 3, -1, true);
  if (index === 1) lantern(world, 2 * px + 1, 0, 3);
  if (ch === "I") lantern(world, px + 1, 0, 3);
  const geometry = meshWorld(world).solid.build();
  geometry.translate(-w / 2, 0, -d / 2);
  return { geometry, w, h, d };
}
