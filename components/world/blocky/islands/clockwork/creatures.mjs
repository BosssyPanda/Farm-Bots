// Ported as written from the founder-approved look sample (look-samples commit b452884, blocky/islands/clockwork/creatures.js, option B only). Changes: D0, CW6 (the sample's copper block is named copper_cw: Windmill Works owns copper). To re-sync: copy the file again and re-apply the named changes.
// Clockwork Workshop creatures as plain data (no three.js, no DOM), in METRES, the format of blocky/islands/market/creatures.js.
// Every model: { height, parts: { name: { pivot: [x, y, z], boxes: [[x0, y0, z0, x1, y1, z1, colourName, emissive?]] } } }.
// Origin = the ground point between the feet, y up, the creature faces +z. Left (earL, legFL ...) is +x. Boxes are relative to their
// part's pivot, never overlap in volume inside one part, and every edge sits on a 0.025 m lattice (features of 0.05 m or more).
// Parts that belong to the head (earL, earR, whiskers inside head) have pivots in the SAME model coordinates as the head: apply the head's
// transform first, then the part's own.
//
// WIND-UP MOUSE  mouseModel(look)  MEASURED (creaturesCheck.mjs): 0.53 m to the ear tips, 0.72 m nose to rump (z -0.25 .. 0.475), the tail runs
//   0.40 m further back (z to -0.65), 0.30 m wide at the head (0.50 m with the whiskers).
//   A tin toy, oversized on purpose (one block high) so that it reads at game scale: big head, 0.1 m ink eyes with a white glint, pink ears
//   and nose, brass key on the back.
//   parts: body, head (pivot at the neck [0, 0.2, 0.15]), earL, earR (pivot at the head's top corners [+-0.1, 0.33, 0.22]), tail (pivot at
//          the rump [0, 0.14, -0.2]), key (pivot at the key's foot [0, 0.30, -0.05]; turns about y while the mouse runs, stops when it
//          winds down), legFL, legFR, legBL, legBR (pivot at the hip [+-0.1, 0.1, +0.1 / -0.1]).
//   MOUSE_POSES (informational, for the scene): run = legs swing +-25 degrees, 4 per second, head bobs 3 degrees, key turns 1.5 turns per s;
//          winding_down = the same for 4 s while everything slows to a stop, then head 20 degrees down about x, ears 20 degrees out about z,
//          key still; rewound = the key turns once fast (0.5 s) and the mouse hops 0.1 m.
//   MOUSE_LOOKS: six body colours (roles: body, ear = the outer ear, belly). mouseModel(i) takes a look index or a look object.
//
// build(kit, at) draws the six looks in a row, facing south, so they can be judged side by side (the picture tool).

import { PALETTE } from '../../grid.mjs';
import { drawCreatures } from '../market/creatures.mjs';

const mirror = (x0, y0, z0, x1, y1, z1, c, e) => [
  [x0, y0, z0, x1, y1, z1, c, e],
  [-x1, y0, z0, -x0, y1, z1, c, e],
];
const flat = (list) => list.flat(1).map((b) => (b[7] === undefined ? b.slice(0, 7) : b));

export const MOUSE_LOOKS = [
  { name: 'steel', body: 'steel_blue', ear: 'steel_blue', belly: 'cloth' },
  { name: 'copper_cw', body: 'copper_cw', ear: 'copper_cw', belly: 'cloth' },
  { name: 'brass', body: 'hat', ear: 'hat', belly: 'cloth' },
  { name: 'verdigris', body: 'verdigris', ear: 'verdigris', belly: 'cloth' },
  { name: 'red', body: 'cloth_red', ear: 'cloth_red', belly: 'cloth' },
  { name: 'plum', body: 'awning_plum', ear: 'awning_plum', belly: 'cloth' },
];

