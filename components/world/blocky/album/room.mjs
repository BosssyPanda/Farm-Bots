// The inside of Home Farm's barn for the album, built in the game's own plain-colour blocks (metres, floor at y = 0, the camera looks
// toward -z): a back wall of planks and beams in several browns, the big red door half open at the left with the evening behind it,
// hay in the loft, tools on the wall, a lantern on a hook, and the rack the 5 pages stand on. Two meshes: the room (merged) and
// the sky seen through the door (emissive). Heights go up to 9 m because the rack is tall: the camera glides from page to page.
import { GeoBuilder, paletteColor } from '../voxels-core.mjs';

const LIN = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const hex = (n) => [LIN(((n >> 16) & 255) / 255), LIN(((n >> 8) & 255) / 255), LIN((n & 255) / 255)];
const rnd = (() => {
  let s = 20261223;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
})();
const BROWNS = [0x8a6a52, 0x7d5d46, 0x70523d, 0x84644c];
const brown = () => hex(BROWNS[Math.floor(rnd() * BROWNS.length)]);

/** Rack geometry shared with the scene: width, depth and the posts. */
export const RACK = { half: 2.85, depth: 0.6, z: 0.1, top: 24.6 };
/** The door in the back wall: x range and height. */
export const DOOR = { x0: -6.6, x1: -3.4, h: 4.6 };
export const WALL_Z = -1.0;

