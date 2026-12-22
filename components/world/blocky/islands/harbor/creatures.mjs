// Ported as written from the founder-approved look sample (look-samples commit 587a904, blocky/islands/harbor/creatures.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Harbor Warehouse creatures as plain data (no three.js, no DOM), in METRES, the format of market/creatures.js.
// Every model: { height, parts: { name: { pivot: [x, y, z], boxes: [[x0, y0, z0, x1, y1, z1, colourName, emissive?]] } } }.
// Origin = the ground point between the feet (the waterline directly below the shoulders for SEAL), y up, the creature
// faces +z. Left (wingL, earL, legFL, flipperL ...) is +x. Boxes are relative to their part's pivot, never overlap in volume
// inside one part, and every edge sits on a 0.025 m lattice (features on 0.05 m or more).
// Note for the scene: parts that belong to the head (beak, earL, earR, whiskerL, whiskerR, jaw) have pivots in the SAME
// model coordinates as the head, so apply the head's transform first, then the part's own.
//
// Models (run `node blocky/islands/harbor/creaturesCheck.mjs` for the measured numbers):
//   GULL, GULL_FLYING   perched 0.30 m tall, 0.40 m long, folded width 0.30; flying span 0.90 m
//       parts: body, head (pivot at the neck [0,0.15,0.05]), beak (same pivot as head), wingL, wingR (pivot at the
//       shoulder [+-0.10,0.20,0]), tail (pivot [0,0.15,-0.075]), legL, legR (pivot at the hip [+-0.075,0.075,0])
//       GULL_FLYING = same parts, wings spread horizontally (tips up), legs tucked back.
//       GULL_POSES = { perched, flying, landing } (informational)
//   CRAB                0.225 m tall (eyes included), 0.35 m wide with claws (shell 0.25)
//       parts: body, clawL, clawR (pivot at the shoulder [+-0.10,0.075,0.075]), eyeL, eyeR (pivot at the stalk base
//       [+-0.075,0.125,0.025]), legL1..legL3, legR1..legR3 (pivot at the body edge [+-0.10,0.05,z], 1 front 2 middle 3 back)
//   DOCK_CAT            sitting 0.50 m tall, 0.55 m long (tail included), head 0.30 m wide
//       parts: body, head (pivot at the neck [0,0.20,0]), earL, earR (pivot at the head's top corners), tail, legFL, legFR,
//       legBL, legBR (pivot at the shoulder / hip). DOCK_CAT_NAP() returns the loaf pose with the same parts.
//   SEAL                0.55 m tall surfaced, about 1.0 m long (hidden below the waterline), head 0.30 m wide
//       parts: body (pivot at the waterline; the scene rises and dips the whole model), head (pivot at the neck
//       [0,0.30,0]), jaw (pivot at the jaw hinge [0,0.325,0.125]), whiskerL, whiskerR (pivot at the muzzle side),
//       flipperL, flipperR (pivot at the shoulder [+-0.20,0.20,0]), tail (rear flippers, pivot [0,-0.40,-0.50], under water)
//       SEAL_SWIM = lying flat on the surface, head up. BARK_POSE = data (informational).
//
// build(kit, at, opts) draws one of each so they can be judged side by side (the picture tool).
// drawCreatures(kit, at, items) draws models as a 0.025 m cell map (only cells with an open face), see below.

import { PALETTE } from '../../grid.mjs';

const mirrorBoxes = (boxes) => boxes.map(([x0, y0, z0, x1, y1, z1, c, e]) => [-x1, y0, z0, -x0, y1, z1, c, e]);
const pairBoxes = (boxes) => [...boxes, ...mirrorBoxes(boxes)];
const copy = (boxes) => boxes.map((b) => b.slice());