function parts(look) {
  const body = flat([
    [[-0.15, 0.1, -0.2, 0.15, 0.3, 0.15, look.body]], // torso
    [[-0.125, 0.075, -0.15, 0.125, 0.1, 0.125, look.belly]], // belly plate (lighter, between the legs)
    [[-0.1, 0.3, -0.15, 0.1, 0.325, 0.1, look.body]], // rounded back
    [[-0.1, 0.125, -0.225, 0.1, 0.25, -0.2, 'steel']], // rump plate (the winding mechanism)
    [[-0.025, 0.175, -0.25, 0.025, 0.2, -0.225, 'brass']], // a little hole for the key's twin: a brass rivet
    mirror(0.15, 0.175, -0.1, 0.175, 0.25, 0.05, 'steel'), // side seams
  ]);
  const head = flat([
    [[-0.15, -0.1, -0.025, 0.15, 0.15, 0.2, look.body]], // head
    [[-0.075, -0.075, 0.2, 0.075, 0.025, 0.3, look.body]], // snout
    [[-0.05, -0.05, 0.3, 0.05, 0.025, 0.325, 'flower_pink']], // nose
    mirror(0.05, 0.025, 0.2, 0.15, 0.125, 0.225, 'ink'), // eyes, 0.1 m
    mirror(0.1, 0.075, 0.225, 0.15, 0.125, 0.25, 'white'), // glints
    mirror(0.15, -0.025, 0.15, 0.25, 0, 0.175, 'ink'), // whiskers
  ]);
  const ear = flat([
    [[-0.1, 0, -0.05, 0.1, 0.2, 0.05, look.ear]],
    [[-0.075, 0.025, 0.05, 0.075, 0.15, 0.075, 'flower_pink']],
  ]);
  const earBack = flat([
    [[-0.1, 0, -0.05, 0.1, 0.2, 0.05, look.ear]],
    [[-0.075, 0.025, 0.05, 0.075, 0.15, 0.075, 'flower_pink']],
  ]);
  const tail = flat([
    [[-0.025, -0.025, -0.1, 0.025, 0.025, 0, 'flower_pink']],
    [[-0.025, -0.025, -0.2, 0.025, 0.05, -0.1, 'flower_pink']],
    [[-0.025, 0.025, -0.3, 0.025, 0.1, -0.2, 'flower_pink']],
    [[-0.025, 0.075, -0.4, 0.025, 0.15, -0.3, 'flower_pink']],
    [[-0.025, 0.15, -0.45, 0.025, 0.2, -0.4, 'flower_pink']],
  ]);
  const key = flat([
    [[-0.025, 0, -0.025, 0.025, 0.1, 0.025, 'brass']],
    [[-0.1, 0.1, -0.025, 0.1, 0.15, 0.025, 'brass']], // bar
    mirror(0.075, 0.15, -0.025, 0.1, 0.2, 0.025, 'brass'), // butterfly wings
  ]);
  const leg = (front) => [[-0.05, -0.1, front ? -0.05 : -0.05, 0.05, 0, front ? 0.075 : 0.075, 'steel']];
  return {
    body: { pivot: [0, 0, 0], boxes: body },
    head: { pivot: [0, 0.2, 0.15], boxes: head },
    earL: { pivot: [0.1, 0.33, 0.22], boxes: ear },
    earR: { pivot: [-0.1, 0.33, 0.22], boxes: earBack },
    tail: { pivot: [0, 0.14, -0.2], boxes: tail },
    key: { pivot: [0, 0.3, -0.05], boxes: key },
    legFL: { pivot: [0.1, 0.1, 0.1], boxes: leg(true) },
    legFR: { pivot: [-0.1, 0.1, 0.1], boxes: leg(true) },
    legBL: { pivot: [0.1, 0.1, -0.1], boxes: leg(false) },
    legBR: { pivot: [-0.1, 0.1, -0.1], boxes: leg(false) },
  };
}

export function mouseModel(look = 0) {
  const l = typeof look === 'number' ? MOUSE_LOOKS[look % MOUSE_LOOKS.length] : look;
  for (const c of [l.body, l.ear, l.belly]) if (!PALETTE[c]) throw new Error(`unknown colour "${c}"`);
  return { height: 0.53, parts: parts(l) };
}

export const MOUSE = mouseModel(0);
export const MOUSE_POSES = {
  run: { legSwingDeg: 25, legHz: 4, headBobDeg: 3, keyTurnsPerSecond: 1.5 },
  winding_down: { seconds: 4, endHeadDownDeg: 20, endEarsOutDeg: 20, keyStopped: true },
  rewound: { keySpinSeconds: 0.5, hopMetres: 0.1 },
};

export function build(kit, at) {
  const items = MOUSE_LOOKS.map((look, i) => ({ parts: mouseModel(look).parts, x: (i - 2.5) * 0.7, z: 0 }));
  drawCreatures(kit, at, items);
}
