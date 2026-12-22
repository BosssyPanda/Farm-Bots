// Ported from the founder-approved look sample (look-samples commit 59f111a, blocky/islands/hedge/buildings/topiaryTree.js), option B only. Changes: D0 (imports end in .mjs, shared/ one level up). To re-sync: copy the file again and re-apply the named changes.
// HEDGE MAZE, option B: the Fractal Topiary Tree (the landmark). A binary tree of 7 clipped silver-blue yew spheres on a wooden trunk and
// branches, three levels, each level branching in a plane 90 degrees from the last (root sphere; two level-1 spheres east and west;
// four level-2 spheres north and south of those), every level-2 sphere carrying a smaller bud on a short neck (the same shape again,
// smaller), the root and level-1 spheres cut with a spiral ribbon, an octagonal stone planter, six hanging lanterns and a lamp on
// every node.  One block = 0.5 m; +z south, +x east; y = 0 is the first course above the grass (the grass is y = -1).
// build(kit, at, opts): at = { x, z } is the block the footprint is centred on (the trunk stands on the cell corner at the centre).
// opts.parts === false leaves out the movable parts (the island plan does that). Colours: hedge_moon and leaf_moon (appended to PALETTE
// in grid.js by the stage helper), hedge_yew for the shaded undersides.
//
// MEASURED by blocky/islands/hedge/landmarkCheck.mjs buildings/topiaryTree.js: 18 x 14 blocks (9 x 7 m) wide (x -9..9, z -7..7), 24 blocks
// (12 m) tall, exactly. This is WIDER than the plan's 12 x 12 stand-in: the crown spreads 11.6 m east to west.
//
// STATIC: y0..1 octagonal planter (half-width 5.5 cells, stone, flagstone cap, flagstone apron step), soil inside, cream flowers, a south
//   gate step; trunk: 4 x 4 plank_dark flare y1, 4 x 4 plank y2..3, then 2 x 2 plank to the root sphere; branches 1 x 1 plank in stepped
//   lines (2 x 2 for the first fork); 7 spheres (clipped yew), traversal order = pre-order 0..6:
//     node0 root   centre (0, 7.6, 0)      r 3.6   spiral ribbon
//     node1 west   centre (-5.8, 13.8, 0)  r 3.0   spiral ribbon
//     node2 north  centre (-5.8, 19.1, -4.2) r 2.3 bands          (child of node1)
//     node3 south  centre (-5.8, 19.1, 4.2)  r 2.3 bands          (child of node1)
//     node4 east   centre (5.8, 13.8, 0)   r 3.0   spiral ribbon
//     node5 north  centre (5.8, 19.1, -4.2)  r 2.3 bands          (child of node4)
//     node6 south  centre (5.8, 19.1, 4.2)   r 2.3 bands          (child of node4)
//   plus a bud (r 1.2) on a one-block neck on top of each level-2 sphere; the highest point, y 24, is the top of those buds.
//   Lanterns (kit.lantern): 4 on planter posts, 6 hanging from the spheres = 10. Leaf bits (kit.bit) sway on the spheres (27).
//
// ANCHORS, ABSOLUTE block coordinates (kit.anchor); relative to at they are exactly the numbers below (add at.x, at.z):
//   node0..node6   the centre of each sphere (listed above)
//   lamp0..lamp6   the centre of each node's glowing lamp on its south side (node centre, z + 0.92 r)
//   treeTop        (5.8, 24, 4.2)   the highest point (top bud of node6)
//   trunkBase      (0, 2, 0)        the foot of the trunk on the soil
//   planterGate    (0, 2, 6)        where Bossy can step into the planter ring, south side
//   hang0..hang5   the six hanging lanterns (under node1, node4, node3, node6, node2, node5);  post0..post3 the four planter-post lanterns
//
// MOVABLE PARTS: TREE_PARTS = { height: 12, parts }, METRES, model origin = the centre of the footprint on the ground. Boxes
// [x0,y0,z0,x1,y1,z1,colour,emissive?] are relative to the part pivot; every edge on the 0.05 m lattice; no overlap inside a part (checked).
//   nodeLamp0..nodeLamp6  pivot = the lamp centre (metres) on the south side of each sphere: a brass cage round a 0.3 m core. The boxes
//                         given are the OFF pose (gold, not emissive); NODE_LAMP_ON has the same boxes with the core emissive.
// treeModel() returns a fresh deep copy of TREE_PARTS. NODES lists the spheres (id, centre, radius, parent) for the game's traversal.

