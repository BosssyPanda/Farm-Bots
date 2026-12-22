// Archive Tower's stage as scene objects (D26, not in the look sample, where the Ledger Floor's cells were baked into the island): the file's
// name tag over the folder rack, the Result Wall's lit digits, and the wax seal the win thumps onto the wall. Everything is drawn from what the
// engine really sent: a run's reply is ONE visible call (the method, its arguments, what it returned, what the checks expected) and one end
// frame, with no read or write frames, so there is no line-by-line show of the file here and nothing invented in between. Metres; the scene
// origin is the island centre.
//
//   wall = createResultWall({ scene, materials })
//   wall.show(text, tone, reduced)    clears the wall's old cells and builds `text` (digits, '-', 'X') column by column, left to right;
//                                     tone 'call' (cream: the call returned what the checks expected, the verdict is not known yet) or 'red'
//   wall.gild()                       the pass: the digits turn gold at once, or when they land if they have not yet
//   wall.rest()                       the wall as the island arrives (its painted cells)
//   tag = createFileTag({ scene, materials, anchors })
//   tag.show(name, reduced)           the file's name on a plate over the open drawer of the folder rack (pops in; at once when reduced)
//   tag.rest()
//   seal = createSeal({ scene, materials })
//   seal.thump(reduced)               the 2.4 m wax seal scales 0 to 1.1 to 1.0 in 300 ms onto the wall (at once when reduced)
//   seal.rest()
//   every object has update(dt), group, busy and state() (what is shown, for tests and pictures)

import * as THREE from 'three';
import { GeoBuilder } from '../../voxels.mjs';

const BLOCK = 0.5;

// 3 x 5 block font: the digits, a minus sign, a dot, and the capital letters a file name needs.
const FONT = {
  0: ['111', '101', '101', '101', '111'],
  1: ['010', '110', '010', '010', '111'],
  2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '111', '001', '111'],
  4: ['101', '101', '111', '001', '001'],
  5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'],
  7: ['111', '001', '001', '010', '010'],
  8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'],
  '-': ['000', '000', '111', '000', '000'],
  '.': ['000', '000', '000', '000', '010'],
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '010'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'],
  N: ['111', '101', '101', '101', '101'],
  O: ['111', '101', '101', '101', '111'],
  P: ['110', '101', '110', '100', '100'],
  Q: ['111', '101', '101', '111', '001'],
  R: ['110', '101', '110', '101', '101'],
  S: ['111', '100', '111', '001', '111'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'],
  W: ['101', '101', '111', '111', '101'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
  _: ['000', '000', '000', '000', '111'],
};

/** The characters the font draws. */
export const FONT_CHARS = Object.keys(FONT).join('');
/** A file name longer than this shows its first characters only. */
export const NAME_MAX_CHARS = 14;
/** The Result Wall is 16 cells wide: a returned number or file result is at most 3 glyphs (3 cells each and a gap), on the left; the seal takes the right end. */
export const WALL_MAX_CHARS = 3;
export const WALL_COLUMNS = 16;

/** The Result Wall's text for a returned literal: the engine's `-1` or `27` (a long's `L` suffix off); anything the font cannot draw is cut. */
export function wallText(literal) {
  const text = String(literal).replace(/L$/, '').replace(/\s+/g, '');
  return [...text].filter((ch) => FONT[ch]).slice(0, WALL_MAX_CHARS).join('');
}

/** The file name a call's first argument names: the literal "monday.txt" (quotes off), upper case for the font, cut to NAME_MAX_CHARS. Null when it is no string literal. */
export function fileNameOf(literal) {
  const m = /^"((?:[^"\\]|\\.)*)"$/.exec(String(literal).trim());
  if (m === null) return null;
  const name = [...m[1].toUpperCase()].filter((ch) => FONT[ch]).slice(0, NAME_MAX_CHARS).join('');
  return name === '' ? null : name;
}

const TONES = {
  call: { cell: 'cream', emissive: false },
  gold: { cell: 'glow_amber', emissive: true },
  red: { cell: 'ramp_red', emissive: true },
};