// ================================================================= GULL
// Chunky, big-headed: the head is 0.15 m wide on a 0.20 m body (about 1.3 times a natural head).
const gullBody = [
  [-0.1, 0.075, -0.075, 0.1, 0.175, 0.075, 'white'], // belly and flanks
  [-0.075, 0.1, 0.075, 0.075, 0.2, 0.125, 'white'], // breast, pushed forward
  [-0.075, 0.175, -0.075, 0.075, 0.2, 0.075, 'pigeon'], // grey mantle between the wings
];
const gullHead = [
  [-0.05, -0.05, -0.05, 0.05, 0, 0.05, 'white'], // neck
  [-0.075, 0, -0.075, 0.075, 0.15, 0.075, 'white'], // head
  // a black eye on each side, with a white glint
  ...pairBoxes([[0.075, 0.05, 0, 0.1, 0.125, 0.075, 'ink'], [0.1, 0.1, 0.05, 0.125, 0.125, 0.075, 'white']]),
];
const gullBeak = [
  [-0.025, 0.05, 0.075, 0.025, 0.1, 0.175, 'egg_yolk'], // upper beak
  [-0.025, 0.025, 0.075, 0.025, 0.05, 0.15, 'egg_yolk'], // lower beak
  [-0.025, 0.025, 0.15, 0.025, 0.05, 0.175, 'ramp_red'], // the red dot of a gull's bill
];
const gullTail = [[-0.075, -0.05, -0.1, 0.075, 0, 0, 'white']];
const gullLegPerched = [
  [-0.025, -0.05, -0.025, 0.025, 0, 0.025, 'blush'], // leg
  [-0.05, -0.075, -0.075, 0.05, -0.05, 0.05, 'blush'], // foot, toes forward
];
const gullLegTucked = [[-0.025, -0.025, -0.1, 0.025, 0.025, 0, 'blush']]; // flying: pulled back under the tail
const wingFolded = [
  [0, -0.1, -0.1, 0.05, 0, 0.075, 'pigeon'], // grey wing against the flank
  [0, -0.125, -0.1, 0.05, -0.1, 0.075, 'white'], // pale lower feathers
  [0, -0.1, -0.2, 0.05, -0.025, -0.1, 'pigeon_dark'], // black wing tips crossing past the tail
];
const wingSpread = [
  [0, -0.025, -0.075, 0.175, 0.025, 0.075, 'pigeon'], // inner wing
  [0, -0.025, -0.125, 0.175, 0.025, -0.075, 'white'], // white trailing edge
  [0.175, 0, -0.075, 0.275, 0.05, 0.05, 'pigeon'], // outer wing, one step up
  [0.175, 0, -0.125, 0.275, 0.05, -0.075, 'white'],
  [0.275, 0.025, -0.125, 0.35, 0.075, 0.025, 'pigeon_dark'], // black tip, slightly up
];

function gullModel(flying) {
  const wing = flying ? wingSpread : wingFolded;
  const leg = flying ? gullLegTucked : gullLegPerched;
  return {
    height: 0.3,
    parts: {
      body: { pivot: [0, 0, 0], boxes: copy(gullBody) },
      head: { pivot: [0, 0.15, 0.05], boxes: copy(gullHead) },
      beak: { pivot: [0, 0.15, 0.05], boxes: copy(gullBeak) },
      wingL: { pivot: [0.1, 0.2, 0], boxes: copy(wing) },
      wingR: { pivot: [-0.1, 0.2, 0], boxes: mirrorBoxes(wing) },
      tail: { pivot: [0, 0.15, -0.075], boxes: copy(gullTail) },
      legL: { pivot: [0.075, 0.075, 0], boxes: copy(leg) },
      legR: { pivot: [-0.075, 0.075, 0], boxes: mirrorBoxes(leg) },
    },
  };
}
export const GULL = gullModel(false);
export const GULL_FLYING = gullModel(true);
// Wing angles in degrees about the z axis, positive = wingL tip up. wingR gets the NEGATIVE of the same number so the
// pair stays symmetric. Perched uses GULL (folded in the boxes); the other two use GULL_FLYING.
export const GULL_POSES = {
  perched: { model: 'GULL', wingL: [0, 'z'], wingR: [0, 'z'] },
  flying: { model: 'GULL_FLYING', wingL: [20, 'z'], wingR: [-20, 'z'], flap: [-30, 30] }, // flap +-30 around the 20
  landing: { model: 'GULL_FLYING', wingL: [55, 'z'], wingR: [-55, 'z'], bodyPitch: [-20, 'x'] }, // wings high and cupped, nose up
};

