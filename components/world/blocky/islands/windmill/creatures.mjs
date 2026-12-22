// Windmill Works creatures as plain data (no three.js, no DOM), in METRES, the format of market/creatures.js.
// Every model: { height, parts: { name: { pivot: [x, y, z], boxes: [[x0, y0, z0, x1, y1, z1, colourName, emissive?]] } } }.
// Origin = the ground point between the feet (for the geese in the water: the waterline directly under the body, the scene lowers
// the whole model), y up, the creature faces +z. Left (earL, wingL, legL ...) is +x. Boxes are relative to their part's pivot, never
// overlap in volume inside one part, and every edge sits on a 0.025 m lattice (features on 0.05 m or more).
// Parts that belong to the head (eyes, earL, earR, beakUp, jaw) have pivots in the SAME model coordinates as the head, so apply the
// head's transform first, then the part's own.
//
// Models (run `node blocky/islands/windmill/creaturesCheck.mjs` for the measured numbers):
//   MILL_CAT      sitting 0.65 m tall incl. ears, 0.725 m long with the tail (z -0.425 .. 0.30); a flour-dusted tuxedo (black, white face and paws, yellow eyes)
//       parts: body, head (pivot at the neck [0,0.3,0.05]), earL, earR (pivot at the head's top corners), eyes (pivot [0,0.3,0.05], the
//       scene squashes its y to blink every 12 s), tail (pivot [0,0.1,-0.25]), legs (front legs and paws, pivot [0,0.25,0.15] at the shoulder)
//       MILL_CAT_STRETCH() = the front-paws-forward stretch pose, the same part names.
//   GOOSE         0.775 m tall, 1.0 m long (tail and beak included, z -0.40 .. 0.60), white, orange beak and feet; standing on the ground y = 0
//       parts: body, neck (pivot at its base [0,0.4,0.2]), head (pivot [0,0.6,0.3]), beakUp (same pivot as head), jaw (pivot at the
//       hinge [0,0.65,0.4], opens for a honk), wingL, wingR (pivot at the shoulder [+-0.15,0.4,0]), tail (pivot [0,0.3,-0.25]),
//       legL, legR (pivot at the hip [+-0.075,0.15,0])
//       GOOSE_FLAP() = wings spread, the same part names. For paddling on water the scene sinks the model so that the waterline is at y = 0.15.
//   MOUSE         0.29 m tall incl. ears, 0.525 m long with the tail (z -0.525 .. 0.30); a 1.5 times enlarged mouse so it shows at --scale 6; ears and nose are pink and oversized
//       parts: body, head (pivot at the neck [0,0.075,0.075]), earL, earR (pivot at the head's top corners), tail (pivot [0,0.075,-0.15]),
//       legsF, legsB (pivot at the shoulder / hip, +-x pairs)
//
// build(kit, at, opts) draws one of each in a small scene (cat on a slate roof edge, geese at a pond, mice on flour sacks) for the
// picture tool. drawCreatures(kit, at, items) draws models as a 0.025 m cell map.

import { PALETTE } from '../../grid.mjs';

const mirrorBoxes = (boxes) => boxes.map(([x0, y0, z0, x1, y1, z1, c, e]) => [-x1, y0, z0, -x0, y1, z1, c, e]);
const pairBoxes = (boxes) => [...boxes, ...mirrorBoxes(boxes)];
const copy = (boxes) => boxes.map((b) => b.slice());
const deep = (model) => JSON.parse(JSON.stringify(model));

