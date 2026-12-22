// Hedge Maze's Call Rail as scene objects (D19, not in the look sample, where the rail's cubes were baked into the island): ONE marble
// call cube on the first slot of the rail with its floating number tag, and the gold value the win lifts to the Topiary Tree. Everything
// is drawn from what the engine really sent: the engine sends the harness's one call (method, arguments, returned value) and no
// call or return frames, so there is one cube, never a stack of invented ones. Metres; the scene origin is the island centre.
//
//   rail = createCallRail({ scene, materials, anchors })
//   rail.begin(argsText, reduced)          the cube drops onto slot 0 carrying its arguments (at once when reduced)
//   rail.finish(valueText, tone, reduced)  the call returned: the cube takes the tone ('gold' right, 'red' wrong or overflow), the tag the value
//   rail.overflow(reduced)                 the call blew the stack: red cube and a 300 ms shake of 0.1 m
//   rail.lift(to, seconds)                 the gold value leaves the cube for a point (the win); returns when it has arrived through onArrive
//   rail.whenReturned(fn)                  runs fn once the call has returned (now, if it has); a new begin() drops what was waiting
//   rail.rest()                            nothing on the rail
//   rail.update(dt)   rail.group   rail.slot (Vector3, the cube's foot)   rail.busy   rail.state() (what is shown, for tests and pictures)

import * as THREE from 'three';
import { GeoBuilder } from '../../voxels.mjs';

const CUBE = 0.94;
const RIM = 0.5; // the trough's rim height: the cube stands on it
const TAG_Y = 3.3; // the tag's centre above the rim: clear of the arch's lintel from the field camera
const DROP_FROM = 3;
const DROP_SECONDS = 0.38;
const SQUASH_SECONDS = 0.12;
const POP_SECONDS = 0.26;
const SHAKE_SECONDS = 0.3;
const SHAKE_METRES = 0.1;
const TAG_WIDTH_MAX = 3.6; // a long number never makes the tag wider than this
const PIXEL_MAX = 0.2;

// 3 x 5 block font: digits, a minus sign and a comma (the arguments of a call are written "6,4").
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
  ',': ['000', '000', '000', '010', '100'],
};

/** The characters a tag can show; anything else is cut before it reaches the font. */
export const TAG_CHARS = Object.keys(FONT).join('');
export const TAG_MAX_CHARS = 12;

const TONES = {
  call: { digits: 'cream', emissive: false, cube: 'marble' },
  gold: { digits: 'hat', emissive: true, cube: 'hat' },
  red: { digits: 'ramp_red', emissive: true, cube: 'ramp_red' },
};

/** The text a tag can draw: the engine's literal without a long's `L` suffix, only font characters, at most TAG_MAX_CHARS. */
export function tagText(literal) {
  const text = String(literal).replace(/L$/, '').replace(/\s+/g, '');
  return [...text].filter((ch) => FONT[ch]).slice(0, TAG_MAX_CHARS).join('');
}

/** The tag's boxes: a dark plate and the glyphs on its front (+z), centred on the origin, in metres. */
export function tagBoxes(text, tone) {
  const t = TONES[tone];
  const n = Math.max(1, text.length);
  const p = Math.min(PIXEL_MAX, TAG_WIDTH_MAX / (n * 4 + 0.5));
  const width = n * 3 * p + (n - 1) * p;
  const pad = 0.16;
  const out = [[-width / 2 - pad, -2.5 * p - pad, 0, width / 2 + pad, 2.5 * p + pad, 0.06, 'ink']];
  let x = -width / 2;
  for (const ch of text) {
    FONT[ch].forEach((row, r) => {
      let c = 0;
      while (c < 3) {
        if (row[c] !== '1') {
          c += 1;
          continue;
        }
        let e = c;
        while (e < 3 && row[e] === '1') e += 1;
        out.push([x + c * p, (2 - r - 0.5) * p, 0.06, x + e * p, (2 - r + 0.5) * p, 0.09, t.digits, t.emissive]);
        c = e;
      }
    });
    x += 4 * p;
  }
  return out;
}

