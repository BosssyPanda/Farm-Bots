// Ported as written from the founder-approved look sample (look-samples commit 17ecbbc, blocky/islands/observatory/buildings/stage.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The Observatory stage (island 09): the Data Board, the Forecast Field, the Gene Rack and the Crop Oracle, in the poses they have BEFORE
// a run. Everything is placed in ABSOLUTE blocks (the stage is fixed to the island: x -6..6 m, z 1..9 m is the field).
// 1 block = 0.5 m, +x east, +z south, y = 0 is the first course above the grass (the grass is the top of y = -1).
//
// buildStage(land, kit) returns { anchors, slots } and registers kit anchors (ABSOLUTE blocks):
//   FIELD    tiles 12 x 8 of 1 m (2 x 2 blocks): tile (i, j) covers cells x -12 + 2i .. -11 + 2i, z 2 + 2j .. 3 + 2j; tile (0, 0) is the NW tile.
//            Border 1 m of cobble (cells x -14..13, z 0..19 outside the tiles), fence on the border's outer line with a south gate at x -2..2 blocks.
//   BOARD    cells x -12..11, z -11..-10 (12 x 1 m, 1 m deep), plinth y 0, board y 1..8 (the top is 4.5 m). Front face z = -9 (blocks).
//            pegs: boardPeg(col 0..15, row 0..7) -> x = -11.5 + col, y = 1.5 + row (row 0 is the bottom), z = -9. Tree panel: x 4..11.
//   RODS     3 weight rods, 2 x 2 blocks at x 14..15, 17..18, 20..21, z -8..-7, up to 8 lit blocks; CONFUSION plinth x 23..24, z -8..-7, 4 columns.
//   RACK     8 jars along the south fence, cells z 21; x -11, -9, -7, -5 and 4, 6, 8, 10; each 1 x 1 x 4 blocks, halo above.
//   ORACLE   pedestal 4 x 4 blocks at x 7..10, z -7..-4 (metres 3.5..5.5, -3.5..-2.0), the crystal orb 2 blocks wide.
// anchors: stageCentre (0, 0, 10), board (0, 0, -10), oracle (9, 0, -5.5), jar0..7 (centre, y 0), gate (0, 0, 20), arrowTile(i,j) via tileCentre(i, j).
import { paveRect } from '../../../land.mjs';

const jarsX = [-11, -9, -7, -5, 4, 6, 8, 10];
export const tileCentre = (i, j) => [-12 + 2 * i + 1, 2 + 2 * j + 1]; // blocks, the corner point between the 4 cells of a tile
export const boardPeg = (col, row) => [-11.5 + col, 1.5 + row, -9];

// An arrow glyph lying on a tile: dir 'e' | 's' | 'w' | 'n'; colour one of violet_glow (bright Q), data_blue, indigo.
function arrow(kit, tx, tz, dir, colour, lift = 0) {
  const [cx, cz] = tileCentre(tx, tz);
  const y = lift;
  const e = colour === 'violet_glow' ? 1 : colour === 'data_blue' ? 0.45 : 0.2;
  const [dx, dz] = { e: [1, 0], s: [0, 1], w: [-1, 0], n: [0, -1] }[dir];
  const px = -dz; // perpendicular
  const pz = dx;
  const box = (a0, a1, w0, w1, h0, h1) => {
    // a: along the arrow, w: across it; arrow centre (cx, cz)
    const pts = [[a0, w0], [a1, w1]].map(([a, w]) => [cx + dx * a + px * w, cz + dz * a + pz * w]);
    kit.detail(Math.min(pts[0][0], pts[1][0]), y + h0, Math.min(pts[0][1], pts[1][1]), Math.max(pts[0][0], pts[1][0]), y + h1, Math.max(pts[0][1], pts[1][1]), colour, { emissive: e });
  };
  box(-0.7, 0.2, -0.15, 0.15, 0, 0.14); // shaft
  box(0.2, 0.45, -0.55, 0.55, 0, 0.14); // head, wide part
  box(0.45, 0.7, -0.3, 0.3, 0, 0.14); // head, tip
}