// ================================================================= CRAB
const crabBody = [
  [-0.1, 0.05, -0.075, 0.1, 0.1, 0.075, 'ramp_red'], // lower shell
  [-0.125, 0.1, -0.1, 0.125, 0.125, 0.1, 'crane_orange'], // carapace overhanging the shell
  // a tiny smile (bar plus two upturned corners), 0.10 m wide
  [-0.025, 0.05, 0.075, 0.025, 0.075, 0.1, 'ink'],
  [-0.05, 0.075, 0.075, -0.025, 0.1, 0.1, 'ink'],
  [0.025, 0.075, 0.075, 0.05, 0.1, 0.1, 'ink'],
  [-0.05, 0.125, -0.075, 0.05, 0.15, -0.025, 'ramp_red'], // a ridge on the carapace
];
const crabClaw = [
  [-0.025, 0, 0, 0.025, 0.05, 0.05, 'ramp_red'], // arm
  [-0.05, 0, 0.05, 0.075, 0.075, 0.125, 'crane_orange'], // palm
  [-0.05, 0.075, 0.05, 0, 0.15, 0.125, 'crane_orange'], // inner prong, held up
  [0.025, 0.075, 0.05, 0.075, 0.15, 0.125, 'crane_orange'], // outer prong
  [0, 0.075, 0.05, 0.025, 0.15, 0.125, 'ink'], // the dark gap between the prongs
];
const crabEye = [
  [-0.025, 0, -0.025, 0.025, 0.025, 0.025, 'ramp_red'], // stalk
  [-0.05, 0.025, -0.05, 0.05, 0.1, 0.05, 'white'], // eyeball, 0.10 m
  [-0.025, 0.05, 0.05, 0.025, 0.1, 0.075, 'ink'], // pupil looking forward
];
const crabLeg = [
  [0, 0, -0.025, 0.05, 0.025, 0.025, 'crane_orange'], // out
  [0.025, -0.05, -0.025, 0.05, 0, 0.025, 'ramp_red'], // down to the ground
];
const crabParts = () => {
  const parts = {
    body: { pivot: [0, 0, 0], boxes: copy(crabBody) },
    clawL: { pivot: [0.1, 0.075, 0.075], boxes: copy(crabClaw) },
    clawR: { pivot: [-0.1, 0.075, 0.075], boxes: mirrorBoxes(crabClaw) },
    eyeL: { pivot: [0.075, 0.125, 0.025], boxes: copy(crabEye) },
    eyeR: { pivot: [-0.075, 0.125, 0.025], boxes: mirrorBoxes(crabEye) },
  };
  [0.075, 0, -0.075].forEach((z, n) => {
    parts[`legL${n + 1}`] = { pivot: [0.1, 0.05, z], boxes: copy(crabLeg) };
    parts[`legR${n + 1}`] = { pivot: [-0.1, 0.05, z], boxes: mirrorBoxes(crabLeg) };
  });
  return parts;
};
export const CRAB = { height: 0.225, parts: crabParts() };

