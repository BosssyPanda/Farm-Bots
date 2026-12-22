// Clockwork Workshop's Assembly Floor as scene objects: what a run puts on the parking strip and on the wall's counter. Written for
// the game from the brief (clockwork-workshop-brief.md sections 2 and 6, look-samples commit b452884 sizes); the sample has no run.
// The engine sends a method challenge's arguments and what it returned, and nothing in between, so the stage has only two things to
// show: machines parked on the strip's plates, each with a number plate (the array the case passed, then the array the method
// returned), and the two flip digits on the blueprint wall (a whole number the method returned). Metres; the scene origin is the island centre.
//
//   stage = { group, machines[12]: { group, plate, setValue(n | null) }, slotX(i), counter: { digits[2], show(n | null), flap(i) },
//             goldPlates[12], setFace(slot, text) }

import * as THREE from 'three';
import { GeoBuilder } from '../../voxels.mjs';

/** The 12 plates: 1 m each, x -6..6, z 0..1 (assemblyStage.js). */
export const STRIP = Object.freeze({ slots: 12, x0: -5.5, pitch: 1, z: 0.45 });
export const slotX = (i) => STRIP.x0 + i * STRIP.pitch;

const BODY_COLOURS = ['steel_blue', 'copper_cw', 'verdigris', 'brass', 'cloth_red', 'cloth_blue'];
const CELL = 0.085; // one cell of a number plate's 3 x 5 font, metres
const LIT = { emissive: 0.7, warm: 1, cool: 0 };

// A 3 x 5 font, row by row from the top, '#' = lit cell.
const FONT = {
  0: ['###', '#.#', '#.#', '#.#', '###'],
  1: ['.#.', '##.', '.#.', '.#.', '###'],
  2: ['###', '..#', '###', '#..', '###'],
  3: ['###', '..#', '###', '..#', '###'],
  4: ['#.#', '#.#', '###', '..#', '..#'],
  5: ['###', '#..', '###', '..#', '###'],
  6: ['###', '#..', '###', '#.#', '###'],
  7: ['###', '..#', '.#.', '.#.', '.#.'],
  8: ['###', '#.#', '###', '#.#', '###'],
  9: ['###', '#.#', '###', '..#', '###'],
  '-': ['...', '...', '###', '...', '...'],
};

/** The characters a number plate can show: up to 3 of them (the sign included). */
export const PLATE_CHARS = 3;
export const plateText = (n) => String(n);
export const fitsPlate = (n) => Number.isInteger(n) && plateText(n).length <= PLATE_CHARS;

const cache = new Map();
const cached = (key, make) => {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make()));
  return g;
};

/** One machine: 0.8 m wide, 1.3 m long, nose to the north (-z), its origin on the ground at its middle. One body colour. */
function machineGeometry(body) {
  return cached(`machine:${body}`, () => {
    const b = new GeoBuilder();
    for (const sx of [-1, 1]) for (const [z0, z1] of [[-0.5, -0.22], [0.2, 0.5]]) b.box(sx > 0 ? 0.3 : -0.46, 0, z0, sx > 0 ? 0.46 : -0.3, 0.32, z1, 'ink');
    b.box(-0.34, 0.18, -0.6, 0.34, 0.4, 0.62, 'iron');
    b.box(-0.36, 0.4, -0.34, 0.36, 0.7, 0.62, body);
    b.box(-0.3, 0.4, -0.64, 0.3, 0.6, -0.34, 'iron');
    b.box(-0.38, 0.7, -0.06, 0.38, 0.78, 0.62, body);
    b.box(-0.3, 0.5, -0.345, 0.3, 0.68, -0.34, 'window', { emissive: 0.8, warm: 1 });
    for (const x of [-0.22, 0.14]) b.box(x, 0.43, -0.67, x + 0.08, 0.53, -0.64, 'lantern', { emissive: 1, warm: 1 });
    b.box(0.18, 0.6, -0.5, 0.26, 0.98, -0.42, 'steel');
    b.box(0.36, 0.42, 0.05, 0.4, 0.62, 0.32, 'iron');
    b.box(0.4, 0.5, 0.12, 0.41, 0.55, 0.25, 'brass');
    return b.build();
  });
}

/** A number plate as a flat board with its characters lit on it; the board is `PLATE_CHARS` wide whatever it shows. */
function plateGeometry(text) {
  return cached(`plate:${text}`, () => {
    const b = new GeoBuilder();
    const width = PLATE_CHARS * 3 * CELL + (PLATE_CHARS - 1) * CELL;
    b.box(-width / 2 - 0.05, -0.04, -0.03, width / 2 + 0.05, 5 * CELL + 0.06, 0, 'ink');
    b.box(-width / 2 - 0.05, -0.04, -0.045, width / 2 + 0.05, -0.01, -0.03, 'brass');
    const used = text.length * 3 * CELL + (text.length - 1) * CELL;
    let x = -used / 2;
    for (const ch of text) {
      const rows = FONT[ch];
      for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (rows[r][c] === '#') b.box(x + c * CELL, (4 - r) * CELL, 0, x + (c + 1) * CELL, (5 - r) * CELL, 0.02, 'paper', LIT);
      x += 4 * CELL;
    }
    return b.build();
  });
}

