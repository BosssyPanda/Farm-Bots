// The Mill Floor's movable parts as three.js groups (new file, not in the look sample; the sample draws them baked, at rest). Everything the
// player's run moves is here: the 14 tape sacks and their run notches, the 7 brass count plates, the 8 job sacks with their priority
// stripes, arrival dots and value tags, the cipher wheel's inner ring, a slip for the order hatch, and the Control Post's shutters, flyball
// governor, gauge needle and thermometer column. At rest (`rest()`) they stand in the sample's pose (stage.mjs's TAPE, RUNS, JOBS), so the arrival
// looks exactly as the picked picture. Metres; the deck is centred on (0, 0, 5); +z is south. Parts that repeat share one geometry (the
// batcher draws them as instances), and every part takes one baked light per zone (the worker sampled it, build.mjs).
import * as THREE from 'three';
import { GeoBuilder } from '../../voxels.mjs';
import { sack } from './kitx.mjs';
import { TAPE, SACK_COLOUR, JOBS, REST_RUNS, DECK } from './stage.mjs';

const B = 0.5;
export const TAPE_SLOTS = 14;
export const PLATE_SLOTS = 7;
export const LANE_SLOTS = 8;
export const MAX_STROKES = 9;
export const SACK_KEYS = ['flour', 'hay', 'barley', 'sail_indigo'];
const POST = { x0: 20, z0: 5 }; // controlPost (22, 7): x0 = 20, z0 = 5 blocks
const WHEEL = { x: -9, z: 14 };
const HATCH = { x: -1, z: 14.5 };

function recorder() {
  const boxes = [];
  return { boxes, detail: (x0, y0, z0, x1, y1, z1, colour, opts = {}) => boxes.push([x0, y0, z0, x1, y1, z1, colour, opts.emissive ? 1 : 0]) };
}

