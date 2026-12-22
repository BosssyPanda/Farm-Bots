// Ported from the founder-approved look sample (look-samples commit 59f111a, blocky/islands/hedge/creatures.js), option B only. Changes: D0 (imports end in .mjs, shared/ one level up). To re-sync: copy the file again and re-apply the named changes.
// Hedge Maze creatures as plain data (no three.js, no DOM), in METRES, the format of blocky/islands/market/creatures.js.
// Origin = the ground point between the feet, y up, they face +z. Left is +x.
// Every box is [x0, y0, z0, x1, y1, z1, colourName, emissive?] relative to its part's pivot; every edge is on the 0.05 m lattice.
// Boxes inside one part never overlap in volume (checked by creaturesCheck.mjs).
//
// Models (height = tallest point from the ground):
//   HEDGEHOG       0.4 m   walking, 0.5 m long: body (the spine coat), head (pivot at the neck), legFL, legFR, legBL, legBR (pivot at the hip)
//   HEDGEHOG_BALL  0.30 m  curled up, a ball 0.3 m across: one part, body (the game scales it from the walking pose over ~0.3 s)
//   OWL            0.575 m perched (with the ear tufts): body (wings folded), head (pivot at the neck: turn it about y), tail
// Colours used: plank_dark, timber, path, sand, fur, ink, white, blush, hat, ginger, donkey, donkey_dark, donkey_muzzle, brass.
// Exports: HEDGEHOG, HEDGEHOG_BALL, OWL, hedgehogModel(), hedgehogBallModel(), owlModel() (fresh deep copies), drawCreatures (see
// landmarkKit.js drawParts), build(kit, at) for the picture tool: a row of 2 hedgehogs, 1 ball, 1 owl on a 0.5 m perch block.

import { helpers, drawParts, solidify } from './landmarkKit.mjs';

const one = (x0, y0, z0, x1, y1, z1, c, e) => [[x0, y0, z0, x1, y1, z1, c, e]];
const flat = (list) => list.flat(1);

// ================================================================= HEDGEHOG (walking)
// The coat is the whole back: dark brown with pale spine tips, a bold shape so it reads at 6 pixels per block.
const hogBody = flat([
  one(-0.15, 0.1, -0.25, 0.15, 0.2, 0.1, 'plank_dark'), // lower coat
  one(-0.125, 0.2, -0.25, 0.125, 0.3, 0.05, 'plank_dark'), // upper coat
  one(-0.1, 0.3, -0.2, 0.1, 0.35, 0.0, 'timber'), // spiny crest
  one(-0.15, 0.1, 0.1, 0.15, 0.15, 0.15, 'fur'), // pale belly line at the front
  one(-0.1, 0.1, 0.1, 0.1, 0.2, 0.15, 'fur'), // chest
  // pale spine tips, a deliberate scatter (not noise: two rows each side and a ridge)
  one(-0.15, 0.2, -0.2, -0.1, 0.25, -0.15, 'path'),
  one(0.1, 0.2, -0.2, 0.15, 0.25, -0.15, 'path'),
  one(-0.15, 0.15, -0.1, -0.1, 0.2, -0.05, 'path'),
  one(0.1, 0.15, -0.1, 0.15, 0.2, -0.05, 'path'),
  one(-0.125, 0.25, 0.0, -0.075, 0.3, 0.05, 'path'),
  one(0.075, 0.25, 0.0, 0.125, 0.3, 0.05, 'path'),
  one(-0.05, 0.35, -0.15, 0.0, 0.4, -0.1, 'sand'),
  one(0.0, 0.3, -0.05, 0.05, 0.35, 0.0, 'sand'),
  one(-0.1, 0.25, -0.25, -0.05, 0.3, -0.2, 'path'),
  one(0.05, 0.25, -0.25, 0.1, 0.3, -0.2, 'path'),
]);
// head: pivot at the neck (0, 0.15, 0.12). Big pale snout, a black nose, big eyes with a white glint.
const hogHead = flat([
  one(-0.1, -0.05, 0.0, 0.1, 0.1, 0.1, 'fur'), // skull
  one(-0.075, -0.05, 0.1, 0.075, 0.05, 0.2, 'fur'), // snout
  one(-0.05, -0.025, 0.2, 0.05, 0.025, 0.25, 'ink'), // nose
  one(0.05, 0.025, 0.1, 0.1, 0.1, 0.15, 'ink'), // eye L
  one(-0.1, 0.025, 0.1, -0.05, 0.1, 0.15, 'ink'), // eye R
  one(0.075, 0.075, 0.15, 0.1, 0.1, 0.175, 'white'), // glints
  one(-0.1, 0.075, 0.15, -0.075, 0.1, 0.175, 'white'),
  one(0.075, 0.1, 0.0, 0.125, 0.15, 0.05, 'blush'), // ears
  one(-0.125, 0.1, 0.0, -0.075, 0.15, 0.05, 'blush'),
  one(-0.1, 0.1, 0.0, 0.1, 0.15, 0.1, 'plank_dark'), // brow fringe of spines
]);
const hogLeg = () => one(-0.025, -0.1, -0.025, 0.025, 0, 0.025, 'timber');
export const HEDGEHOG = {
  height: 0.4,
  parts: {
    body: { pivot: [0, 0, 0], boxes: solidify(hogBody) },
    head: { pivot: [0, 0.15, 0.1], boxes: solidify(hogHead) },
    legFL: { pivot: [0.1, 0.1, 0.05], boxes: hogLeg() },
    legFR: { pivot: [-0.1, 0.1, 0.05], boxes: hogLeg() },
    legBL: { pivot: [0.1, 0.1, -0.15], boxes: hogLeg() },
    legBR: { pivot: [-0.1, 0.1, -0.15], boxes: hogLeg() },
  },
};