// ================================================================= MILL CAT
// A tuxedo with flour on her back. Black cap and back on a white face, chest and socks: she reads against both the slate roof and the
// sky. The head is 0.34 m wide on a 0.25 m body (big-headed), the yellow eyes are 0.075 m with an ink slit.
const catBody = [
  [-0.125, 0.05, -0.15, 0.125, 0.3, 0.1, 'ink'], // torso
  [-0.1, 0.05, 0.1, 0.1, 0.3, 0.15, 'white'], // white chest
  [-0.2, 0, -0.25, -0.125, 0.15, 0.05, 'ink'], // haunches
  [0.125, 0, -0.25, 0.2, 0.15, 0.05, 'ink'],
  [-0.125, 0, -0.2, 0.125, 0.05, 0.05, 'ink'], // seat
  [-0.075, 0.3, -0.1, -0.025, 0.325, -0.05, 'flour'], // flour dust on the back
  [0.025, 0.3, -0.05, 0.1, 0.325, 0.025, 'flour'],
  [-0.025, 0.3, 0.025, 0.025, 0.325, 0.075, 'flour'],
];
const catLegs = [
  ...pairBoxes([[0.05, -0.25, -0.05, 0.125, -0.05, 0.05, 'white']]), // front legs (pivot at the shoulder, y 0.25)
  ...pairBoxes([[0.025, -0.25, 0.05, 0.15, -0.2, 0.15, 'white']]), // paws
];
const catHead = [
  [-0.175, 0, -0.125, 0.175, 0.15, 0.125, 'white'], // lower face
  [-0.175, 0.15, -0.125, 0.175, 0.25, 0.125, 'ink'], // black cap
  [-0.05, 0.15, 0.125, 0.05, 0.25, 0.15, 'white'], // blaze up the forehead
  [-0.05, 0.075, 0.125, 0.05, 0.125, 0.175, 'blush'], // nose
  [-0.075, 0.025, 0.125, 0.075, 0.075, 0.15, 'white'], // muzzle
  [-0.025, 0.025, 0.15, 0.025, 0.05, 0.175, 'ink'], // mouth
];
const catEyes = [
  ...pairBoxes([[0.05, 0.1, 0.125, 0.125, 0.175, 0.15, 'egg_yolk'], [0.075, 0.1, 0.15, 0.1, 0.175, 0.175, 'ink']]), // eye and slit (pivot = head pivot)
];
const catEar = [
  [-0.05, 0, -0.05, 0.05, 0.1, 0.05, 'ink'],
  [-0.025, 0, 0.05, 0.025, 0.075, 0.075, 'blush'],
];
const catTail = [
  [-0.05, 0, -0.1, 0.05, 0.075, 0, 'ink'],
  [-0.05, 0, -0.175, 0.05, 0.125, -0.1, 'ink'],
  [-0.05, 0.125, -0.175, 0.05, 0.2, -0.125, 'white'], // white tip
];
export const MILL_CAT = {
  height: 0.65,
  parts: {
    body: { pivot: [0, 0, 0], boxes: copy(catBody) },
    legs: { pivot: [0, 0.25, 0.15], boxes: copy(catLegs) },
    head: { pivot: [0, 0.3, 0.05], boxes: copy(catHead) },
    eyes: { pivot: [0, 0.3, 0.05], boxes: copy(catEyes) },
    earL: { pivot: [0.12, 0.55, 0.05], boxes: copy(catEar) },
    earR: { pivot: [-0.12, 0.55, 0.05], boxes: copy(catEar) },
    tail: { pivot: [0, 0.1, -0.25], boxes: copy(catTail) },
  },
};
// Stretch: front paws reach forward along the ground, chest low, rump and tail up.
export function MILL_CAT_STRETCH() {
  const m = deep(MILL_CAT);
  m.height = 0.65; // the raised tail
  m.parts.body.boxes = [
    [-0.125, 0.2, -0.3, 0.125, 0.4, -0.05, 'ink'], // raised back half
    [-0.125, 0.1, -0.05, 0.125, 0.25, 0.15, 'ink'], // dipping chest
    [-0.1, 0.05, 0.15, 0.1, 0.25, 0.2, 'white'],
    [-0.2, 0.05, -0.3, -0.125, 0.3, -0.1, 'ink'],
    [0.125, 0.05, -0.3, 0.2, 0.3, -0.1, 'ink'],
    [-0.1, 0, -0.3, -0.05, 0.05, -0.2, 'ink'],
    [0.05, 0, -0.3, 0.1, 0.05, -0.2, 'ink'],
    [-0.05, 0.4, -0.2, 0.025, 0.425, -0.1, 'flour'],
  ];
  m.parts.legs = { pivot: [0, 0.1, 0.15], boxes: pairBoxes([[0.05, -0.1, 0, 0.125, 0, 0.5, 'white']]) };
  m.parts.head.pivot = [0, 0.1, 0.4];
  m.parts.eyes.pivot = [0, 0.1, 0.4];
  m.parts.earL.pivot = [0.12, 0.35, 0.4];
  m.parts.earR.pivot = [-0.12, 0.35, 0.4];
  m.parts.tail = { pivot: [0, 0.25, -0.3], boxes: [[-0.05, 0, -0.075, 0.05, 0.35, 0, 'ink'], [-0.05, 0.35, -0.075, 0.05, 0.4, 0, 'white']] };
  return m;
}

