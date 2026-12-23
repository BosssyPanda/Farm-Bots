// The markers on the skill tree, one shape for each state of a topic, as block geometry centred on the marker's own centre (units: blocks,
// a marker faces +z; the scene turns each toward its camera). Plain colours only, emissive where it must glow.
//   blossom  a pink-white flower with a glowing heart (passed)       apple    a golden apple on a stem (mastered)
//   next     a green bud in a ring of light that breathes (next)     bud      a small green bud (not yet)
//   woodBud  a tiny bud of bare wood (a closed island)               ring     the breathing ring around the next bud
import { GeoBuilder, paletteColor } from '../voxels-core.mjs';

// sRGB hex to the mesher's linear colour.
const LIN = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const hex = (h) => [LIN(((h >> 16) & 255) / 255), LIN(((h >> 8) & 255) / 255), LIN((h & 255) / 255)];

// A flower that faces the camera: a glowing white-gold heart, a ring of stronger pink round it, and 12 petals of light pink outside.
// The petals glow a little (emissive 0.4) so they stay pink and bright in the shadow of the branch.
const PETALS = [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 1], [-2, -1], [1, 2], [-1, -2], [2, -1], [-2, 1], [-1, 2], [1, -2]];
const RING = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

function blossom() {
  const b = new GeoBuilder();
  const glow = { emissive: 0.45, warm: 1 };
  PETALS.forEach(([x, y], i) => b.box(x - 0.5, y - 0.5, -0.32, x + 0.5, y + 0.5, 0.32, hex(i % 2 ? 0xffb3cf : 0xffc4da), glow));
  RING.forEach(([x, y], i) => b.box(x - 0.5, y - 0.5, -0.45, x + 0.5, y + 0.5, 0.45, hex(i % 2 ? 0xf0558d : 0xf56f9f), glow));
  b.box(-0.62, -0.62, -0.5, 0.62, 0.62, 0.75, hex(0xfff3c4), { emissive: 1.5, warm: 1 });
  b.box(-0.34, -0.34, 0.75, 0.34, 0.34, 0.9, hex(0xffdf7a), { emissive: 1.8, warm: 1 });
  b.box(-0.45, -0.45, -0.7, 0.45, 0.45, -0.5, hex(0xfff3c4), { emissive: 1.2, warm: 1 });
  return b.toArrays();
}

// A rounder block apple: a 3 x 3 body with its corners cut, bright warm gold lower, lighter above, one highlight, a brown stem, one leaf.
function apple() {
  const b = new GeoBuilder();
  const lo = hex(0xffc21f);
  const hi = hex(0xffdc4d);
  const glow = { emissive: 0.3, warm: 1 };
  b.box(-1.5, -1, -1.5, 1.5, 0, 1.5, lo, glow);
  b.box(-1.5, 0, -1.5, 1.5, 1, 1.5, hi, glow);
  b.box(-1, -1.5, -1, 1, -1, 1, lo, glow);
  b.box(-1, 1, -1, 1, 1.5, 1, hi, glow);
  b.box(-1.1, 0.1, 1.5, -0.35, 0.95, 1.64, hex(0xfff6c8), { emissive: 1.4, warm: 1 });
  b.box(-0.18, 1.3, -0.18, 0.18, 2.2, 0.18, hex(0x7a4e2c));
  b.box(0.18, 1.7, -0.2, 1.2, 2.1, 0.2, hex(0x5e9440));
  return b.toArrays();
}

function next() {
  const b = new GeoBuilder();
  b.box(-1, -1, -1, 1, 1, 1, paletteColor('leaf_light'));
  b.box(-0.5, 1, -0.5, 0.5, 1.8, 0.5, paletteColor('leaf'));
  b.box(-0.35, -0.35, 1, 0.35, 0.35, 1.2, paletteColor('lantern'), { emissive: 1, warm: 1 });
  return b.toArrays();
}

// A square ring of light, thin, that the scene scales up and down.
function ring() {
  const b = new GeoBuilder();
  const R = 2.5;
  const t = 0.34;
  const o = { emissive: 1, warm: 1 };
  const c = paletteColor('lantern');
  b.box(-R, R - t, -0.2, R, R, 0.2, c, o);
  b.box(-R, -R, -0.2, R, -R + t, 0.2, c, o);
  b.box(-R, -R + t, -0.2, -R + t, R - t, 0.2, c, o);
  b.box(R - t, -R + t, -0.2, R, R - t, 0.2, c, o);
  return b.toArrays();
}

function bud() {
  const b = new GeoBuilder();
  b.box(-0.85, -0.6, -0.6, 0.85, 0.6, 0.6, paletteColor('leaf_light'));
  b.box(-0.45, 0.6, -0.45, 0.45, 1.3, 0.45, paletteColor('leaf'));
  b.box(-0.3, -0.3, 0.6, 0.3, 0.3, 0.72, paletteColor('leaf_light'), { emissive: 0.5 });
  return b.toArrays();
}

function woodBud() {
  const b = new GeoBuilder();
  b.box(-0.55, -0.55, -0.55, 0.55, 0.55, 0.55, paletteColor('plank_dark'));
  b.box(-0.3, 0.55, -0.3, 0.3, 1.1, 0.3, paletteColor('leaf_dark'));
  return b.toArrays();
}

export function markerArrays() {
  return { blossom: blossom(), apple: apple(), next: next(), ring: ring(), bud: bud(), woodBud: woodBud() };
}