// ================================================================= HEDGEHOG_BALL (curled)
const ball = flat([
  one(-0.1, 0, -0.1, 0.1, 0.05, 0.1, 'timber'), // underside
  one(-0.15, 0.05, -0.15, 0.15, 0.2, 0.15, 'plank_dark'),
  one(-0.1, 0.2, -0.1, 0.1, 0.25, 0.1, 'plank_dark'),
  one(-0.05, 0.25, -0.05, 0.05, 0.3, 0.05, 'timber'),
  // pale spine tips studded round it
  one(-0.2, 0.1, -0.05, -0.15, 0.15, 0.05, 'path'),
  one(0.15, 0.1, -0.05, 0.2, 0.15, 0.05, 'path'),
  one(-0.05, 0.1, 0.15, 0.05, 0.15, 0.2, 'path'),
  one(-0.05, 0.1, -0.2, 0.05, 0.15, -0.15, 'path'),
  one(-0.1, 0.2, -0.15, -0.05, 0.25, -0.1, 'sand'),
  one(0.05, 0.2, 0.1, 0.1, 0.25, 0.15, 'sand'),
  one(0.05, 0.2, -0.1, 0.1, 0.25, -0.05, 'sand'),
  one(-0.1, 0.2, 0.05, -0.05, 0.25, 0.1, 'sand'),
  one(-0.15, 0.15, 0.1, -0.1, 0.2, 0.15, 'path'),
  one(0.1, 0.15, -0.15, 0.15, 0.2, -0.1, 'path'),
  one(-0.025, 0.3, -0.025, 0.025, 0.35, 0.025, 'path'),
  // a sliver of the face where the ball is not quite closed
  one(-0.05, 0.05, 0.15, 0.05, 0.1, 0.2, 'fur'),
  one(-0.025, 0.075, 0.2, 0.025, 0.1, 0.225, 'ink'),
]);
export const HEDGEHOG_BALL = { height: 0.35, parts: { body: { pivot: [0, 0, 0], boxes: solidify(ball) } } };

// ================================================================= OWL (perched)
const owlBody = flat([
  one(-0.125, 0.05, -0.1, 0.125, 0.3, 0.1, 'donkey'), // body
  one(-0.075, 0.05, 0.1, 0.075, 0.25, 0.125, 'donkey_muzzle'), // chest
  one(-0.05, 0.1, 0.125, 0.025, 0.15, 0.15, 'donkey'), // feather bars on the chest
  one(-0.025, 0.2, 0.125, 0.05, 0.25, 0.15, 'donkey'),
  one(0.125, 0.1, -0.075, 0.15, 0.3, 0.075, 'donkey_dark'), // wings folded
  one(-0.15, 0.1, -0.075, -0.125, 0.3, 0.075, 'donkey_dark'),
  one(-0.1, 0.0, 0.0, -0.05, 0.05, 0.1, 'ginger'), // feet
  one(0.05, 0.0, 0.0, 0.1, 0.05, 0.1, 'ginger'),
]);
const owlHead = flat([
  one(-0.15, 0, -0.125, 0.15, 0.2, 0.125, 'donkey'), // head
  one(-0.125, 0.025, 0.125, 0.125, 0.175, 0.15, 'donkey_muzzle'), // face disc
  one(0.025, 0.075, 0.15, 0.1, 0.15, 0.175, 'hat'), // eyes: big gold discs
  one(-0.1, 0.075, 0.15, -0.025, 0.15, 0.175, 'hat'),
  one(0.05, 0.1, 0.175, 0.075, 0.125, 0.2, 'ink'), // pupils
  one(-0.075, 0.1, 0.175, -0.05, 0.125, 0.2, 'ink'),
  one(-0.025, 0.05, 0.15, 0.025, 0.1, 0.2, 'ginger'), // beak
  one(0.075, 0.2, -0.05, 0.15, 0.275, 0.05, 'donkey_dark'), // ear tufts
  one(-0.15, 0.2, -0.05, -0.075, 0.275, 0.05, 'donkey_dark'),
]);
export const OWL = {
  height: 0.575,
  parts: {
    body: { pivot: [0, 0, 0], boxes: solidify(owlBody) },
    head: { pivot: [0, 0.3, 0], boxes: solidify(owlHead) },
    tail: { pivot: [0, 0.1, -0.1], boxes: one(-0.075, -0.05, -0.15, 0.075, 0.1, 0, 'donkey_dark') },
  },
};

const copy = (m) => JSON.parse(JSON.stringify(m));
export const hedgehogModel = () => copy(HEDGEHOG);
export const hedgehogBallModel = () => copy(HEDGEHOG_BALL);
export const owlModel = () => copy(OWL);
export { drawParts as drawCreatures };

// ================================================================= picture tool
export function build(kit, at) {
  const { D } = helpers(kit, at);
  const turn = 0;
  D(-3, 0, -2, 3, 0.5, 2, 'grass_dry'); // a lawn patch the creatures stand on (0.25 m up)
  const items = [
    { parts: HEDGEHOG.parts, x: -0.9, y: 0.25, z: 0, turns: turn },
    { parts: HEDGEHOG.parts, x: -0.3, y: 0.25, z: 0.2, turns: 1 },
    { parts: HEDGEHOG_BALL.parts, x: 0.3, y: 0.25, z: 0.1 },
    { parts: OWL.parts, x: 1.0, y: 0.25, z: 0 },
  ];
  drawParts(kit, at, items);
}