function cubeBoxes(tone) {
  const h = CUBE / 2;
  return [
    [-h, 0, -h, h, CUBE, h, TONES[tone].cube, TONES[tone].emissive],
    [-h - 0.03, 0, -h - 0.03, h + 0.03, 0.07, h + 0.03, 'brass'],
    [-h - 0.03, CUBE - 0.07, -h - 0.03, h + 0.03, CUBE, h + 0.03, 'brass'],
  ];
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
const easeInOut = (k) => -(Math.cos(Math.PI * k) - 1) / 2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function createCallRail({ scene, materials, anchors }) {
  const a = anchors.railSlot0;
  const slot = new THREE.Vector3(a[0] * 0.5, RIM, (a[2] + 0.5) * 0.5); // the cube's foot: the middle of slot 0 on the rim
  const group = new THREE.Group();
  group.name = 'call-rail';
  group.visible = false;
  scene.add(group);

  const cubeMesh = new THREE.Mesh(geometryOf('cube-call', cubeBoxes('call')), materials.block);
  cubeMesh.castShadow = true;
  cubeMesh.receiveShadow = true;
  cubeMesh.userData.noPick = true;
  const body = new THREE.Group(); // the cube squashes and drops through this
  body.add(cubeMesh);
  const tagMesh = new THREE.Mesh(geometryOf('tag-1-call', tagBoxes('0', 'call')), materials.block);
  tagMesh.userData.noPick = true;
  tagMesh.castShadow = false;
  const tag = new THREE.Group();
  tag.add(tagMesh);
  tag.position.y = TAG_Y;
  const root = new THREE.Group();
  root.position.copy(slot);
  root.add(body, tag);
  group.add(root);

  // the gold value that travels to the tree
  const flightMesh = new THREE.Mesh(geometryOf('tag-1-gold', tagBoxes('0', 'gold')), materials.block);
  flightMesh.userData.noPick = true;
  const flight = new THREE.Group();
  flight.add(flightMesh);
  flight.visible = false;
  group.add(flight);

  const shown = { text: '', tone: 'call', cube: false, returned: false };
  let waiting = [];
  const anim = { drop: -1, pop: -1, shake: -1, flight: null };
  let t = 0;

  function setTag(text, tone) {
    shown.text = text;
    shown.tone = tone;
    tagMesh.geometry = geometryOf(`tag-${text}-${tone}`, tagBoxes(text, tone));
    cubeMesh.geometry = geometryOf(`cube-${tone}`, cubeBoxes(tone));
  }

  function rest() {
    group.visible = false;
    flight.visible = false;
    Object.assign(anim, { drop: -1, pop: -1, shake: -1, flight: null });
    body.position.set(0, 0, 0);
    body.scale.set(1, 1, 1);
    tag.position.set(0, TAG_Y, 0);
    tag.scale.setScalar(1);
    root.position.copy(slot);
    shown.cube = false;
    shown.text = '';
    shown.tone = 'call';
    shown.returned = false;
    waiting = [];
  }

  return {
    group,
    slot,
    rest,
    begin(argsText, reduced) {
      rest();
      group.visible = true;
      shown.cube = true;
      setTag(tagText(argsText) || '0', 'call');
      if (reduced) return;
      anim.drop = t;
      body.position.y = DROP_FROM;
      tag.position.y = TAG_Y + DROP_FROM;
    },
    finish(valueText, tone, reduced) {
      if (!shown.cube) {
        group.visible = true;
        shown.cube = true;
      }
      setTag(tagText(valueText) || '0', tone);
      if (!reduced) anim.pop = t;
      shown.returned = true;
      const run = waiting;
      waiting = [];
      for (const fn of run) fn();
    },
    whenReturned(fn) {
      if (shown.returned) fn();
      else waiting.push(fn);
    },
    overflow(reduced) {
      if (!shown.cube) {
        group.visible = true;
        shown.cube = true;
      }
      cubeMesh.geometry = geometryOf('cube-red', cubeBoxes('red'));
      shown.tone = 'red';
      if (!reduced) anim.shake = t;
      waiting = [];
    },
    /** The gold value leaves for `to` (metres) and is gone on arrival; `onArrive` is called then. Under reduced motion it never moves. */
    lift(to, seconds, onArrive) {
      if (!shown.cube || shown.text === '') return;
      flightMesh.geometry = geometryOf(`tag-${shown.text}-gold`, tagBoxes(shown.text, 'gold'));
      const from = new THREE.Vector3(slot.x, slot.y + TAG_Y + 0.4, slot.z);
      flight.position.copy(from);
      flight.scale.setScalar(1);
      flight.visible = true;
      anim.flight = { t0: t, seconds, from, to: new THREE.Vector3(to.x, to.y, to.z), onArrive };
    },
    update(dt) {
      t += dt;
      if (anim.drop >= 0) {
        const k = (t - anim.drop) / DROP_SECONDS;
        if (k < 1) {
          const y = DROP_FROM * (1 - easeOutCubic(clamp01(k)));
          body.position.y = y;
          tag.position.y = TAG_Y + y;
        } else {
          const s = (t - anim.drop - DROP_SECONDS) / SQUASH_SECONDS;
          body.position.y = 0;
          tag.position.y = TAG_Y;
          const squash = s < 1 ? 1 - 0.14 * Math.sin(Math.PI * clamp01(s)) : 1;
          body.scale.set(1 + (1 - squash) * 0.5, squash, 1 + (1 - squash) * 0.5);
          if (s >= 1) {
            anim.drop = -1;
            body.scale.set(1, 1, 1);
          }
        }
      }
      if (anim.pop >= 0) {
        const k = (t - anim.pop) / POP_SECONDS;
        tag.scale.setScalar(k < 1 ? 1 + 0.3 * Math.sin(Math.PI * clamp01(k)) : 1);
        tag.position.y = TAG_Y + (k < 1 ? 0.25 * Math.sin(Math.PI * clamp01(k)) : 0);
        if (k >= 1) anim.pop = -1;
      }
      if (anim.shake >= 0) {
        const k = (t - anim.shake) / SHAKE_SECONDS;
        root.position.x = slot.x + (k < 1 ? SHAKE_METRES * Math.sin(k * Math.PI * 10) * (1 - k) : 0);
        if (k >= 1) anim.shake = -1;
      }
      const f = anim.flight;
      if (f !== null) {
        const k = clamp01((t - f.t0) / f.seconds);
        const e = easeInOut(k);
        flight.position.set(f.from.x + (f.to.x - f.from.x) * e, f.from.y + (f.to.y - f.from.y) * e + Math.sin(Math.PI * e) * 6, f.from.z + (f.to.z - f.from.z) * e);
        flight.scale.setScalar(1 - 0.55 * e);
        if (k >= 1) {
          anim.flight = null;
          flight.visible = false;
          if (f.onArrive) f.onArrive();
        }
      }
    },
    get busy() {
      return anim.drop >= 0 || anim.pop >= 0 || anim.shake >= 0 || anim.flight !== null;
    },
    state() {
      return { visible: group.visible, text: shown.text, tone: shown.tone, returned: shown.returned, flying: anim.flight !== null };
    },
  };
}