import { helpers, drawParts } from '../landmarkKit.mjs';

// ---------------------------------------------------------------- nodes (blocks, relative to at)
export const NODES = [
  // tier 1 (the wide base, 3 spheres in a row), tier 2 (a 2 x 2 cluster), tier 3 (the crown ball, TOP below): a triangle seen from any side
  { id: 0, c: [0, 8, 0], r: 4.2, style: 'spiral', parent: null },
  { id: 1, c: [-6.2, 8.6, 0], r: 3.4, style: 'spiral', parent: 0 },
  { id: 2, c: [-3.6, 14.8, -2.7], r: 2.7, style: 'bands', parent: 1 },
  { id: 3, c: [-3.6, 14.8, 2.7], r: 2.7, style: 'bands', parent: 1 },
  { id: 4, c: [6.2, 8.6, 0], r: 3.4, style: 'spiral', parent: 0 },
  { id: 5, c: [3.6, 14.8, -2.7], r: 2.7, style: 'bands', parent: 4 },
  { id: 6, c: [3.6, 14.8, 2.7], r: 2.7, style: 'bands', parent: 4 },
];
// the crown ball (not a game node): the top tier, ringed by 8 lanterns
const TOP = { c: [0, 19.4, 0], r: 2.9 };

// ---------------------------------------------------------------- movable parts (metres)
const lampBoxes = (on) => [
  [-0.15, -0.15, -0.15, 0.15, 0.15, 0.15, on ? 'lantern' : 'hat_dark', on ? 1 : 0],
  [-0.2, -0.2, -0.2, 0.2, -0.15, 0.2, 'brass'],
  [-0.2, 0.15, -0.2, 0.2, 0.2, 0.2, 'brass'],
  [-0.2, -0.15, 0.15, -0.15, 0.15, 0.2, 'brass'],
  [0.15, -0.15, 0.15, 0.2, 0.15, 0.2, 'brass'],
  [-0.2, -0.15, -0.2, -0.15, 0.15, -0.15, 'brass'],
  [0.15, -0.15, -0.2, 0.2, 0.15, -0.15, 'brass'],
].map((b) => (b[7] ? b : b.slice(0, 7)));
const lampBoxesOn = () => lampBoxes(true);
const lampBoxesOff = () => lampBoxes(false);
export const NODE_LAMP_ON = lampBoxesOn();
const lampPos = (n) => [n.c[0] * 0.5, n.c[1] * 0.5, (n.c[2] + n.r * 0.92) * 0.5]; // metres, on the south side
export const TREE_PARTS = {
  height: 12,
  parts: Object.fromEntries(NODES.map((n) => [`nodeLamp${n.id}`, { pivot: lampPos(n), boxes: lampBoxesOff() }])),
};
export const treeModel = () => JSON.parse(JSON.stringify(TREE_PARTS));