/** The columns of a text's glyphs as 5-bit rows, one array per wall column; gaps between glyphs are empty columns. */
export function wallColumns(text) {
  const columns = [];
  [...text].forEach((ch, i) => {
    if (i > 0) columns.push([0, 0, 0, 0, 0]);
    for (let c = 0; c < 3; c++) columns.push(FONT[ch].map((row) => (row[c] === '1' ? 1 : 0)));
  });
  return columns;
}

const geometries = new Map();
function geometryOf(key, boxes) {
  let g = geometries.get(key);
  if (!g) {
    const b = new GeoBuilder();
    for (const [x0, y0, z0, x1, y1, z1, colour, emissive] of boxes) b.box(x0, y0, z0, x1, y1, z1, colour, emissive ? { emissive: 1, warm: 1 } : {});
    g = b.build();
    geometries.set(key, g);
  }
  return g;
}

const easeOutCubic = (k) => 1 - (1 - k) ** 3;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const meshOf = (geometry, materials) => {
  const mesh = new THREE.Mesh(geometry, materials.block);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.userData.noPick = true;
  return mesh;
};

// ---------------------------------------------------------------------------------------------------------------- the Result Wall
// The wall (ledger.js resultWall): 16 cells of 0.5 m at x -8..7 blocks, its board at z -2 blocks, the painted cells of the sample on the board's
// front at z -1..-0.8 blocks, rows y 2..6 in use. A cover slab in front of them hides the painted cells while a run's result shows.
const WALL = { x0: -8, z: -1, rows: [6, 5, 4, 3, 2], yTop: 8 };
const COVER_Z0 = WALL.z - 0.02;
const COVER_Z1 = WALL.z + 0.26;
const CELL_Z1 = COVER_Z1 + 0.3;
const COLUMN_SECONDS = 0.07;
const POP_SECONDS = 0.14;

function coverBoxes() {
  const boxes = [[WALL.x0, 1, COVER_Z0, WALL.x0 + WALL_COLUMNS, WALL.yTop, COVER_Z1, 'strata_slate']];
  for (let c = 0; c < WALL_COLUMNS; c++) for (const y of WALL.rows) boxes.push([WALL.x0 + c + 0.12, y + 0.12, COVER_Z1, WALL.x0 + c + 0.88, y + 0.88, COVER_Z1 + 0.06, 'roof_slate_cap']);
  return boxes.map(([x0, y0, z0, x1, y1, z1, c]) => [x0 * BLOCK, y0 * BLOCK, z0 * BLOCK, x1 * BLOCK, y1 * BLOCK, z1 * BLOCK, c]);
}

function columnBoxes(bits, tone) {
  const t = TONES[tone];
  const out = [];
  bits.forEach((on, g) => {
    if (!on) return;
    const y = WALL.rows[g];
    out.push([0.08 * BLOCK, y * BLOCK + 0.08 * BLOCK, 0, 0.92 * BLOCK, (y + 0.92) * BLOCK, (CELL_Z1 - COVER_Z1 + 0.1) * BLOCK, t.cell, t.emissive]);
  });
  return out;
}