// ================================================================= DOCK CAT
// Tuxedo: iron fur, white bib, socks, muzzle and ONE blaze; green eyes with an ink slit, 0.10 m squares.
function catHeadBoxes(closed) {
  const face = [
    [-0.15, 0, -0.1, 0.15, 0.225, 0.1, 'iron'], // head, 0.30 m wide
    [-0.075, 0.025, 0.1, 0.075, 0.1, 0.125, 'white'], // muzzle
    [-0.025, 0.075, 0.125, 0.025, 0.1, 0.15, 'blush'], // nose
    [-0.025, 0.1, 0.1, 0.025, 0.225, 0.125, 'white'], // the one blaze, forehead to muzzle
    ...pairBoxes([
      [0.075, 0.025, 0.1, 0.2, 0.05, 0.125, 'white'], // whiskers, two rows each side
      [0.075, 0.075, 0.1, 0.2, 0.1, 0.125, 'white'],
    ]),
  ];
  if (closed) {
    face.push(...pairBoxes([[0.05, 0.125, 0.1, 0.15, 0.15, 0.125, 'ink']])); // asleep: a thin dark line
  } else {
    face.push(
      ...pairBoxes([
        [0.05, 0.1, 0.1, 0.075, 0.2, 0.125, 'leaf_light'], // green iris, inner half
        [0.075, 0.1, 0.1, 0.1, 0.2, 0.125, 'ink'], // slit pupil
        [0.1, 0.1, 0.1, 0.15, 0.2, 0.125, 'leaf_light'], // green iris, outer half
      ])
    );
  }
  return face;
}
const catEar = [
  [-0.05, 0, -0.025, 0.05, 0.05, 0.025, 'iron'],
  [-0.025, 0.05, -0.025, 0.025, 0.075, 0.025, 'iron'], // tip
  [-0.025, 0, 0.025, 0.025, 0.05, 0.05, 'blush'], // inner ear
];
const catLegF = [
  [-0.05, -0.1, -0.025, 0.05, 0, 0.025, 'iron'], // upper
  [-0.05, -0.175, -0.025, 0.05, -0.1, 0.025, 'white'], // sock
  [-0.05, -0.175, 0.025, 0.05, -0.125, 0.075, 'white'], // paw
];
const catLegB = [
  [0, -0.125, -0.125, 0.05, 0.05, 0.05, 'iron'], // haunch
  [-0.025, -0.125, 0.05, 0.05, -0.075, 0.15, 'white'], // paw on the ground in front of it
];
const catTail = [
  [-0.025, 0, -0.15, 0.025, 0.05, 0, 'iron'], // along the ground
  [-0.025, 0.05, -0.15, 0.025, 0.15, -0.1, 'iron'], // up
  [-0.025, 0.15, -0.15, 0.025, 0.2, -0.1, 'ink'], // dark tip
];
export const DOCK_CAT = {
  height: 0.5,
  parts: {
    body: {
      pivot: [0, 0, 0],
      boxes: [
        [-0.125, 0, -0.2, 0.125, 0.175, 0.05, 'iron'],
        [-0.075, 0.025, 0.05, 0.075, 0.2, 0.075, 'white'], // bib
      ],
    },
    head: { pivot: [0, 0.2, 0], boxes: catHeadBoxes(false) },
    earL: { pivot: [0.1, 0.425, 0], boxes: copy(catEar) },
    earR: { pivot: [-0.1, 0.425, 0], boxes: mirrorBoxes(catEar) },
    tail: { pivot: [0, 0.025, -0.2], boxes: copy(catTail) },
    legFL: { pivot: [0.075, 0.175, 0.1], boxes: copy(catLegF) },
    legFR: { pivot: [-0.075, 0.175, 0.1], boxes: mirrorBoxes(catLegF) },
    legBL: { pivot: [0.125, 0.125, -0.075], boxes: copy(catLegB) },
    legBR: { pivot: [-0.125, 0.125, -0.075], boxes: mirrorBoxes(catLegB) },
  },
};

// The loaf: body low and long, head down on the front paws, eyes shut, tail curled round the left side.
export function DOCK_CAT_NAP() {
  const pawF = [[-0.05, -0.075, -0.15, 0.05, 0, 0.05, 'white']];
  const legBNap = [
    [0, -0.075, -0.1, 0.05, 0.1, 0.05, 'iron'], // haunch
    [-0.05, -0.075, 0.05, 0.05, -0.025, 0.1, 'white'], // tucked paw
  ];
  const tailNap = [
    [-0.05, 0, -0.05, 0.1, 0.05, 0, 'iron'], // root, round the back
    [0.1, 0, -0.05, 0.15, 0.05, 0.25, 'iron'], // along the flank
    [0.1, 0, 0.25, 0.15, 0.05, 0.3, 'white'], // white tip near the nose
  ];
  return {
    height: 0.35,
    parts: {
      body: {
        pivot: [0, 0, 0],
        boxes: [
          [-0.15, 0, -0.25, 0.15, 0.15, 0.1, 'iron'],
          [-0.1, 0, 0.1, 0.1, 0.075, 0.125, 'white'],
        ],
      },
      head: { pivot: [0, 0.05, 0.2], boxes: catHeadBoxes(true) },
      earL: { pivot: [0.1, 0.275, 0.2], boxes: copy(catEar) },
      earR: { pivot: [-0.1, 0.275, 0.2], boxes: mirrorBoxes(catEar) },
      tail: { pivot: [0.1, 0.025, -0.25], boxes: tailNap },
      legFL: { pivot: [0.075, 0.075, 0.3], boxes: copy(pawF) },
      legFR: { pivot: [-0.075, 0.075, 0.3], boxes: mirrorBoxes(pawF) },
      legBL: { pivot: [0.15, 0.075, -0.1], boxes: copy(legBNap) },
      legBR: { pivot: [-0.15, 0.075, -0.1], boxes: mirrorBoxes(legBNap) },
    },
  };
}