// ================================================================= GOOSE
// Chunky and big-headed: the head is 0.2 m wide on a 0.30 m body, orange beak, eyes 0.075 m with a white glint.
const gooseBody = [
  [-0.15, 0.2, -0.25, 0.15, 0.4, 0.2, 'white'], // body
  [-0.1, 0.15, -0.2, 0.1, 0.2, 0.15, 'white'], // belly
  [-0.1, 0.25, 0.2, 0.1, 0.4, 0.275, 'white'], // breast
  [-0.1, 0.4, -0.2, 0.1, 0.425, 0.1, 'flour'], // soft back
];
const gooseTail = [
  [-0.075, 0, -0.1, 0.075, 0.075, 0, 'white'],
  [-0.075, 0.025, -0.15, 0.075, 0.075, -0.1, 'pigeon'], // grey tail tip
];
const gooseNeck = [
  [-0.05, 0, -0.05, 0.05, 0.125, 0.05, 'white'],
  [-0.05, 0.125, 0, 0.05, 0.2, 0.1, 'white'], // leans forward
];
const gooseHead = [
  [-0.1, 0, -0.075, 0.1, 0.175, 0.1, 'white'],
  ...pairBoxes([[0.1, 0.075, 0, 0.125, 0.125, 0.075, 'ink'], [0.1, 0.125, 0, 0.125, 0.15, 0.05, 'ink'], [0.1, 0.125, 0.05, 0.125, 0.15, 0.075, 'white']]), // eyes with a glint
];
const gooseBeak = [
  [-0.05, 0.05, 0.1, 0.05, 0.1, 0.275, 'pumpkin'], // upper beak
  [-0.025, 0.1, 0.15, 0.025, 0.125, 0.225, 'pumpkin'], // ridge
  [-0.05, 0.05, 0.275, 0.05, 0.075, 0.3, 'ink'], // dark nail
];
const gooseJaw = [[-0.05, -0.05, 0, 0.05, 0, 0.175, 'pumpkin']]; // lower beak, hinge at the corner of the mouth
const gooseLeg = [
  [-0.025, -0.125, -0.025, 0.025, 0, 0.025, 'pumpkin'],
  [-0.075, -0.15, -0.075, 0.075, -0.125, 0.075, 'pumpkin'], // webbed foot
];
const gooseWingFolded = [
  [0, -0.2, -0.25, 0.05, 0, 0.15, 'white'],
  [0, -0.175, -0.375, 0.05, -0.075, -0.25, 'pigeon'], // grey tips crossing over the tail
];
const gooseWingSpread = [
  [0, -0.025, -0.1, 0.2, 0.025, 0.125, 'white'],
  [0.2, 0, -0.125, 0.4, 0.05, 0.1, 'white'],
  [0.4, 0.025, -0.15, 0.55, 0.075, 0.05, 'pigeon'], // grey flight feathers
];
function gooseModel(flap) {
  const wing = flap ? gooseWingSpread : gooseWingFolded;
  return {
    height: 0.775,
    parts: {
      body: { pivot: [0, 0, 0], boxes: copy(gooseBody) },
      neck: { pivot: [0, 0.4, 0.2], boxes: copy(gooseNeck) },
      head: { pivot: [0, 0.6, 0.3], boxes: copy(gooseHead) },
      beakUp: { pivot: [0, 0.6, 0.3], boxes: copy(gooseBeak) },
      jaw: { pivot: [0, 0.65, 0.4], boxes: copy(gooseJaw) },
      wingL: { pivot: [0.15, 0.4, 0], boxes: copy(wing) },
      wingR: { pivot: [-0.15, 0.4, 0], boxes: mirrorBoxes(wing) },
      tail: { pivot: [0, 0.3, -0.25], boxes: copy(gooseTail) },
      legL: { pivot: [0.075, 0.15, 0], boxes: copy(gooseLeg) },
      legR: { pivot: [-0.075, 0.15, 0], boxes: copy(gooseLeg) },
    },
  };
}
export const GOOSE = gooseModel(false);
export const GOOSE_FLAP = () => gooseModel(true);