export function createMoveStage({ scene, materials, light }) {
  const root = new THREE.Group();
  root.name = 'mill-floor-parts';
  scene.add(root);
  const geoCache = new Map();
  const lightOf = (zone) => light[zone] || [0, 0];
  function geo(key, zone, boxes) {
    const id = `${zone}|${key}`;
    let g = geoCache.get(id);
    if (!g) {
      const [warm, cool] = lightOf(zone);
      const b = new GeoBuilder();
      for (const [x0, y0, z0, x1, y1, z1, colour, emissive] of boxes) {
        if (emissive) b.box(x0 * B, y0 * B, z0 * B, x1 * B, y1 * B, z1 * B, colour, { emissive: 1, warm: 1 });
        else b.box(x0 * B, y0 * B, z0 * B, x1 * B, y1 * B, z1 * B, colour, { warm, cool });
      }
      g = b.build();
      geoCache.set(id, g);
    }
    return g;
  }
  function mesh(g, parent, { shadow = true } = {}) {
    const m = new THREE.Mesh(g, materials.block);
    m.castShadow = shadow;
    m.receiveShadow = true;
    m.userData.noPick = true;
    parent.add(m);
    return m;
  }
  const group = (name, x, y, z, parent = root) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x * B, y * B, z * B);
    parent.add(g);
    return g;
  };

  // ---------------------------------------------------------------- the tape: 14 sacks, 13 notches
  const sackGeo = Object.fromEntries(SACK_KEYS.map((key) => {
    const r = recorder();
    sack(r, 0, 0, 0, key, { w: 1.5, d: 1.3, h: 1.5 });
    return [key, geo(`sack-${key}`, 'tape', r.boxes)];
  }));
  const notchGeo = geo('notch', 'tape', [[0, 0.25, 2.0, 0.12, 0.95, 4.0, 'iron', 0]]);
  const tapeSlots = Array.from({ length: TAPE_SLOTS }, (_, i) => {
    const x = DECK.x0 + i * 2;
    const g = group(`tape-${i}`, x + 0.25, 1.15, 2.55);
    const meshes = Object.fromEntries(SACK_KEYS.map((key) => [key, mesh(sackGeo[key], g)]));
    const notchG = group(`notch-${i}`, x - 0.06, 0, 0);
    const notch = mesh(notchGeo, notchG, { shadow: false });
    return { group: g, meshes, notch, notchGroup: notchG, x };
  });
  const tape = {
    count: TAPE_SLOTS,
    /** The sack of slot i is the block colour `key` (one of SACK_KEYS), or none. */
    set(i, key) {
      const slot = tapeSlots[i];
      slot.group.visible = key !== null;
      for (const k of SACK_KEYS) slot.meshes[k].visible = k === key;
    },
    notch(i, on) {
      tapeSlots[i].notchGroup.visible = !!on;
    },
    /** A slot's centre on the deck in metres (x, y, z). */
    at(i) {
      return new THREE.Vector3((DECK.x0 + i * 2 + 1) * B, 1.15 * B, 3 * B);
    },
    slotGroup: (i) => tapeSlots[i].group,
  };

  // ---------------------------------------------------------------- the lower rail: 7 count plates
  const plateBase = (() => {
    const r = recorder();
    r.detail(0, 1.15, 4.9, 1.9, 2.55, 5.15, 'brass');
    r.detail(0.85, 1.15, 4.55, 1.05, 1.3, 4.9, 'iron');
    return geo('plate-base', 'tape', r.boxes);
  })();
  const capKeys = ['copper', ...SACK_KEYS];
  const capGeo = Object.fromEntries(capKeys.map((key) => [key, geo(`cap-${key}`, 'tape', [[0.1, 2.55, 4.95, 1.8, 2.65, 5.1, key, 0]])]));
  const swatchGeo = Object.fromEntries(SACK_KEYS.map((key) => [key, geo(`swatch-${key}`, 'tape', [[0.15, 1.2, 5.15, 1.75, 1.4, 5.2, key, 0]])]));
  const strokeGeo = Array.from({ length: MAX_STROKES }, (_, k) => {
    const n = k + 1;
    const boxes = [];
    for (let s = 0; s < n; s += 1) boxes.push([0.22 + s * (1.45 / Math.max(n, 2)), 1.45, 5.15, 0.34 + s * (1.45 / Math.max(n, 2)), 2.25, 5.22, 'ink', 0]);
    return geo(`strokes-${n}`, 'tape', boxes);
  });
  const plateSlots = Array.from({ length: PLATE_SLOTS }, (_, i) => {
    const g = group(`plate-${i}`, DECK.x0 + 0.3 + 2.4 * i, 0, 0);
    mesh(plateBase, g);
    const caps = Object.fromEntries(capKeys.map((key) => [key, mesh(capGeo[key], g)]));
    const swatches = Object.fromEntries(SACK_KEYS.map((key) => [key, mesh(swatchGeo[key], g)]));
    const strokes = strokeGeo.map((sg) => mesh(sg, g, { shadow: false }));
    return { group: g, caps, swatches, strokes };
  });
  const plates = {
    count: PLATE_SLOTS,
    /** Plate i shows `n` tally strokes (1..9) and, when `key` is a sack colour, a swatch of it; null hides the plate. */
    set(i, n, key) {
      const p = plateSlots[i];
      p.group.visible = n !== null;
      if (n === null) return;
      for (const k of capKeys) p.caps[k].visible = k === (key === null ? 'copper' : key);
      for (const k of SACK_KEYS) p.swatches[k].visible = key !== null && k === key;
      p.strokes.forEach((s, k) => (s.visible = k === Math.min(Math.max(n, 1), MAX_STROKES) - 1));
    },
    at(i) {
      return new THREE.Vector3((DECK.x0 + 0.3 + 2.4 * i + 0.95) * B, 1.15 * B, 5 * B);
    },
  };

  // ---------------------------------------------------------------- the lane: 8 job sacks, stripes, arrival dots, value tags
  const jobGeo = Array.from({ length: 6 }, (_, k) => {
    const n = k + 1;
    const H = n * 1.2;
    return geo(`job-${n}`, 'lane', [
      [-0.2, 0.5, 7.0, 1.7, 0.5 + H * 0.8, 8.9, 'flour', 0],
      [0, 0.5 + H * 0.8, 7.2, 1.5, 0.5 + H, 8.7, 'flour', 0],
      [0.3, 0.5 + H, 7.45, 1.2, 0.7 + H, 8.4, 'flour', 0],
      [-0.25, 0.5 + H * 0.8 - 0.1, 6.95, 1.75, 0.5 + H * 0.8 + 0.18, 8.95, 'rope', 0],
    ]);
  });
  const stripeGeo = { ember: geo('stripe-ember', 'lane', [[-0.24, 0, 8.88, 1.74, 0.8, 8.95, 'ember', 0]]), brass: geo('stripe-brass', 'lane', [[-0.24, 0, 8.88, 1.74, 0.8, 8.95, 'brass', 0]]) };
  const dotGeo = Array.from({ length: LANE_SLOTS }, (_, k) => {
    const n = k + 1;
    const boxes = [];
    for (let d = 0; d < n; d += 1) boxes.push([0.2 + d * 0.32, -0.02, 10.2, 0.4 + d * 0.32, 0.04, 10.4, 'ink', 0]);
    return geo(`dots-${n}`, 'lane', boxes);
  });
  const tagGeo = geo('tag', 'lane', [[0.7, 0, 10.5, 1.3, 1, 10.8, 'brass', 0]]);
  const laneSlots = Array.from({ length: LANE_SLOTS }, (_, i) => {
    const g = group(`lane-${i}`, DECK.x0 + i * 2 + 0.25, 0, 0);
    const jobs = jobGeo.map((jg) => mesh(jg, g));
    const stripes = Object.fromEntries(Object.entries(stripeGeo).map(([key, sg]) => [key, mesh(sg, g, { shadow: false })]));
    const dots = dotGeo.map((dg) => mesh(dg, g, { shadow: false }));
    const tag = mesh(tagGeo, g);
    return { group: g, jobs, stripes, dots, tag };
  });
  const lane = {
    count: LANE_SLOTS,
    /** Slot i: a job sack `height` blocks of burst (1..6) with a stripe ('ember', 'brass' or null) and `dots` arrival dots (0..8); null hides it. */
    set(i, spec) {
      const s = laneSlots[i];
      s.group.visible = spec !== null;
      if (spec === null) return;
      const h = Math.min(Math.max(Math.round(spec.height), 1), 6);
      s.jobs.forEach((m, k) => (m.visible = k === h - 1));
      for (const [key, m] of Object.entries(s.stripes)) {
        m.visible = spec.stripe === key;
        m.position.y = (0.5 + h * 1.2 * 0.4) * B;
      }
      s.dots.forEach((m, k) => (m.visible = k === Math.min(spec.dots, LANE_SLOTS) - 1));
    },
    /** A brass value tag in front of slot i, `blocks` tall (0 hides it). */
    tag(i, blocks) {
      const s = laneSlots[i];
      s.tag.visible = blocks > 0;
      s.tag.scale.y = Math.max(blocks, 0.0001);
    },
    at(i) {
      return new THREE.Vector3((DECK.x0 + i * 2 + 1) * B, 0.5 * B, 7.7 * B);
    },
  };

  // ---------------------------------------------------------------- the cipher wheel's inner ring
  const ringGeo = (() => {
    const boxes = [];
    for (let i = 0; i < 26; i += 1) {
      const t = (i / 26) * Math.PI * 2;
      const ix = Math.sin(t + 0.12) * 1.75;
      const iz = -Math.cos(t + 0.12) * 1.75;
      boxes.push([ix - 0.2, 0, iz - 0.2, ix + 0.2, 0.45, iz + 0.2, i % 2 ? 'brass' : 'egg_yolk', 0]);
    }
    return geo('ring', 'cipher', boxes);
  })();
  const ringGroup = group('cipher-ring', WHEEL.x, 0, WHEEL.z);
  mesh(ringGeo, ringGroup, { shadow: false });
  const ring = {
    group: ringGroup,
    /** Turns the inner ring by `steps` letters (26 steps make a full turn; the key's sign is the direction, clockwise seen from above). */
    turn(steps) {
      ringGroup.rotation.y = -(steps * Math.PI * 2) / 26;
    },
    at: () => new THREE.Vector3(WHEEL.x * B, 0.4 * B, WHEEL.z * B),
  };

  // ---------------------------------------------------------------- the order hatch's slip
  const slipGroup = group('slip', HATCH.x, 0, HATCH.z);
  const slipPaper = mesh(geo('slip', 'hatch', [[-0.55, 0, -0.4, 0.55, 0.08, 0.4, 'paper', 0]]), slipGroup, { shadow: false });
  const slipMarks = {
    caught: mesh(geo('mark-caught', 'hatch', [[-0.3, 0.08, -0.15, 0.3, 0.12, 0.15, 'ramp_red', 0]]), slipGroup, { shadow: false }),
    passed: mesh(geo('mark-passed', 'hatch', [[-0.3, 0.08, -0.15, 0.3, 0.12, 0.15, 'ramp_green', 0]]), slipGroup, { shadow: false }),
  };
  slipGroup.visible = false;
  const slip = {
    group: slipGroup,
    paper: slipPaper,
    marks: slipMarks,
    /** Shows a mark on the slip: 'caught', 'passed' or null. */
    mark(kind) {
      slipMarks.caught.visible = kind === 'caught';
      slipMarks.passed.visible = kind === 'passed';
    },
    at: () => new THREE.Vector3(HATCH.x * B, 0.6 * B, HATCH.z * B),
  };

  // ---------------------------------------------------------------- the Control Post: shutters, flyball governor, gauge needle, column
  const { x0: px0, z0: pz0 } = POST;
  const doorGeo = (hingeX, sx0, sx1, withLatch) => {
    const boxes = [
      [sx0 - hingeX, 2.1, pz0 + 3, sx1 - hingeX, 5.9, pz0 + 3.2, 'plank', 0],
      [sx0 - hingeX, 3.0, pz0 + 3.2, sx1 - hingeX, 3.25, pz0 + 3.3, 'iron', 0],
      [sx0 - hingeX, 4.8, pz0 + 3.2, sx1 - hingeX, 5.05, pz0 + 3.3, 'iron', 0],
    ];
    if (withLatch) boxes.push([px0 + 1.9 - hingeX, 3.8, pz0 + 3.3, px0 + 2.1 - hingeX, 4.2, pz0 + 3.45, 'brass', 0]);
    return boxes;
  };
  const doorL = group('door-left', px0 + 1.05, 0, 0);
  mesh(geo('door-left', 'post', doorGeo(px0 + 1.05, px0 + 1.05, px0 + 1.95, true)), doorL);
  const doorR = group('door-right', px0 + 2.95, 0, 0);
  mesh(geo('door-right', 'post', doorGeo(px0 + 2.95, px0 + 2.05, px0 + 2.95, false)), doorR);
  const governor = group('governor', px0 + 2, 0, pz0 + 3.4);
  mesh(geo('governor-shaft', 'post', [[-0.1, 2.2, -0.1, 0.1, 5.6, 0.1, 'iron', 0], [-0.25, 5.45, -0.25, 0.25, 5.7, 0.25, 'brass', 0], [-0.3, 2.1, -0.3, 0.3, 2.35, 0.3, 'iron', 0]]), governor);
  const armGeo = geo('governor-arm', 'post', [[-0.06, -1.5, -0.06, 0.06, 0, 0.06, 'brass', 0], [-0.32, -1.85, -0.32, 0.32, -1.25, 0.32, 'copper', 0]]);
  const armL = group('arm-left', 0, 5.5, 0, governor);
  mesh(armGeo, armL);
  const armR = group('arm-right', 0, 5.5, 0, governor);
  mesh(armGeo, armR);
  governor.visible = false;
  const needleGroup = group('needle', px0 - 0.35, 4.1, pz0 + 2.0);
  mesh(geo('needle', 'post', [[-0.12, -0.04, -0.05, 0, 0.62, 0.05, 'brass', 0], [-0.14, -0.1, -0.1, 0, 0.1, 0.1, 'iron', 0]]), needleGroup, { shadow: false });
  const markGroup = group('target', px0 - 0.35, 4.1, pz0 + 2.0);
  mesh(geo('target', 'post', [[-0.1, 0.62, -0.1, 0, 0.82, 0.1, 'verdigris', 0]]), markGroup, { shadow: false });
  markGroup.visible = false;
  const columnGroup = group('column', px0 + 4.4, 0.4, pz0 + 1.4);
  mesh(geo('column', 'post', [[0, 0, 0, 0.2, 1, 0.2, 'ramp_red', 0]]), columnGroup, { shadow: false });
  const NEEDLE_SWEEP = (130 * Math.PI) / 180;
  const post = {
    doors: [doorL, doorR],
    governor,
    needle: needleGroup,
    column: columnGroup,
    /** Opens (1) or shuts (0) the housing. The flyball governor shows while it is open. */
    setOpen(k, withGovernor = true) {
      doorL.rotation.y = -1.45 * k;
      doorR.rotation.y = 1.45 * k;
      governor.visible = withGovernor && k > 0.02;
    },
    /** The flyballs swing out with the speed, 0..1. */
    setSpeed(k) {
      const a = 0.22 + 0.95 * Math.min(Math.max(k, 0), 1);
      armL.rotation.z = -a;
      armR.rotation.z = a;
    },
    /** The gauge needle at 0..1 of its sweep (0.5 is straight up). */
    setNeedle(k) {
      needleGroup.rotation.x = (Math.min(Math.max(k, 0), 1) * 2 - 1) * NEEDLE_SWEEP;
    },
    /** The green target mark at 0..1 of the sweep; null hides it. */
    setTarget(k) {
      markGroup.visible = k !== null;
      if (k !== null) markGroup.rotation.x = (Math.min(Math.max(k, 0), 1) * 2 - 1) * NEEDLE_SWEEP;
    },
    /** The thermometer column, in blocks tall (the sample's rest: 3); null hides it. */
    setColumn(blocks) {
      columnGroup.visible = blocks !== null;
      if (blocks !== null) columnGroup.scale.y = Math.max(blocks, 0.05);
    },
    at: () => new THREE.Vector3((px0 + 2) * B, 1 * B, (pz0 + 4.5) * B),
    bulb: () => new THREE.Vector3((px0 + 4.5) * B, 0.6 * B, (pz0 + 1.5) * B),
  };

  /** Every part to the sample's resting pose. */
  function rest() {
    TAPE.forEach((name, i) => tape.set(i, SACK_COLOUR[name]));
    for (let i = 0; i < TAPE_SLOTS; i += 1) tape.notch(i, i > 0 && TAPE[i] !== TAPE[i - 1]);
    for (let i = 0; i < PLATE_SLOTS; i += 1) plates.set(i, i < REST_RUNS.length ? REST_RUNS[i] : null, null);
    for (let i = 0; i < LANE_SLOTS; i += 1) {
      lane.set(i, i < JOBS.length ? { height: JOBS[i][0], stripe: JOBS[i][1], dots: (i % 4) + 1 } : null);
      lane.tag(i, 0);
    }
    ring.turn(0);
    slipGroup.visible = false;
    slip.mark(null);
    post.setOpen(0);
    post.setSpeed(0);
    post.setNeedle(0.5);
    post.setTarget(null);
    post.setColumn(3);
  }
  rest();

  return { root, tape, plates, lane, ring, slip, post, rest };
}