export function buildStage(land, kit, opts = {}) {
  const A = {};
  // ------------------------------------------------------------ the field: tiles, pits, border, fence
  paveRect(land, -14, 0, 13, 19, 'cobble_cream'); // the border, 1 m of cream (the tiles go on top of its middle)
  const pits = new Set(['3,2', '7,5', '9,1']);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 12; i++) {
    const [cx, cz] = tileCentre(i, j);
    const colour = (i + j) % 2 ? 'dirt' : 'soil';
    for (const [x, z] of [[cx - 1, cz - 1], [cx, cz - 1], [cx - 1, cz], [cx, cz]]) {
      if (pits.has(`${i},${j}`)) {
        kit.set(x, -1, z, 'water');
        kit.set(x, -2, z, 'cobble');
      } else land.setTop(x, z, colour);
    }
  }
  // a darker rim round every pit so it reads as a hole
  for (const key of pits) {
    const [i, j] = key.split(',').map(Number);
    const [cx, cz] = tileCentre(i, j);
    for (let x = cx - 2; x <= cx + 1; x++) for (let z = cz - 2; z <= cz + 1; z++) {
      if (x >= cx - 1 && x <= cx && z >= cz - 1 && z <= cz) continue;
      if (land.topName(x, z) === 'soil' || land.topName(x, z) === 'dirt') land.setTop(x, z, 'rock');
    }
  }
  // fence: posts every 3 blocks, two rails, on the outer line of the border; the gate is on the south side at x -2..2 blocks
  const post = (x, z, tall = false) => {
    kit.detail(x - 0.22, 0, z - 0.22, x + 0.22, tall ? 3.1 : 2.2, z + 0.22, 'indigo');
    kit.detail(x - 0.3, tall ? 3.1 : 2.2, z - 0.3, x + 0.3, tall ? 3.4 : 2.45, z + 0.3, tall ? 'starlight' : 'dome_white', tall ? { emissive: 0.5 } : {});
  };
  const rail = (x0, z0, x1, z1) => {
    for (const y of [0.8, 1.5]) kit.detail(Math.min(x0, x1) - (x0 === x1 ? 0.1 : 0), y, Math.min(z0, z1) - (z0 === z1 ? 0.1 : 0), Math.max(x0, x1) + (x0 === x1 ? 0.1 : 0), y + 0.25, Math.max(z0, z1) + (z0 === z1 ? 0.1 : 0), 'metal');
  };
  const run = (x0, z0, x1, z1, gate = null) => {
    const alongX = z0 === z1;
    const a = alongX ? Math.min(x0, x1) : Math.min(z0, z1);
    const b = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
    const stops = [];
    for (let p = a; p < b - 0.5; p += 3) stops.push(p);
    stops.push(b);
    const gstops = gate ? [gate[0], gate[1]] : [];
    const list = gate ? stops.filter((p) => p < gate[0] - 1 || p > gate[1] + 1).concat(gstops).sort((p, q) => p - q) : stops;
    for (const p of list) {
      const tall = gate && gstops.includes(p);
      if (alongX) post(p, z0, tall); else post(x0, p, tall);
    }
    for (let k = 0; k + 1 < list.length; k++) {
      if (gate && list[k] === gate[0] && list[k + 1] === gate[1]) continue;
      // split rails into pieces <= 3 so nothing sorts under its neighbour
      if (alongX) rail(list[k], z0, list[k + 1], z0); else rail(x0, list[k], x0, list[k + 1]);
    }
  };
  run(-14, 0, 14, 0);
  run(-14, 20, 14, 20, [-2, 2]);
  run(-14, 0, -14, 20);
  run(14, 0, 14, 20);
  // gate leaf lights: two lanterns on the tall posts
  kit.lantern(-2, 4.3, 20.3);
  kit.lantern(2, 4.3, 20.3);
  A.gate = [0, 0, 20];
  // four teal pylons (2 m) just outside the fence corners: the field's four corners read from far away
  for (const [px, pz] of [[-15.1, -1.1], [14.5, -1.1], [-15.1, 20.5], [14.5, 20.5]]) {
    kit.detail(px, 0, pz, px + 0.6, 4, pz + 0.6, 'aurora', { emissive: 0.8 });
    kit.detail(px - 0.1, 4, pz - 0.1, px + 0.7, 4.3, pz + 0.7, 'starlight', { emissive: 0.9 });
  }

  // ------------------------------------------------------------ Forecast Field: policy arrows, pumpkin goal, 3 x 3 frame slot
  const path = [[0, 0, 'e', 'violet_glow'], [1, 0, 'e', 'violet_glow'], [2, 0, 's', 'violet_glow'], [2, 1, 'e', 'data_blue'], [3, 1, 'e', 'violet_glow'], [4, 1, 'e', 'violet_glow'], [5, 1, 's', 'data_blue'], [5, 2, 'e', 'violet_glow'], [6, 2, 'e', 'violet_glow'], [7, 2, 'e', 'violet_glow'], [8, 2, 'e', 'data_blue'], [9, 2, 'e', 'violet_glow'], [10, 2, 'e', 'violet_glow'], [0, 3, 'n', 'indigo'], [1, 4, 'e', 'indigo'], [4, 4, 'n', 'data_blue'], [6, 5, 'w', 'indigo'], [3, 6, 'e', 'data_blue']];
  for (const [i, j, d, c] of path) arrow(kit, i, j, d, c);
  {
    const [gx, gz] = tileCentre(11, 2);
    // the goal: a ripe pumpkin on a pale tile, with a ring of starlight studs
    kit.fill(gx - 1, -1, gz - 1, gx, -1, gz, 'cream');
    kit.detail(gx - 0.8, 0, gz - 0.8, gx + 0.8, 1.2, gz + 0.8, 'pumpkin');
    kit.detail(gx - 0.5, 1.2, gz - 0.5, gx + 0.5, 1.55, gz + 0.5, 'pumpkin');
    kit.detail(gx - 0.12, 1.55, gz - 0.12, gx + 0.12, 2.1, gz + 0.12, 'stem');
    kit.detail(gx + 0.05, 1.7, gz - 0.2, gx + 0.65, 1.9, gz + 0.1, 'leaf');
    kit.anchor('goalTile', gx, 0, gz);
  }
  A.bossy = [...tileCentre(0, 0)];

  // ------------------------------------------------------------ the Data Board
  kit.fill(-12, 0, -11, 11, 0, -10, 'stone');
  kit.fill(-12, 1, -11, 11, 8, -10, 'board_indigo');
  // a cream frame round the board's face, so it parts from the shed roof beside it
  kit.detail(-12.0, 8.5, -9.08, 12.0, 8.7, -8.9, 'cream');
  kit.fill(-12, 0, -11, 11, 0, -11, 'pier_stone');
  kit.detail(-12.15, 8.7, -11.1, 11.15, 9.1, -8.8, 'indigo'); // the cap
  kit.detail(-12.35, 0.9, -11.1, -12, 9.1, -8.8, 'indigo'); // left post
  kit.detail(11, 0.9, -11.1, 11.35, 9.1, -8.8, 'indigo'); // right post
  // pegs 16 x 8, axes
  for (let col = 0; col < 16; col++) for (let row = 0; row < 8; row++) {
    const [px, py, pz] = boardPeg(col, row);
    kit.detail(px - 0.09, py - 0.09, pz, px + 0.09, py + 0.09, pz + 0.22, 'metal');
  }
  for (let k = 0; k < 8; k++) {
    kit.detail(-12.0, 1 + k, -9.02, -11.82, 2 + k, -8.9, 'cream'); // y axis
    kit.detail(-12 + k * 2, 1.0, -9.02, -10 + k * 2, 1.15, -8.9, 'cream'); // x axis in 2-block pieces
  }
  // 22 points + 1 query (class A wheat, B data_blue, C red) as one-block cubes seated on pegs
  const classA = [[2, 5], [3, 6], [3, 4], [4, 5], [2, 3], [4, 6], [5, 4], [3, 5]];
  const classB = [[10, 6], [11, 7], [12, 5], [11, 5], [13, 6], [10, 4], [12, 7]];
  const classC = [[6, 1], [7, 0], [8, 2], [7, 2], [5, 2], [9, 1], [6, 0]];
  const pointBox = (col, row, colour, e = 0.3) => {
    const [px, py, pz] = boardPeg(col, row);
    kit.detail(px - 0.42, py - 0.42, pz, px + 0.42, py + 0.42, pz + 0.62, colour, { emissive: e });
  };
  classA.forEach(([c, r]) => pointBox(c, r, 'wheat'));
  classB.forEach(([c, r]) => pointBox(c, r, 'data_blue'));
  classC.forEach(([c, r]) => pointBox(c, r, 'ramp_red'));
  pointBox(7, 4, 'starlight', 0.7);
  A.query = boardPeg(7, 4);
  // the tree panel: seven lantern nodes, six branches of aurora blocks, a pale frame
  kit.detail(3.85, 1.1, -9.05, 11.9, 1.25, -8.9, 'cream');
  kit.detail(3.85, 8.0, -9.05, 11.9, 8.15, -8.9, 'cream');
  kit.detail(3.85, 1.1, -9.05, 4.0, 8.15, -8.9, 'cream');
  const nodes = [[8, 7], [6, 4.5], [10, 4.5], [5, 2.2], [7, 2.2], [9, 2.2], [11, 2.2]];
  const edges = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]];
  for (const [a, b] of edges) {
    const [x0, y0] = nodes[a];
    const [x1, y1] = nodes[b];
    for (let s = 1; s <= 3; s++) {
      const t = s / 4;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      kit.detail(x - 0.2, y - 0.2, -9.02, x + 0.2, y + 0.2, -8.72, 'aurora', { emissive: 0.45 });
    }
  }
  for (const [x, y] of nodes) {
    kit.detail(x - 0.62, y - 0.62, -9.02, x + 0.62, y + 0.62, -8.78, 'iron');
    kit.detail(x - 0.46, y - 0.46, -8.8, x + 0.46, y + 0.46, -8.55, 'lantern', { emissive: 0.7 });
  }
  kit.anchor('boardScan', 0, 4.5, -8.8);
  A.board = [0, 0, -10];

  // ------------------------------------------------------------ 3 weight rods and the confusion plinth, under the board's east end
  const lit = [5, 3, 6];
  [14, 17, 20].forEach((x, r) => {
    kit.fill(x, 0, -8, x + 1, 0, -7, 'stone');
    for (const [cx, cz] of [[x, -8], [x + 1.75, -8], [x, -7.25], [x + 1.75, -7.25]]) kit.detail(cx + 0.05, 0.5, cz - 0.0, cx + 0.25, 8.4, cz + 0.25, 'iron');
    for (let k = 0; k < 8; k++) {
      const on = k < lit[r];
      kit.detail(x + 0.25, 0.5 + k, -7.75, x + 1.75, 1.4 + k, -7.25, on ? 'aurora' : 'board_navy', on ? { emissive: 0.45 } : {});
    }
    kit.detail(x - 0.15, 8.4, -8.15, x + 2.15, 8.65, -6.85, 'indigo');
  });
  kit.fill(23, 0, -8, 24, 0, -7, 'stone');
  [[23, -8, 4], [24, -8, 1], [23, -7, 2], [24, -7, 5]].forEach(([x, z, h], k) => {
    kit.detail(x + 0.1, 0.5, z + 0.1, x + 0.9, 0.5 + h, z + 0.9, ['violet_glow', 'data_blue', 'ramp_red', 'wheat'][k], { emissive: k === 0 ? 0.8 : 0.35 });
  });

  // ------------------------------------------------------------ the Crop Oracle (U-M14): a pedestal and a floating crystal orb
  kit.fill(7, 0, -7, 10, 0, -4, 'stone');
  kit.fill(8, 1, -6, 9, 1, -5, 'indigo');
  kit.fill(8, 2, -6, 9, 2, -5, 'stone');
  kit.detail(7.6, 0.8, -6.4, 9.4, 1.0, -4.6, 'brass'); // a brass ring is out of reach: the pedestal collar
  kit.detail(7.8, 3.7, -6.2, 10.2, 5.7, -3.8, 'crystal', { emissive: 0.7 });
  kit.detail(8.3, 5.9, -5.7, 9.7, 6.0, -4.3, 'starlight', { emissive: 0.6 });
  kit.anchor('oracle', 9, 0, -5);
  kit.anchor('oracleOrb', 9, 4.7, -5);
  // a real stalk (the truth) and a ghost stalk (the prediction) beside it
  kit.detail(6.55, 0, -4.7, 6.8, 3.0, -4.45, 'stem');
  kit.detail(6.2, 2.6, -4.8, 7.15, 3.4, -4.35, 'wheat');
  kit.detail(10.7, 0.0, -4.7, 10.9, 4.4, -4.5, 'violet_glow', { emissive: 0.45 });
  kit.detail(10.4, 3.9, -4.8, 11.2, 4.8, -4.4, 'violet_glow', { emissive: 0.45 });

  // ------------------------------------------------------------ Gene Rack: 8 jars with 4 lit/unlit bit blocks and a fitness halo
  const bits = [[1, 0, 1, 0], [0, 1, 1, 0], [1, 1, 1, 0], [0, 0, 0, 1], [1, 0, 0, 1], [0, 1, 1, 1], [1, 1, 0, 1], [0, 0, 1, 1]];
  const fitness = [1, 3, 0, 4, 2, 5, 1, 3];
  jarsX.forEach((x, n) => {
    const z = 21;
    kit.fill(x, 0, z, x, 0, z, 'stone');
    kit.detail(x + 0.1, 0.5, z + 0.1, x + 0.9, 4.5, z + 0.18, 'iron'); // back plate
    for (const cx of [x + 0.05, x + 0.85]) for (const cz of [z + 0.05, z + 0.8]) kit.detail(cx, 0.5, cz, cx + 0.1, 4.6, cz + 0.15, 'metal');
    bits[n].forEach((on, k) => kit.detail(x + 0.14, 0.58 + k, z + 0.2, x + 0.86, 1.4 + k, z + 0.78, on ? 'aurora' : 'board_navy', on ? { emissive: 0.8 } : {}));
    kit.detail(x - 0.02, 4.55, z, x + 1.02, 4.75, z + 1, 'dome_white');
    // halo: fitness 0..6 small violet blocks stacked above, spaced a little apart
    for (let h = 0; h < fitness[n]; h++) kit.detail(x + 0.3, 5.1 + h * 0.7, z + 0.3, x + 0.7, 5.5 + h * 0.7, z + 0.7, 'violet_glow', { emissive: 0.5 });
    kit.anchor(`jar${n}`, x + 0.5, 0, z + 0.5);
  });
  // a low bench-rail along the south of the rack and a nameplate-less cobble apron
  paveRect(land, -13, 21, 12, 22, 'cobble', { only: ['grass'] });

  A.stageCentre = [0, 0, 10];
  A.jars = jarsX.map((x) => [x + 0.5, 0, 21.5]);
  kit.anchor('stageCentre', 0, 0, 10);
  kit.count('stage');
  return { anchors: A, pits: [...pits] };
}