/** A gold slab over one plate, lit for the win's wave. */
function goldGeometry() {
  return cached('gold', () => {
    const b = new GeoBuilder();
    b.box(-0.46, 0, -0.45, 0.46, 0.05, 0.45, 'brass', { emissive: 1, warm: 1 });
    return b.build();
  });
}

/** The wall counter's digit: 3 x 5 blocks of 0.5 m, the board's two digits at x 1.5..3.0 and 3.0..4.5 (assemblyStage.js). */
const DIGIT_BLOCK = 0.5;
export const COUNTER = Object.freeze({ x: [1.5, 3.0], y0: 1.0, z: -3.96 });
function digitGeometry(ch) {
  return cached(`digit:${ch}`, () => {
    const b = new GeoBuilder();
    const rows = FONT[ch];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (rows[r][c] === '#') b.box(c * DIGIT_BLOCK, (4 - r) * DIGIT_BLOCK, 0, (c + 1) * DIGIT_BLOCK, (5 - r) * DIGIT_BLOCK, 0.2, 'paper', { emissive: 0.7, warm: 1 });
    return b.build();
  });
}

export function createClockworkStage({ scene, materials }) {
  const group = new THREE.Group();
  group.name = 'assembly-floor';
  scene.add(group);

  const machines = [];
  for (let i = 0; i < STRIP.slots; i++) {
    const g = new THREE.Group();
    g.position.set(slotX(i), 0.05, STRIP.z);
    g.visible = false;
    const body = new THREE.Mesh(machineGeometry(BODY_COLOURS[i % BODY_COLOURS.length]), materials.block);
    body.castShadow = true;
    body.receiveShadow = true;
    body.userData.noPick = true;
    const plate = new THREE.Mesh(plateGeometry('0'), materials.block);
    plate.position.set(0, 0.78, 0.5);
    plate.rotation.x = -0.75; // leans toward the camera, which looks from the south
    plate.castShadow = false;
    plate.userData.noPick = true;
    g.add(body, plate);
    group.add(g);
    machines.push({
      group: g,
      body,
      plate,
      value: null,
      setValue(n) {
        this.value = n;
        if (n !== null) plate.geometry = plateGeometry(plateText(n));
      },
    });
  }

  const goldPlates = [];
  for (let i = 0; i < STRIP.slots; i++) {
    const m = new THREE.Mesh(goldGeometry(), materials.block);
    m.position.set(slotX(i), 0.04, 0.5);
    m.visible = false;
    m.userData.noPick = true;
    group.add(m);
    goldPlates.push(m);
  }

  // The counter: an ink board over the baked "00" (its rings stand 0.5 m proud), then two lit digits that flap when they change.
  const board = new THREE.Mesh(
    cached('counter-board', () => {
      const b = new GeoBuilder();
      b.box(1.5, 1.0, -4.5, 4.5, 3.5, -3.98, 'ink');
      return b.build();
    }),
    materials.block,
  );
  board.userData.noPick = true;
  group.add(board);
  const digits = COUNTER.x.map((x0) => {
    const mesh = new THREE.Mesh(digitGeometry('0'), materials.block);
    mesh.userData.noPick = true;
    // the pivot is the digit's middle height, so a flap squashes toward its middle
    const pivot = new THREE.Group();
    pivot.position.set(x0, COUNTER.y0 + 1.25, COUNTER.z);
    mesh.position.set(0, -1.25, 0);
    pivot.add(mesh);
    group.add(pivot);
    return { pivot, mesh, shown: '0' };
  });

  const counter = {
    digits,
    /** Sets the two digits at once (no flap): a whole number 0..99, or null for "00". */
    show(n) {
      const text = n === null ? '00' : String(n).padStart(2, '0');
      digits.forEach((d, i) => {
        d.shown = text[i];
        d.mesh.geometry = digitGeometry(text[i]);
        d.pivot.scale.y = 1;
      });
    },
    /** What a number would put on the digits, for a flap to aim at. */
    textOf: (n) => (n === null ? '00' : String(n).padStart(2, '0')),
    /** Both digits dark (a result the two digits cannot show): the board stays, nothing is lit on it. */
    setBlank(on) {
      for (const d of digits) d.mesh.visible = !on;
    },
  };

  return {
    group,
    machines,
    goldPlates,
    counter,
    slotX,
    digitGeometry,
    update() {},
  };
}