// ================================================================= SEAL
// Rest pose: head and shoulders out of the water (origin = the waterline below the shoulders); the body below is real
// geometry so the scene can rise and dip the whole model.
const sealHead = [
  [-0.15, 0, -0.1, 0.15, 0.225, 0.15, 'pigeon'], // round cranium, 0.30 m wide
  [-0.1, 0.05, 0.15, 0.1, 0.15, 0.225, 'cream'], // pale muzzle pad, so the black nose reads
  [-0.05, 0.075, 0.225, 0.05, 0.15, 0.25, 'ink'], // big black nose
  [-0.075, 0, 0.15, 0.075, 0.05, 0.2, 'ink'], // mouth line under the muzzle
  ...pairBoxes([
    [0.025, 0.15, 0.15, 0.125, 0.225, 0.175, 'ink'], // big black eye, 0.10 m wide
    [0.1, 0.2, 0.175, 0.125, 0.225, 0.2, 'white'], // glint
    [0.05, 0.225, -0.05, 0.1, 0.25, 0, 'pigeon_dark'], // spot on the crown
    [0.15, 0.075, -0.05, 0.175, 0.125, 0, 'pigeon_dark'], // spot on the cheek
  ]),
  [-0.025, 0.225, 0.025, 0.025, 0.25, 0.075, 'pigeon_dark'], // spot between the eyes
];
const sealJaw = [[-0.075, -0.05, 0, 0.075, 0, 0.1, 'cream']];
const sealWhisker = [
  [0, 0.025, 0, 0.15, 0.05, 0.025, 'white'],
  [0, -0.025, 0, 0.15, 0, 0.025, 'white'],
  [0, -0.075, 0, 0.125, -0.05, 0.025, 'white'],
];
const sealFlipperRest = [
  [0, -0.15, -0.075, 0.05, 0, 0.1, 'pigeon_dark'],
  [0, -0.175, 0, 0.05, -0.15, 0.1, 'pigeon_dark'],
];
const sealTailFan = [
  [0.025, -0.025, -0.2, 0.2, 0.025, 0, 'pigeon_dark'],
  [-0.2, -0.025, -0.2, -0.025, 0.025, 0, 'pigeon_dark'],
  [-0.025, -0.025, -0.1, 0.025, 0.025, 0, 'pigeon_dark'],
];
export const SEAL = {
  height: 0.55,
  parts: {
    body: {
      pivot: [0, 0, 0],
      boxes: [
        [-0.2, 0, -0.25, 0.2, 0.3, 0.1, 'pigeon'], // shoulders and chest above the water
        [-0.125, 0, 0.1, 0.125, 0.25, 0.15, 'cream'], // pale chest
        [-0.1, 0.3, -0.2, -0.05, 0.325, -0.1, 'pigeon_dark'], // a spot on the back
        [-0.2, -0.4, -0.5, 0.2, 0, -0.25, 'pigeon'], // the rest of the body, under water
        [-0.2, -0.4, -0.25, 0.2, 0, 0.1, 'pigeon'],
        [-0.2, -0.45, -0.5, 0.2, -0.4, 0.1, 'cream'], // belly
      ],
    },
    head: { pivot: [0, 0.3, 0], boxes: copy(sealHead) },
    jaw: { pivot: [0, 0.325, 0.125], boxes: copy(sealJaw) },
    whiskerL: { pivot: [0.1, 0.4, 0.2], boxes: copy(sealWhisker) },
    whiskerR: { pivot: [-0.1, 0.4, 0.2], boxes: mirrorBoxes(sealWhisker) },
    flipperL: { pivot: [0.2, 0.2, 0], boxes: copy(sealFlipperRest) },
    flipperR: { pivot: [-0.2, 0.2, 0], boxes: mirrorBoxes(sealFlipperRest) },
    tail: { pivot: [0, -0.4, -0.5], boxes: copy(sealTailFan) },
  },
};
// Lying flat on the surface, head up. Same parts; only boxes and pivots differ.
const swimFlipper = [[0, -0.025, -0.1, 0.15, 0.025, 0.1, 'pigeon_dark']];
export const SEAL_SWIM = {
  height: 0.35,
  parts: {
    body: {
      pivot: [0, 0, 0],
      boxes: [
        [-0.2, -0.1, -0.5, 0.2, 0.1, 0.1, 'pigeon'],
        [-0.2, -0.2, -0.5, 0.2, -0.1, 0.1, 'cream'],
        [-0.1, 0.1, -0.4, -0.05, 0.125, -0.3, 'pigeon_dark'],
        [0.05, 0.1, -0.2, 0.1, 0.125, -0.1, 'pigeon_dark'],
        [-0.125, 0.05, 0.1, 0.125, 0.1, 0.15, 'cream'],
      ],
    },
    head: { pivot: [0, 0.1, 0.05], boxes: copy(sealHead) },
    jaw: { pivot: [0, 0.125, 0.175], boxes: copy(sealJaw) },
    whiskerL: { pivot: [0.1, 0.2, 0.25], boxes: copy(sealWhisker) },
    whiskerR: { pivot: [-0.1, 0.2, 0.25], boxes: mirrorBoxes(sealWhisker) },
    flipperL: { pivot: [0.2, -0.05, -0.05], boxes: copy(swimFlipper) },
    flipperR: { pivot: [-0.2, -0.05, -0.05], boxes: mirrorBoxes(swimFlipper) },
    tail: { pivot: [0, -0.05, -0.5], boxes: copy(sealTailFan) },
  },
};
// Rotation about x, right-hand rule: a negative angle tilts the face UP. jaw is its own part, so give it the head's
// rotation too and then open it by 'open' degrees (positive = lower jaw swings down) about its hinge.
export const BARK_POSE = { head: [-25, 'x'], jaw: [35, 'x'], jawOpenRelativeToHead: true };