// ================================================================= MOUSE
// Grey-brown with outsized pink ears and nose; a long pink tail. Lattice 0.025.
const mouseBody = [
  [-0.05, 0.025, -0.1, 0.05, 0.1, 0.05, 'donkey'],
  [-0.025, 0.025, 0.05, 0.025, 0.075, 0.075, 'donkey_muzzle'], // pale chest
];
const mouseHead = [
  [-0.05, 0, 0, 0.05, 0.075, 0.075, 'donkey'],
  [-0.025, 0.0, 0.075, 0.025, 0.05, 0.125, 'donkey_muzzle'], // snout
  [-0.025, 0.025, 0.125, 0.025, 0.05, 0.15, 'blush'], // nose
  ...pairBoxes([[0.05, 0.025, 0.025, 0.075, 0.075, 0.075, 'ink']]), // eyes
];
const mouseEar = [
  [0, 0, -0.025, 0.05, 0.05, 0.025, 'blush'],
  [0, 0.05, -0.025, 0.025, 0.075, 0.025, 'blush'],
];
const mouseTail = [
  [0, 0, -0.1, 0.025, 0.025, 0, 'blush'],
  [0, 0, -0.2, 0.025, 0.05, -0.1, 'blush'],
  [0, 0.025, -0.25, 0.025, 0.075, -0.2, 'blush'],
];
const mouseLegs = [
  ...pairBoxes([[0.025, -0.025, -0.025, 0.05, 0.025, 0.025, 'donkey_dark']]),
  ...pairBoxes([[0.025, -0.05, 0.025, 0.05, -0.025, 0.05, 'blush']]), // pink paws
];
const MOUSE_BASE = {
  height: 0.2,
  parts: {
    body: { pivot: [0, 0.025, 0], boxes: copy(mouseBody) },
    head: { pivot: [0, 0.05, 0.05], boxes: copy(mouseHead) },
    earL: { pivot: [0.025, 0.125, 0.075], boxes: copy(mouseEar) },
    earR: { pivot: [-0.025, 0.125, 0.075], boxes: mirrorBoxes(mouseEar) },
    tail: { pivot: [0, 0.05, -0.1], boxes: copy(mouseTail) },
    legsF: { pivot: [0, 0.05, 0.025], boxes: copy(mouseLegs) },
    legsB: { pivot: [0, 0.05, -0.075], boxes: copy(mouseLegs) },
  },
};
// Scaled 1.5 times (edges rounded to the lattice) so that a mouse still shows at --scale 6: 0.29 m tall with the ears.
function scaled(model, f) {
  const q = (v) => Math.round((v * f) / 0.025) * 0.025;
  const r = (v) => Math.round(v * 1000) / 1000;
  const out = { height: r(model.height * f), parts: {} };
  for (const [name, p] of Object.entries(model.parts))
    out.parts[name] = { pivot: p.pivot.map((v) => r(v * f)), boxes: p.boxes.map(([x0, y0, z0, x1, y1, z1, c, e]) => [r(q(x0)), r(q(y0)), r(q(z0)), r(q(x1)), r(q(y1)), r(q(z1)), c].concat(e ? [e] : [])) };
  out.height = r(Math.max(...Object.values(out.parts).map((p) => Math.max(...p.boxes.map((b) => b[4])) + p.pivot[1])));
  return out;
}
export const MOUSE = scaled(MOUSE_BASE, 1.5);

// the head is lower on a mouse: the head pivot is at the neck, the ears sit on top of the head (head top = 0.05 + 0.075)