// ---------------------------------------------------------------- the tree
export function build(kit, at, opts = {}) {
  const { F, S, D, L, A } = helpers(kit, at);
  const TAU = Math.PI * 2;

  // --- a clipped sphere, painted by a function of the height h (-1..1) and the angle a (0..TAU) round the vertical axis
  const sphere = (cx, cy, cz, r, paint) => {
    const R = Math.ceil(r) + 1;
    for (let y = Math.floor(cy) - R; y <= Math.floor(cy) + R; y++)
      for (let z = Math.floor(cz) - R; z <= Math.floor(cz) + R; z++)
        for (let x = Math.floor(cx) - R; x <= Math.floor(cx) + R; x++) {
          const dx = x + 0.5 - cx;
          const dy = y + 0.5 - cy;
          const dz = z + 0.5 - cz;
          if (dx * dx + dy * dy + dz * dz >= r * r) continue;
          let a = Math.atan2(dz, dx);
          if (a < 0) a += TAU;
          S(x, y, z, paint(dy / r, a, Math.hypot(dx, dz) / r));
        }
  };
  // Silver-blue hedges (hedge_moon, leaf_moon) with a deep yew underside: the moon's cool light lands on these.
  const spiral = (h, a) => {
    if (h > 0.84) return 'leaf_moon';
    const t = (((a / TAU) * 2 + h * 1.35) % 1 + 1) % 1;
    if (t < 0.4) return h < -0.3 ? 'hedge_moon' : 'leaf_moon';
    return h < -0.3 ? 'hedge_yew' : 'hedge_moon';
  };
  const bands = (h) => {
    if (h > 0.78) return 'leaf_moon';
    if (h > 0.3 && h < 0.52) return 'leaf_moon';
    if (h > -0.2) return 'hedge_moon';
    return 'hedge_yew';
  };
  const bud = (cx, cy, cz, r) => sphere(cx, cy, cz, r, (h) => (h > 0.5 ? 'leaf_moon' : h > -0.2 ? 'hedge_moon' : 'hedge_yew'));

  // --- the planter: a round stone ring, soil inside, a flagstone cap, four lantern posts
  const oct = (x, z) => {
    const dx = Math.abs(x + 0.5);
    const dz = Math.abs(z + 0.5);
    return Math.max(dx, dz, (dx + dz) / 1.4142);
  };
  const PR = 5.5;
  for (let z = -8; z <= 7; z++)
    for (let x = -8; x <= 7; x++) {
      const d = oct(x, z);
      if (d >= PR + 1) {
        if (d < PR + 2) S(x, 0, z, 'flagstone'); // the apron step round the planter
        continue;
      }
      if (d >= PR) {
        S(x, 0, z, 'stone');
        S(x, 1, z, 'stone');
      } else S(x, 0, z, 'soil');
    }
  for (let z = -8; z <= 7; z++)
    for (let x = -8; x <= 7; x++) if (oct(x, z) >= PR && oct(x, z) < PR + 1) D(x, 2, z, x + 1, 2.2, z + 1, 'flagstone');
  // a gate gap on the south side: two stone steps down into the planter
  for (const x of [-1, 0]) {
    S(x, 1, 5, 'air');
    S(x, 0, 5, 'flagstone');
    D(x, 1, 6, x + 1, 1.5, 7, 'flagstone');
  }
  // the posts, with lanterns
  const posts = [[-4.0, -4.6], [3.0, -4.6], [-4.0, 4.0], [3.0, 4.0]];
  posts.forEach(([px, pz], i) => {
    D(px - 0.2, 2.2, pz + 0.3, px + 0.2, 4.4, pz + 0.7, 'iron');
    D(px - 0.3, 4.4, pz + 0.2, px + 0.3, 4.5, pz + 0.8, 'iron');
    L(px, 5.0, pz + 0.5);
    kit.anchor(`post${i}`, at.x + px, 5.0, at.z + pz + 0.5);
  });
  // cream flowers round the foot of the trunk (moon-pale), in the soil
  for (const [x, z] of [[-3, -1], [-3, 1], [2, -2], [2, 1], [-1, -3], [1, 2], [-2, 2], [2, -3], [-3, -3], [3, 0], [0, 3], [-1, 3]]) {
    S(x, 1, z, 'flower_cream');
    D(x + 0.35, 2, z + 0.35, x + 0.65, 2.3, z + 0.65, 'flower_cream');
  }
  for (const [x, z] of [[-2, -3], [3, -1], [-3, 0], [1, 3]]) S(x, 1, z, 'stem');

  // --- trunk: a root flare and a 4 x 4 (2 m) log shaft up into the root sphere, four small buttress roots
  F(-2, 1, -2, 1, 2, 1, 'plank_dark');
  F(-2, 3, -2, 1, 6, 1, 'plank');
  for (const [x, z] of [[-3, -1], [2, -1], [-1, -3], [-1, 2], [-3, 0], [2, 0], [0, -3], [0, 2]]) D(x, 1, z, x + 1, 2.5, z + 1, 'plank_dark');

  // --- the spheres: 7 nodes in 2 tiers, then the crown ball and its finial
  for (const n of NODES) {
    const [cx, cy, cz] = n.c;
    sphere(cx, cy, cz, n.r, n.style === 'spiral' ? spiral : bands);
  }
  sphere(TOP.c[0], TOP.c[1], TOP.c[2], TOP.r, bands);
  F(0, Math.floor(TOP.c[1] + TOP.r) - 1, 0, 0, Math.floor(TOP.c[1] + TOP.r) + 1, 0, 'plank');
  L(0.5, TOP.c[1] + TOP.r + 2.2, 0.5);
  kit.anchor('crownLamp', at.x + 0.5, TOP.c[1] + TOP.r + 2.2, at.z + 0.5);
  // the ring of 8 lanterns round the crown ball, on short iron pins
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    const rx = Math.cos(a) * (TOP.r + 0.9);
    const rz = Math.sin(a) * (TOP.r + 0.9);
    D(rx - 0.04 - Math.cos(a) * 0.4, TOP.c[1] - 0.25, rz - 0.04 - Math.sin(a) * 0.4, rx + 0.04, TOP.c[1] - 0.15, rz + 0.04, 'iron');
    L(rx, TOP.c[1] - 0.2, rz);
    kit.anchor(`ring${i}`, at.x + rx, TOP.c[1] - 0.2, at.z + rz);
  }

  // --- lanterns hanging from the level-1 and level-2 spheres on thin chains, with a brass cap
  const hangs = [[1, -1.7, 1.2], [4, 1.7, 1.2], [3, 0, 1.4], [6, 0, 1.4], [2, 0, -1.2], [5, 0, -1.2]];
  hangs.forEach(([id, ox, oz], i) => {
    const n = NODES[id];
    const hx = n.c[0] + ox;
    const hz = n.c[2] + oz;
    const surf = n.c[1] - Math.sqrt(Math.max(0.5, n.r * n.r - ox * ox - oz * oz));
    const hy = surf - 1.7;
    D(hx - 0.04, hy + 0.65, hz - 0.04, hx + 0.04, surf + 0.1, hz + 0.04, 'iron');
    L(hx, hy, hz);
    kit.anchor(`hang${i}`, at.x + hx, hy, at.z + hz);
  });

  // --- leaf bits that sway, a few on the top of every sphere
  NODES.forEach((n, i) => {
    const count = 3 + (n.r > 2.5 ? 2 : 0);
    for (let k = 0; k < count; k++) {
      const a = (k / count) * TAU + i;
      const rr = n.r * (0.35 + 0.55 * ((k * 7) % 5) / 5);
      const x = n.c[0] + Math.cos(a) * rr;
      const z = n.c[2] + Math.sin(a) * rr;
      const h = Math.sqrt(Math.max(0, n.r * n.r - rr * rr));
      kit.bit(at.x + x, n.c[1] + h, at.z + z, 0.35, 0.35, 0.35, k % 2 ? 'leaf_moon' : 'hedge_moon', 1);
    }
  });

  // --- anchors
  NODES.forEach((n) => {
    A(`node${n.id}`, n.c[0], n.c[1], n.c[2]);
    A(`lamp${n.id}`, n.c[0], n.c[1], n.c[2] + n.r * 0.92);
  });
  A('treeTop', 0.5, TOP.c[1] + TOP.r + 2.2, 0.5);
  A('trunkBase', 0, 2, 0);
  A('planterGate', 0, 2, 6);
  kit.count('topiary_nodes', 7);

  // --- movable parts at rest
  if (opts.parts !== false) drawParts(kit, at, [{ parts: treeModel().parts, x: 0, y: 0, z: 0 }]);
}