export function createResultWall({ scene, materials }) {
  const group = new THREE.Group();
  group.name = 'result-wall';
  group.visible = false;
  scene.add(group);
  const cover = meshOf(geometryOf('wall-cover', coverBoxes()), materials);
  group.add(cover);
  let columns = [];
  const shown = { text: '', tone: 'call', cleared: false };
  let gilded = false; // the run passed: cream digits are gold, whether they are on the wall yet or land later
  let t = 0;

  function clearColumns() {
    for (const col of columns) col.mesh.removeFromParent();
    columns = [];
  }

  function rest() {
    clearColumns();
    group.visible = false;
    shown.text = '';
    shown.tone = 'call';
    shown.cleared = false;
    gilded = false;
  }

  return {
    group,
    rest,
    /** `text` is what wallText() returned; tone 'gold' (the call returned what the checks expected) or 'red'. */
    show(text, tone, reduced) {
      clearColumns();
      group.visible = true;
      shown.cleared = true;
      if (tone === 'call' && gilded) tone = 'gold';
      shown.text = text;
      shown.tone = tone;
      const cols = wallColumns(text);
      const start = 0;
      cols.forEach((bits, i) => {
        if (!bits.some((b) => b === 1)) return;
        const mesh = meshOf(geometryOf(`col-${bits.join('')}-${tone}`, columnBoxes(bits, tone)), materials);
        mesh.position.set((WALL.x0 + start + i) * BLOCK, 0, COVER_Z1 * BLOCK);
        mesh.scale.z = reduced ? 1 : 0.001;
        group.add(mesh);
        columns.push({ mesh, at: t + i * COLUMN_SECONDS });
      });
      if (reduced) columns.forEach((col) => (col.at = -Infinity));
    },
    gild() {
      gilded = true;
      if (shown.tone !== 'call' || shown.text === '') return;
      this.show(shown.text, 'gold', true);
    },
    update(dt) {
      t += dt;
      for (const col of columns) {
        if (col.mesh.scale.z >= 1) continue;
        const k = clamp01((t - col.at) / POP_SECONDS);
        col.mesh.scale.z = Math.max(0.001, easeOutCubic(k) * (1 + 0.25 * Math.sin(Math.PI * k)));
        if (k >= 1) col.mesh.scale.z = 1;
      }
    },
    get busy() {
      return columns.some((col) => col.mesh.scale.z < 1);
    },
    state() {
      return { visible: group.visible, text: shown.text, tone: shown.tone, cells: columns.length };
    },
  };
}

// ------------------------------------------------------------------------------------------------------------------- the file tag
const TAG_WIDTH_MAX = 3.4;
const TAG_PIXEL_MAX = 0.1;
const TAG_POP_SECONDS = 0.3;

/** The tag's boxes: a dark plate with a brass rim and the name's glyphs on its front (+z), centred on the origin, in metres. */
export function nameBoxes(name) {
  const n = Math.max(1, name.length);
  const p = Math.min(TAG_PIXEL_MAX, TAG_WIDTH_MAX / (n * 4 + 0.5));
  const width = n * 3 * p + (n - 1) * p;
  const pad = 0.2;
  const hw = width / 2 + pad;
  const hh = 2.5 * p + pad;
  const out = [
    [-hw - 0.05, -hh - 0.05, -0.02, hw + 0.05, hh + 0.05, 0.05, 'brass'],
    [-hw, -hh, 0, hw, hh, 0.08, 'ink'],
  ];
  let x = -width / 2;
  for (const ch of name) {
    FONT[ch].forEach((row, r) => {
      let c = 0;
      while (c < 3) {
        if (row[c] !== '1') {
          c += 1;
          continue;
        }
        let e = c;
        while (e < 3 && row[e] === '1') e += 1;
        out.push([x + c * p, (2 - r - 0.5) * p, 0.08, x + e * p, (2 - r + 0.5) * p, 0.11, 'parchment', true]);
        c = e;
      }
    });
    x += 4 * p;
  }
  return out;
}