// ================================================================= drawing (picture tool)
// Draws models as a 0.025 m cell map and only the cells with an open face, so nothing paints under its neighbour.
// items: [{ parts, x, y, z, scale, turns }] with x, y, z in METRES relative to the block `at`; turns = quarter turns.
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
    if (j < 0) continue; // below the deck / waterline
    if (!dirs.some(([a, b, c]) => !cells.has(key(i + a, j + b, k + c)))) continue;
    kit.detail(ax + i * c2, j * c2, az + k * c2, ax + (i + 1) * c2, (j + 1) * c2, az + (k + 1) * c2, colour);
  }
  kit.count('creature_boxes', boxCount);
}

// A small pier (pier_stone deck with a wet_plank rim) beside a patch of water, with creatures laid out 4 blocks apart:
// gulls z -6, crabs z -2, cat z 1, seals in the water z 8. 1 block = 0.5 m.
export function buildScene(kit, at) {
  const ax = Math.round(at.x);
  const az = Math.round(at.z);
  kit.fill(ax - 12, -3, az - 10, ax + 12, -1, az + 4, 'pier_stone'); // pier body
  kit.fill(ax - 12, 0, az - 10, ax + 12, 0, az + 3, 'pier_stone'); // deck
  kit.fill(ax - 12, 0, az + 4, ax + 12, 0, az + 4, 'wet_plank'); // rim on the water side
  kit.fill(ax - 12, -3, az + 5, ax + 12, -1, az + 13, 'water'); // basin
  for (const x of [-8, -4]) kit.fill(ax + x, 1, az - 6, ax + x, 2, az - 6, 'wet_plank'); // posts, top at 1.5 m
  const m = (b) => b * 0.5;
  const items = [
    { parts: GULL.parts, x: m(-8), y: 1.5, z: m(-6) },
    { parts: GULL.parts, x: m(-4), y: 1.5, z: m(-6), turns: 1 },
    { parts: GULL_FLYING.parts, x: m(0), y: 1.6, z: m(-6) }, // landing
    { parts: GULL_FLYING.parts, x: m(4), y: 2.6, z: m(-6) },
    { parts: GULL_FLYING.parts, x: m(8), y: 3.0, z: m(-6), turns: 3 },
  ];
  for (let n = 0; n < 5; n++) items.push({ parts: CRAB.parts, x: m(-8 + n * 4), y: 0.5, z: m(-2), turns: n === 1 ? 1 : n === 3 ? 3 : 0 });
  items.push({ parts: DOCK_CAT.parts, x: m(-4), y: 0.5, z: m(1) });
  items.push({ parts: DOCK_CAT_NAP().parts, x: m(4), y: 0.5, z: m(1) });
  items.push({ parts: SEAL.parts, x: m(-4), y: 0, z: m(8) });
  items.push({ parts: SEAL_SWIM.parts, x: m(0), y: 0, z: m(8) });
  items.push({ parts: SEAL.parts, x: m(4), y: 0, z: m(8), turns: 1 });
  drawCreatures(kit, at, items);
}

export function build(kit, at) {
  buildScene(kit, at);
}