export function buildRoom() {
  const b = new GeoBuilder();
  const box = (x0, y0, z0, x1, y1, z1, c, o) => b.box(x0, y0, z0, x1, y1, z1, c, o);
  // ---- floor: long planks with gaps, a few hay straws
  for (let x = -12; x < 12; x += 0.34) box(x, -0.12, -1.4, x + 0.32, 0, 7, hex([0x70523d, 0x7d5d46, 0x70523d, 0x84644c][Math.floor(rnd() * 4)]));
  for (let k = 0; k < 40; k++) {
    const x = -8 + rnd() * 16;
    const z = 0.8 + rnd() * 4.5;
    box(x, 0, z, x + 0.3 + rnd() * 0.3, 0.025, z + 0.03, hex(0xd8a84e));
  }
  // ---- back wall: vertical boards, each its own brown, with the door opening left out
  for (let x = -12; x < 12; x += 0.26) {
    const c = brown();
    const inDoor = x + 0.26 > DOOR.x0 && x < DOOR.x1;
    if (inDoor) {
      box(x, DOOR.h, WALL_Z - 0.12, x + 0.25, 27, WALL_Z, c);
    } else {
      box(x, 0, WALL_Z - 0.12, x + 0.25, 27, WALL_Z, c);
    }
  }
  // door frame
  box(DOOR.x0 - 0.22, 0, WALL_Z - 0.2, DOOR.x0, DOOR.h + 0.22, WALL_Z + 0.1, hex(0x4a3323));
  box(DOOR.x1, 0, WALL_Z - 0.2, DOOR.x1 + 0.22, DOOR.h + 0.22, WALL_Z + 0.1, hex(0x4a3323));
  box(DOOR.x0 - 0.22, DOOR.h, WALL_Z - 0.2, DOOR.x1 + 0.22, DOOR.h + 0.22, WALL_Z + 0.1, hex(0x4a3323));
  // ---- beams: posts at the rack's sides, cross beams, roof rafters
  for (const x of [-9.5, -3.2, 3.3, 9.5]) box(x - 0.16, 0, WALL_Z, x + 0.16, 10.8, WALL_Z + 0.34, hex(0x4a3323));
  for (const y of [3.0, 6.4, 9.9, 13.6, 17.0, 20.5, 24.0]) box(-12, y, WALL_Z, 12, y + 0.26, WALL_Z + 0.3, hex(0x4a3323));
  for (let i = 0; i < 7; i++) {
    const x = -9 + i * 3;
    box(x - 0.1, 26.1, WALL_Z + 0.2, x + 0.1, 27.2, 4.5, hex(0x5c4030));
  }
  // ---- the big red door, half open at an angle: two leaves with white X braces
  const leaf = (x0, x1, z1, tilt) => {
    const steps = 14;
    for (let s = 0; s < steps; s++) {
      const t0 = s / steps;
      const xa = x0 + (x1 - x0) * t0;
      const xb = x0 + (x1 - x0) * (t0 + 1 / steps);
      const za = WALL_Z + 0.1 + (z1 - WALL_Z) * tilt * t0;
      box(xa, 0, za, xb, DOOR.h - 0.1, za + 0.14, hex(s % 2 ? 0xb4483a : 0xa64034));
    }
    box(x0, 0.2, WALL_Z + 0.1, x1, 0.4, z1 + 0.28, hex(0xf1e3c6));
    box(x0, DOOR.h - 0.6, WALL_Z + 0.1, x1, DOOR.h - 0.4, z1 + 0.28, hex(0xf1e3c6));
  };
  leaf(DOOR.x0 + 0.1, DOOR.x0 + 1.5, WALL_Z + 1.9, 1);
  // a stone sill, a bucket and a pitchfork beside the door
  box(DOOR.x0, 0, WALL_Z - 0.5, DOOR.x1, 0.12, WALL_Z + 0.3, hex(0x8a7f73));
  box(-3.1, 0, 0.9, -2.75, 0.4, 1.25, hex(0x7e868c));
  box(-3.06, 0.4, 0.94, -2.79, 0.46, 1.21, hex(0x3a3d42));
  // ---- tools on the wall, right of the rack
  const tool = (x, hang) => {
    box(x - 0.04, 1.0, WALL_Z + 0.34, x + 0.04, 3.6, WALL_Z + 0.42, hex(0xb88a55));
    for (const dx of hang) box(x + dx - 0.04, 3.6, WALL_Z + 0.34, x + dx + 0.04, 4.2, WALL_Z + 0.42, hex(0x9aa1a8));
    box(x - 0.1, 0.9, WALL_Z + 0.34, x + 0.1, 1.05, WALL_Z + 0.42, hex(0x6b4a2f));
  };
  tool(4.9, [-0.2, -0.07, 0.07, 0.2]);
  box(5.6 - 0.04, 1.2, WALL_Z + 0.34, 5.6 + 0.04, 3.4, WALL_Z + 0.42, hex(0xb88a55));
  box(5.38, 3.4, WALL_Z + 0.34, 5.82, 3.9, WALL_Z + 0.42, hex(0x9aa1a8));
  box(6.3 - 0.04, 1.4, WALL_Z + 0.34, 6.3 + 0.04, 3.2, WALL_Z + 0.42, hex(0xb88a55));
  box(6.0, 3.2, WALL_Z + 0.34, 6.6, 3.34, WALL_Z + 0.42, hex(0x6b4a2f));
  for (let i = 0; i < 5; i++) box(6.0 + i * 0.14, 3.34, WALL_Z + 0.34, 6.06 + i * 0.14, 3.7, WALL_Z + 0.42, hex(0x3a3d42));
  // a coil of rope and a horseshoe
  box(7.2, 1.6, WALL_Z + 0.34, 7.8, 2.2, WALL_Z + 0.46, hex(0xb89a6a));
  box(7.35, 1.75, WALL_Z + 0.44, 7.65, 2.05, WALL_Z + 0.5, hex(0x6b4a2f));
  // ---- the loft: a floor of planks high on the right with hay bales and loose hay
  box(3.9, 6.4, WALL_Z, 12, 6.62, 3.2, hex(0x6b4a2f));
  const bale = (x, y, z, w, h, d) => {
    box(x, y, z, x + w, y + h, z + d, hex(rnd() > 0.5 ? 0xd2a047 : 0xc89a40));
    box(x + w * 0.2, y, z - 0.01, x + w * 0.2 + 0.05, y + h, z + d + 0.01, hex(0x9a7a45));
    box(x + w * 0.75, y, z - 0.01, x + w * 0.75 + 0.05, y + h, z + d + 0.01, hex(0x9a7a45));
  };
  bale(4.4, 6.62, 0.0, 1.2, 0.8, 0.7); bale(5.7, 6.62, 0.1, 1.2, 0.8, 0.7); bale(7.0, 6.62, -0.1, 1.2, 0.8, 0.8); bale(4.9, 7.42, 0.0, 1.2, 0.8, 0.7); bale(6.3, 7.42, 0.05, 1.2, 0.8, 0.7); bale(5.6, 8.22, 0.0, 1.2, 0.8, 0.7);
  bale(8.6, 6.62, 0.2, 1.3, 0.9, 0.8); bale(9.3, 7.52, 0.1, 1.2, 0.8, 0.8);
  // and 2 bales on the floor at the right, with a straw fork leaning on them
  bale(4.4, 0, 1.0, 1.3, 0.9, 0.8); bale(5.8, 0, 1.1, 1.3, 0.9, 0.8); bale(5.0, 0.9, 1.05, 1.3, 0.9, 0.8);
  box(6.6, 0, 1.2, 6.68, 1.9, 1.28, hex(0xb88a55));
  // ---- the lantern on a hook from the beam, beside the rack
  box(-4.3, 5.9, WALL_Z + 0.3, -4.2, 6.4, WALL_Z + 0.4, hex(0x3a3d42));
  box(-4.3, 5.82, WALL_Z + 0.3, -3.5, 5.9, WALL_Z + 0.4, hex(0x3a3d42));
  box(-3.6, 5.2, WALL_Z + 0.32, -3.56, 5.82, WALL_Z + 0.36, hex(0x3a3d42));
  const lamp = { x: -3.58, y: 5.0, z: WALL_Z + 0.34 };
  box(lamp.x - 0.2, lamp.y - 0.3, lamp.z - 0.2, lamp.x + 0.2, lamp.y + 0.25, lamp.z + 0.2, paletteColor('lantern'), { emissive: 1, warm: 1 });
  box(lamp.x - 0.26, lamp.y + 0.25, lamp.z - 0.26, lamp.x + 0.26, lamp.y + 0.36, lamp.z + 0.26, hex(0x3a3d42));
  box(lamp.x - 0.26, lamp.y - 0.4, lamp.z - 0.26, lamp.x + 0.26, lamp.y - 0.3, lamp.z + 0.26, hex(0x3a3d42));
  // ---- the rack: 2 posts, a board for each row (the scene adds the boards it needs through `rackBoards`)
  const posts = { x0: -RACK.half - 0.12, x1: RACK.half + 0.12 };
  for (const x of [posts.x0, RACK.half - 0.02]) box(x, 0, RACK.z - RACK.depth / 2, x + 0.14, RACK.top, RACK.z + RACK.depth / 2, hex(0x95623a));
  return { arrays: b.toArrays(), lamp: [lamp.x, lamp.y, lamp.z] };
}

/** The boards of the rack: one for each y in `ys` (the top face of the board), as one mesh. */
export function buildBoards(ys) {
  const b = new GeoBuilder();
  for (const y of ys) {
    b.box(-RACK.half - 0.1, y - 0.09, RACK.z - RACK.depth / 2, RACK.half + 0.12, y, RACK.z + RACK.depth / 2, hex(0xb87b4a));
    b.box(-RACK.half - 0.1, y - 0.14, RACK.z + RACK.depth / 2 - 0.05, RACK.half + 0.12, y - 0.09, RACK.z + RACK.depth / 2, hex(0x95623a));
    b.box(-RACK.half - 0.1, y - 0.01, RACK.z - RACK.depth / 2, RACK.half + 0.12, y + 0.0, RACK.z - RACK.depth / 2 + 0.02, hex(0x7a5233));
  }
  return b.toArrays();
}