export function createFileTag({ scene, materials, anchors }) {
  // Over the folder rack's open drawer: its anchor is in absolute blocks (x, y, z).
  const a = anchors.rackOpenDrawer;
  const at = new THREE.Vector3(a[0] * BLOCK + 1.9, 2.6, a[2] * BLOCK + 0.4);
  const group = new THREE.Group();
  group.name = 'file-tag';
  group.visible = false;
  group.position.copy(at);
  scene.add(group);
  const mesh = meshOf(geometryOf('name-', nameBoxes('A')), materials);
  group.add(mesh);
  // two thin brass stays from the plate down to the drawer, so it reads as the drawer's own label
  const shown = { name: '' };
  let popAt = -1;
  let t = 0;
  return {
    group,
    at,
    rest() {
      group.visible = false;
      group.scale.setScalar(1);
      shown.name = '';
      popAt = -1;
    },
    show(name, reduced) {
      shown.name = name;
      mesh.geometry = geometryOf(`name-${name}`, nameBoxes(name));
      group.visible = true;
      if (reduced) {
        group.scale.setScalar(1);
        popAt = -1;
        return;
      }
      popAt = t;
      group.scale.setScalar(0.01);
    },
    update(dt) {
      t += dt;
      if (popAt < 0) return;
      const k = clamp01((t - popAt) / TAG_POP_SECONDS);
      group.scale.setScalar(Math.max(0.01, easeOutCubic(k) * (1 + 0.15 * Math.sin(Math.PI * k))));
      if (k >= 1) {
        popAt = -1;
        group.scale.setScalar(1);
      }
    },
    get busy() {
      return popAt >= 0;
    },
    state() {
      return { visible: group.visible, name: shown.name };
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------------- the wax seal
const SEAL_RADIUS = 1.2;
const SEAL_THUMP_SECONDS = 0.3;
const SEAL_CELL = 0.2;

function sealBoxes() {
  const out = [];
  const n = Math.round(SEAL_RADIUS / SEAL_CELL);
  for (let j = -n; j < n; j++) {
    for (let i = -n; i < n; i++) {
      const cx = (i + 0.5) * SEAL_CELL;
      const cy = (j + 0.5) * SEAL_CELL;
      const d = Math.hypot(cx, cy);
      if (d > SEAL_RADIUS) continue;
      const ring = d > SEAL_RADIUS - 0.4 && d < SEAL_RADIUS - 0.2;
      out.push([i * SEAL_CELL, j * SEAL_CELL, 0, (i + 1) * SEAL_CELL, (j + 1) * SEAL_CELL, ring ? 0.12 : d > SEAL_RADIUS - 0.2 ? 0.2 : 0.18, ring ? 'ramp_red' : 'oxblood']);
    }
  }
  // a brass quill-and-ledger mark in the middle: a bar and a nib
  out.push([-0.4, -0.1, 0.18, 0.4, 0.1, 0.26, 'brass'], [-0.1, -0.4, 0.18, 0.1, 0.4, 0.26, 'brass']);
  return out;
}

export function createSeal({ scene, materials, anchors }) {
  const a = anchors.resultWall; // the wall's centre on its front face (absolute blocks)
  const group = new THREE.Group();
  group.name = 'wax-seal';
  group.visible = false;
  // at the wall's right end, so the digits (left-aligned, at most 3 glyphs = 11 of the 16 cells) stay readable; it stands just proud of the cells
  group.position.set(a[0] * BLOCK + 2.75, 2.25, a[2] * BLOCK + 0.1);
  scene.add(group);
  const mesh = meshOf(geometryOf('seal', sealBoxes()), materials);
  mesh.castShadow = true;
  group.add(mesh);
  let thumpAt = -1;
  let t = 0;
  return {
    group,
    rest() {
      group.visible = false;
      group.scale.setScalar(1);
      thumpAt = -1;
    },
    thump(reduced) {
      group.visible = true;
      if (reduced) {
        group.scale.setScalar(1);
        thumpAt = -1;
        return;
      }
      thumpAt = t;
      group.scale.setScalar(0.001);
    },
    update(dt) {
      t += dt;
      if (thumpAt < 0) return;
      const k = clamp01((t - thumpAt) / SEAL_THUMP_SECONDS);
      // 0 to 1.1 to 1.0: out to 1.1 over the first 70 percent, then back to 1.0
      const s = k < 0.7 ? 1.1 * easeOutCubic(k / 0.7) : 1.1 - 0.1 * ((k - 0.7) / 0.3);
      group.scale.setScalar(Math.max(0.001, s));
      if (k >= 1) {
        thumpAt = -1;
        group.scale.setScalar(1);
      }
    },
    get busy() {
      return thumpAt >= 0;
    },
    state() {
      return { visible: group.visible };
    },
  };
}