// ================================================================= picture tool
export function drawCreatures(kit, at, items) {
  const ax = Math.round(at.x);
  const az = Math.round(at.z);
  const CELL = 0.025;
  const cells = new Map();
  const key = (i, j, k) => `${i},${j},${k}`;
  const snap = (v) => Math.round(v / CELL + 1e-6);
  let boxCount = 0;
  const place = (part, x, y, z, s = 1, turns = 0) => {
    const [px, py, pz] = part.pivot;
    for (const bx of part.boxes) {
      const [x0, y0, z0, x1, y1, z1, colour] = bx;
      if (!PALETTE[colour]) throw new Error(`unknown colour "${colour}"`);
      boxCount++;
      let ax0 = px + x0;
      let ax1 = px + x1;
      let az0 = pz + z0;
      let az1 = pz + z1;
      for (let t = 0; t < (turns & 3); t++) [ax0, ax1, az0, az1] = [az0, az1, -ax1, -ax0];
      const i0 = snap(x + ax0 * s);
      const i1 = Math.max(i0 + 1, snap(x + ax1 * s));
      const j0 = snap(y + (py + y0) * s);
      const j1 = Math.max(j0 + 1, snap(y + (py + y1) * s));
      const k0 = snap(z + az0 * s);
      const k1 = Math.max(k0 + 1, snap(z + az1 * s));
      for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) for (let k = k0; k < k1; k++) cells.set(key(i, j, k), colour);
    }
  };
  for (const it of items) Object.values(it.parts).forEach((p) => place(p, it.x || 0, it.y || 0, it.z || 0, it.scale || 1, it.turns || 0));
  const c2 = CELL * 2;
  const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (const [id, colour] of cells) {
    const [i, j, k] = id.split(',').map(Number);
    if (j < 0) continue;
    if (!dirs.some(([a, b, c]) => !cells.has(key(i + a, j + b, k + c)))) continue;
    kit.detail(ax + i * c2, j * c2, az + k * c2, ax + (i + 1) * c2, (j + 1) * c2, az + (k + 1) * c2, colour);
  }
  kit.count('creature_boxes', boxCount);
}

// A small test yard: a slate roof edge with the cat (z -6), a pond with three geese (z 2), flour sacks with mice (x +6). 1 block = 0.5 m.
export function build(kit, at) {
  const ax = Math.round(at.x);
  const az = Math.round(at.z);
  const m = (b) => b * 0.5;
  kit.fill(ax - 12, 0, az - 12, ax + 12, 0, az - 8, 'roof_slate'); // roof slope
  kit.fill(ax - 12, 1, az - 12, ax + 12, 1, az - 12, 'roof_slate_cap'); // ridge
  kit.fill(ax - 12, -3, az - 4, ax - 1, -1, az + 6, 'stone'); // pond basin
  kit.fill(ax - 11, -1, az - 3, ax - 2, -1, az + 5, 'water');
  kit.fill(ax + 3, 0, az - 3, ax + 6, 0, az + 1, 'flour'); // sacks
  kit.fill(ax + 3, 1, az - 3, ax + 5, 1, az + 0, 'flour');
  kit.fill(ax + 7, 0, az - 3, ax + 9, 1, az - 1, 'barley');
  const items = [
    { parts: MILL_CAT.parts, x: m(-6), y: 0.5, z: m(-10), turns: 0 },
    { parts: MILL_CAT_STRETCH().parts, x: m(4), y: 0.5, z: m(-10) },
    { parts: GOOSE.parts, x: m(-8), y: -0.15, z: m(0), turns: 0 },
    { parts: GOOSE.parts, x: m(-5), y: -0.15, z: m(3), turns: 1 },
    { parts: GOOSE_FLAP().parts, x: m(-5), y: -0.15, z: m(-1), turns: 3 },
    { parts: MOUSE.parts, x: m(4), y: 1.0, z: m(-2) },
    { parts: MOUSE.parts, x: m(8), y: 1.0, z: m(-2), turns: 1 },
    { parts: MOUSE.parts, x: m(11), y: 0.0, z: m(2), turns: 3 },
  ];
  drawCreatures(kit, at, items);
}

// D20: where the creatures stand (metres; the scene origin is the island centre). The worker bakes each model's light at these places
// (partsLight.mjs litModel), the page draws them there (creatureLife.mjs): one list, so the two cannot drift apart.
export const CAT_YAW = 0.35;
export const catPlace = (perch) => [perch[0] * 0.5, perch[1] * 0.5, perch[2] * 0.5 + 0.1];
export const SWIMMERS = [[10.4, 8.2, 0.0], [12.6, 9.4, 2.1], [13.3, 7.8, 4.0], [11.2, 9.9, 5.3]];
export const BANK_GEESE = [[8.0, 11.6, 3.5], [15.0, 11.2, 5.2]];
export const MOUSE_ROUTES = [
  [[-4.3, 0.75, -4.1], [-3.6, 0.0, -3.5]],
  [[5.0, 0.75, -4.1], [5.9, 0.0, -3.5]],
  [[-8.9, 0.0, -3.7], [-7.4, 0.0, -3.5]],
  [[7.8, 0.0, 3.0], [9.0, 0.0, 3.2]],
  [[-8.0, 0.0, 3.4], [-7.2, 0.0, 4.2]],
];
