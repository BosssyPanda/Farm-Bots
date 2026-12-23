// The markers on the skill tree, one shape for each state of a topic, as block geometry centred on the marker's own centre (units: blocks,
// a marker faces +z; the scene turns each toward its camera). Plain colours only, emissive where it must glow.
//   blossom  a pink-white flower with a glowing heart (passed)       apple    a golden apple on a stem (mastered)
//   next     a green bud in a ring of light that breathes (next)     bud      a small green bud (not yet)
//   woodBud  a tiny bud of bare wood (a closed island)               ring     the breathing ring around the next bud
import { GeoBuilder, paletteColor } from '../voxels-core.mjs';

const BLOSSOM = [
  [0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2], [2, 1], [-2, -1], [1, 2], [-1, -2],
];

const shade = (name, i) => paletteColor(name, i);

function blossom() {
  const b = new GeoBuilder();
  BLOSSOM.forEach(([x, y], i) => b.box(x - 0.5, y - 0.5, -0.5, x + 0.5, y + 0.5, 0.5, shade('blossom', i % 4)));
  b.box(-0.5, -0.5, -0.5, 0.5, 0.5, 0.5, paletteColor('blossom', 3));
  b.box(-0.62, -0.62, 0.45, 0.62, 0.62, 0.62, paletteColor('white'), { emissive: 1, warm: 1 });
  b.box(-0.5, -0.5, -0.62, 0.5, 0.5, -0.45, paletteColor('white'), { emissive: 1, warm: 1 });
  return b.toArrays();
}

function apple() {
  const b = new GeoBuilder();
  // 3 x 3 x 3 with the corners left off, a stem and a leaf
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        if (Math.abs(x) + Math.abs(y) + Math.abs(z) === 3) continue;
        b.box(x - 0.5, y - 0.5, z - 0.5, x + 0.5, y + 0.5, z + 0.5, shade('ginkgo_gold', (x + y + z + 9) % 3));
      }
    }
  }
  b.box(-0.18, 1.5, -0.18, 0.18, 2.5, 0.18, paletteColor('log'));
  b.box(0.18, 1.9, -0.2, 1.1, 2.3, 0.2, paletteColor('leaf'));
  for (const [x, y] of [[-0.9, 0.8], [0.4, -0.7], [0.9, 0.2]]) b.box(x - 0.2, y - 0.2, 1.5, x + 0.2, y + 0.2, 1.7, paletteColor('lantern'), { emissive: 1, warm: 1 });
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
  b.box(-0.7, -0.5, -0.5, 0.7, 0.5, 0.5, paletteColor('leaf_dark'));
  b.box(-0.35, 0.5, -0.35, 0.35, 1.05, 0.35, paletteColor('leaf'));
  return b.toArrays();
}

function woodBud() {
  const b = new GeoBuilder();
  b.box(-0.5, -0.5, -0.5, 0.5, 0.5, 0.5, paletteColor('plank_dark'));
  b.box(-0.25, 0.5, -0.25, 0.25, 0.9, 0.25, paletteColor('leaf_dark'));
  return b.toArrays();
}

export function markerArrays() {
  return { blossom: blossom(), apple: apple(), next: next(), ring: ring(), bud: bud(), woodBud: woodBud() };
}
