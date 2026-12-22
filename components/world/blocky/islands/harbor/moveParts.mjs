// Ported as written from the founder-approved look sample (look-samples commit 587a904, blocky/islands/harbor/moveParts.js). Changes: D0, DH10. To re-sync: copy the file again and re-apply the named changes.
// Everything on Harbor Warehouse that stage 2 moves, as three.js groups AT REST, each part its own group (pivot where the
// part data says) holding ONE merged mesh of the part's boxes (shared block material, no mesh per box). The island plan is
// built with { parts: false }, so none of this is also drawn into the island blocks. Metres; x east, z south, y up; the scene
// origin is the island centre. The part data lives in buildings/*.js and creatures.js (read-only); the placement comes from
// the plan's anchors (island.partAnchors, island.boatSlots, island.creatureSpots) and the plan's own site table.
//
// createMoveParts({ scene, materials, island, buoyCalls }) -> { root, parts, stage, cast }
//
//   parts.crane          { root, swing, jib, trolley, cable, hook, crate, lamp, lampOn, lampOff, setLamp(on), pivot }
//                        root at the model origin (-10, 0, -5) = the footprint centre on the ground. `swing` is a group at the
//                        swing axis (-10, 11, -5): jib, trolley, cable, hook and crate are its children at their pivots
//                        RELATIVE to it, so turning `swing.rotation.y` (+-12 deg) swings the whole jib assembly together.
//                        Slide the trolley along the diagonal and scale the cable/move the hook and crate yourself.
//                        `lamp` (red warning lamp, does not swing) holds two meshes: lampOn (emissive) and lampOff.
//                        cable, hook and crate are children of `pendulum` (a group at the cable top, (5.65, 10.4, 5.65) in the swing
//                        group): their positions are relative to it. `crateGold` / showGold(on): the finale's golden crate.
//   parts.harbourmaster  { root, flags: [flag0..flag3] }   root at the mast foot (-14.25, 0, 2.25); each flag group sits on its
//                        halyard (x +0.15) at the top edge of the cloth; the cloth streams +x (east); turn rotation.y to flutter
//   parts.warehouse      { hoist: { root, wheel, hook }, vane }   hoist root = the pulley centre (12.75, 5.25, -11.5), wheel and
//                        hook pivot at that point (wheel turns about z, hook swings about z or x); vane at (5, 6.7, -9.25),
//                        turns about y, points +z (south) at rest
//   parts.kiosk          { root, bell, clapper }   root = (9, 0, 6); bell group at the hanging point (8.375, 4.675, 6) = root +
//                        (-0.625, 4.675, 0); the clapper is a CHILD of the bell group at (0, -0.2, 0), so it swings with the bell
//   parts.buoys          [{ group, lit, home }] x 6   standing buoys at the plan's clutter spots (see the report: they stand on
//                        the quay, they do not float, so do not bob them 0.15 m); group origin = the footprint centre at deck level
//   parts.boats          [{ n, group, parts: { hull (with the deckhouse and mast), flag, lantern, bell, cargo }, home, yaw, setCargo(hue|null) }]
//                        x 7; group origin = the hull centre at the waterline (world y -0.1, the water top); bow = +z; queue
//                        boats 1..4 at the dock-channel slots (front of the line = boat 1 = south), 5..7 idle in the basin.
//                        `cargo` is hidden at rest; setCargo('mustard') shows a 0.3 m crate in that hue, setCargo(null) hides it.
//   parts.queue / parts.idle   boats[0..3] / boats[4..6]
//
//   stage                { group, origin, rect, rulers[6], hooks[6], ropes[5], hangingCrates[6], holes[8], pegs[7], shutterLow,
//                          shutterHigh, adtPlate, plates[6] ({ group, value, set(n) }), crates[6] ({ group, value, hue, set(n) }),
//                          slotPosition(i), part(name), parts (by name, all 47) }
//                        every part group sits at stage origin (0, 0, 5) + the part's pivot. rulers[i] and pegs[i] carry
//                        setLit(on): the lit variant (RULER_LIT / PEG_LIT boxes) swaps in. Shutters are CLOSED at rest.
//                        The six crates stand on the Inbound Pallet slots (x -1.5 + i, base y 0.6, z 8), values [3, 1, 4, 6, 2, 5];
//                        a crate's hue is its value (CRATE_HUES[value - 1]); plate i shows the same value in ink on the brass plate
//   cast                 { group, gulls[7], crabs[5], cat, seals[3] }   each { group, parts, home, yaw }; group at the feet
//                        (seals: the waterline), creature faces +z at yaw 0, rotation.y = yaw
//
// Stage 2 additions (the Run demo and the living world):
//   - every crate carries its number: a cream plate with an ink digit on the +z face (input crates; the plate and the crate are ONE
//     mesh); the brass number plates carry their digit in their own mesh too. Fewer draws: the budget at the hero pose is 300.
//   - crane.crateGold  the golden crate of the finale: the crane crate's boxes in egg_yolk and emissive, hidden; crane.showGold(on)
//   - bunting          { root, spans[4] }  streamers between the five quay lamp posts, hidden; each span is a group at its left post
//                      (scale.x 0 -> 1 unfurls it); parts.bunting.spans[i].userData.length
//   - boats[i].parts.cargo is drawn 1.7 times larger (0.51 m) so the crate that lands on a boat reads
//   - cast creatures are built from MERGED models (mergeModel): fewer meshes, same boxes. Part names that survive:
//       gull    body (+tail, legs), head (+beak), wingL, wingR          gull.fly (the same with the wings spread, hidden)
//       crab    body (+eyes), clawL, clawR, legL1 (all three left legs), legR1 (all three right legs)
//       cat     body (+4 legs), head, earL, earR, tail
//       seal    body, head (+whiskers), jaw, flipperL, flipperR, tail
//
// Lighting: every mesh that is not shared between instances gets its lantern light baked per box from island.world.lightAt at the
// box's rest position (the same warm / cool numbers the island blocks carry); emissive boxes are fully lit. Creatures share one
// geometry per model (like market/creatureKit.js), so they carry no baked lantern light. Moving a part keeps its baked light.

import * as THREE from 'three';
import { GeoBuilder } from '../../voxels.mjs';
import { mulberry32 } from '../../shared/util.mjs';
import { buildCreature } from '../market/creatureKit.mjs';
import { craneModel, LAMP_OFF } from './buildings/crane.mjs';
import { flagModel } from './buildings/harbourmaster.mjs';
import { hoistModel, vaneModel, HOIST_AT, VANE_AT } from './buildings/warehouse.mjs';
import { KIOSK_PARTS } from './buildings/kiosk.mjs';
import { buoyModel } from './buildings/props_harbor.mjs';
import { boatModel, digitBoxes } from './buildings/boats.mjs';
import { STAGE_PARTS, STAGE_CRATE, RULER_LIT, PEG_LIT, HUES } from './buildings/stage_dock.mjs';
import { CRATE_HUES } from './buildings/containers.mjs';
import { numberBoxes, plateText, textColumns } from './numberBoxes.mjs';
import { GULL, GULL_FLYING, CRAB, DOCK_CAT_NAP, SEAL } from './creatures.mjs';

const BLOCK = 0.5;
export const WATER_Y = -0.1; // the water top: a water block's top face is lowered 0.2 block (voxels.js)
export const CRATE_VALUES = [3, 1, 4, 6, 2, 5]; // the six input crates on the Inbound Pallet, slot 0..5
const PALLET_TOP = 0.6; // metres: plank top 0.575, cross slats 0.6
const IDLE_YAW = [0.55, -0.45, 1.9];

const OFFS = [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const m3 = (a) => [a[0] * BLOCK, a[1] * BLOCK, a[2] * BLOCK];
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

// A creature model with some parts folded into another (same boxes, their pivots shifted): { into: [absorbed names] } per kept part.
// The rest pose is identical; the folded parts simply no longer move on their own. One mesh per kept part.
function mergeModel(model, groups) {
  const absorbed = new Set(Object.values(groups).flat());
  const parts = {};
  for (const [name, part] of Object.entries(model.parts)) {
    if (absorbed.has(name)) continue;
    const boxes = part.boxes.map((b) => b.slice());
    for (const other of groups[name] || []) {
      const o = model.parts[other];
      const d = sub3(o.pivot, part.pivot);
      for (const b of o.boxes) boxes.push([b[0] + d[0], b[1] + d[1], b[2] + d[2], b[3] + d[0], b[4] + d[1], b[5] + d[2], b[6], b[7]]);
    }
    parts[name] = { pivot: part.pivot, boxes };
  }
  return { ...model, parts };
}
// the cream plate and the ink digit of a crate number, on the +z face of a 1 m crate (pivot = the base centre)
function crateNumberBoxes(n) {
  const NS = '-y-z'; // the plate sits on the crate's front: its back and underside are never seen
  return [
    [-0.2, 0.2, 0.5, 0.2, 0.8, 0.53, 'cream', 0, NS],
    ...digitBoxes(n, { face: '+z', origin: [-0.15, 0.25, 0.53], px: 0.1, depth: 0.02, colour: 'ink' }).map((b) => [...b, 0, NS]),
  ];
}
const GOLD_MAP = { container_teal: 'egg_yolk', cream: 'brass' };

export function createMoveParts({ scene, materials, island, buoyCalls = [] }) {
  const world = island.world;
  const material = materials.block;
  const root = new THREE.Group();
  root.name = 'harbor-move-parts';
  scene.add(root);

  // ------------------------------------------------------------------------------------------------ helpers
  // the strongest lantern light in the cell at a point (metres) or in the six cells around it (a box that sits inside a block
  // would otherwise read 0)
  function lightNear(x, y, z) {
    const bx = Math.floor(x / BLOCK);
    const by = Math.floor(y / BLOCK);
    const bz = Math.floor(z / BLOCK);
    let w = 0;
    let c = 0;
    for (const [dx, dy, dz] of OFFS) {
      const [a, b] = world.lightAt(bx + dx, by + dy, bz + dz);
      if (a > w) w = a;
      if (b > c) c = b;
    }
    return [w, c];
  }
  // boxes: [x0, y0, z0, x1, y1, z1, colour, emissive?] relative to the part pivot; `at` = the pivot's world position (metres)
  // `skip` drops faces nobody can see (the bottom faces of things that sit on a deck, a pallet or the water: the camera never looks up
  // at them); it is the triangle budget's one lever on the movable parts.
  function geometryOf(boxes, at, skip) {
    const b = new GeoBuilder();
    // a box may carry its own skip as a 9th element (a number plate on a crate hides its back and underside)
    for (const [x0, y0, z0, x1, y1, z1, colour, emissive, own] of boxes) {
      const sk = own ?? skip;
      if (emissive) {
        b.box(x0, y0, z0, x1, y1, z1, colour, { emissive: 1, warm: 1, skip: sk });
      } else {
        const [warm, cool] = lightNear(at[0] + (x0 + x1) / 2, at[1] + (y0 + y1) / 2, at[2] + (z0 + z1) / 2);
        b.box(x0, y0, z0, x1, y1, z1, colour, { warm, cool, skip: sk });
      }
    }
    return b.build();
  }
  function meshOf(boxes, at, shadow, skip) {
    const mesh = new THREE.Mesh(geometryOf(boxes, at, skip), material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.userData.noPick = true;
    return mesh;
  }
  // One part: a group at `pivot` (local to `parent`, whose own rest position in the world is `parentAt`) with one merged mesh.
  function makePart(parent, parentAt, name, pivot, boxes, { shadow = true, skip = '-y' } = {}) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(pivot[0], pivot[1], pivot[2]);
    const at = add3(parentAt, pivot);
    const mesh = meshOf(boxes, at, shadow, skip);
    mesh.name = `${name}-mesh`;
    g.add(mesh);
    g.userData.mesh = mesh;
    g.userData.at = at;
    g.userData.rest = { position: g.position.clone(), rotation: g.rotation.clone() };
    parent.add(g);
    return g;
  }
  // swaps a part's geometry (rest boxes <-> lit boxes) and keeps the old geometry alive for swapping back
  function litPair(part, restBoxes, litBoxes) {
    const rest = part.userData.mesh.geometry;
    const lit = geometryOf(litBoxes, part.userData.at);
    part.setLit = (on) => {
      part.userData.mesh.geometry = on ? lit : rest;
      part.userData.lit = !!on;
    };
    part.userData.lit = false;
    void restBoxes;
  }

  const SITE = island.site;
  const anchors = island.partAnchors;

  // ================================================================================================ crane
  const parts = {};
  {
    const model = craneModel();
    const at = m3([SITE.buildings.crane.at[0], 0, SITE.buildings.crane.at[1]]); // the footprint centre on the ground
    const swingPivot = m3(anchors.crane.swingPivot); // (-10, 11, -5)
    const craneRoot = new THREE.Group();
    craneRoot.name = 'crane';
    craneRoot.position.set(at[0], 0, at[2]);
    root.add(craneRoot);
    const swing = new THREE.Group();
    swing.name = 'crane-swing';
    swing.position.set(swingPivot[0] - at[0], swingPivot[1], swingPivot[2] - at[2]);
    craneRoot.add(swing);
    const swingAt = swingPivot;
    const rel = (p) => sub3(p, [swing.position.x, swing.position.y, swing.position.z]);
    const crane = { root: craneRoot, swing, pivot: swingPivot };
    for (const key of ['jib', 'trolley', 'cable', 'hook', 'crate']) {
      crane[key] = makePart(swing, swingAt, `crane-${key}`, rel(model.parts[key].pivot), model.parts[key].boxes, { skip: '-y' });
    }
    // cable, hook and crate hang from ONE pendulum group at the cable's top (where it leaves the trolley): turn pendulum.rotation to
    // swing them together. Their positions are now relative to the pendulum (pivot minus the pendulum's own position).
    {
      const pend = new THREE.Group();
      pend.name = 'crane-pendulum';
      pend.position.copy(crane.cable.position);
      swing.add(pend);
      for (const key of ['cable', 'hook', 'crate']) {
        const g = crane[key];
        g.position.sub(pend.position);
        g.userData.rest.position.copy(g.position);
        pend.add(g);
      }
      crane.pendulum = pend;
    }
    // the red warning lamp stays on the turntable's counter side (does not swing): on and off meshes in one group
    const lampPivot = model.parts.lamp.pivot;
    crane.lamp = makePart(craneRoot, at, 'crane-lamp', lampPivot, model.parts.lamp.boxes, { shadow: false });
    crane.lampOn = crane.lamp.userData.mesh;
    crane.lampOff = meshOf(LAMP_OFF, crane.lamp.userData.at, false);
    crane.lampOff.visible = false;
    crane.lamp.add(crane.lampOff);
    crane.setLamp = (on) => {
      crane.lampOn.visible = !!on;
      crane.lampOff.visible = !on;
    };
    // the golden crate of the finale: the same crate part in egg_yolk, lit, hidden until showGold(true)
    const goldBoxes = model.parts.crate.boxes.map((b) => {
      const c = GOLD_MAP[b[6]];
      return c ? [b[0], b[1], b[2], b[3], b[4], b[5], c, 1] : b.slice();
    });
    crane.crateGold = meshOf(goldBoxes, crane.crate.userData.at, true, '-y');
    crane.crateGold.name = 'crane-crate-gold';
    crane.crateGold.visible = false;
    crane.crate.add(crane.crateGold);
    crane.crateMesh = crane.crate.userData.mesh;
    crane.showGold = (on) => {
      crane.crateGold.visible = !!on;
      crane.crateMesh.visible = !on;
    };
    parts.crane = crane;
  }

  // ================================================================================================ harbourmaster flags
  {
    const model = flagModel();
    const f0 = m3(anchors.harbourmaster.flag0); // the pivot of flag0 in the world
    const mastFoot = [f0[0] - model.parts.flag0.pivot[0], 0, f0[2]];
    const flagRoot = new THREE.Group();
    flagRoot.name = 'harbourmaster-flags';
    flagRoot.position.set(mastFoot[0], 0, mastFoot[2]);
    root.add(flagRoot);
    const flags = [0, 1, 2, 3].map((i) => makePart(flagRoot, mastFoot, `flag${i}`, model.parts[`flag${i}`].pivot, model.parts[`flag${i}`].boxes, { shadow: false }));
    parts.harbourmaster = { root: flagRoot, flags };
  }

  // ================================================================================================ warehouse hoist and vane
  {
    const at = m3([SITE.buildings.warehouse.at[0], 0, SITE.buildings.warehouse.at[1]]);
    const hoistModelData = hoistModel();
    const hoistAt = add3(at, HOIST_AT);
    const hoistRoot = new THREE.Group();
    hoistRoot.name = 'warehouse-hoist';
    hoistRoot.position.set(hoistAt[0], hoistAt[1], hoistAt[2]);
    root.add(hoistRoot);
    const wheel = makePart(hoistRoot, hoistAt, 'hoist-wheel', hoistModelData.parts.wheel.pivot, hoistModelData.parts.wheel.boxes, { shadow: false });
    const hook = makePart(hoistRoot, hoistAt, 'hoist-hook', hoistModelData.parts.hook.pivot, hoistModelData.parts.hook.boxes, { shadow: false });
    const vaneData = vaneModel();
    const vaneAt = add3(at, VANE_AT);
    const vaneRoot = new THREE.Group();
    vaneRoot.name = 'warehouse-vane-root';
    vaneRoot.position.set(vaneAt[0], vaneAt[1], vaneAt[2]);
    root.add(vaneRoot);
    const vane = makePart(vaneRoot, vaneAt, 'warehouse-vane', vaneData.parts.vane.pivot, vaneData.parts.vane.boxes, { shadow: false });
    parts.warehouse = { hoist: { root: hoistRoot, wheel, hook }, vane, vaneRoot };
  }

  // ================================================================================================ kiosk bell
  {
    const at = m3([SITE.buildings.kiosk.at[0], 0, SITE.buildings.kiosk.at[1]]);
    const kioskRoot = new THREE.Group();
    kioskRoot.name = 'kiosk-bell-root';
    kioskRoot.position.set(at[0], 0, at[2]);
    root.add(kioskRoot);
    const bell = makePart(kioskRoot, at, 'kiosk-bell', KIOSK_PARTS.parts.bell.pivot, KIOSK_PARTS.parts.bell.boxes, { shadow: false });
    const clapperPivot = KIOSK_PARTS.parts.clapper.pivot;
    const clapper = makePart(bell, bell.userData.at, 'kiosk-clapper', sub3(clapperPivot, KIOSK_PARTS.parts.bell.pivot), KIOSK_PARTS.parts.clapper.boxes, { shadow: false });
    parts.kiosk = { root: kioskRoot, bell, clapper };
  }

  // ================================================================================================ buoys (standing on the quay)
  {
    const buoyRoot = new THREE.Group();
    buoyRoot.name = 'buoys';
    root.add(buoyRoot);
    parts.buoys = buoyCalls.map((c, i) => {
      const model = buoyModel({ lit: c.lit });
      const at = [c.x * BLOCK, 0, c.z * BLOCK];
      const g = makePart(buoyRoot, [0, 0, 0], `buoy${i}`, at, model.parts.buoy.boxes, { shadow: false });
      return { group: g, lit: !!c.lit, home: g.position.clone() };
    });
  }

  // ================================================================================================ the seven boats
  {
    const boatRoot = new THREE.Group();
    boatRoot.name = 'boats';
    root.add(boatRoot);
    const slots = [...island.boatSlots.queue, ...island.boatSlots.idle]; // blocks, x z; n = 1..7
    const cargoCache = new Map();
    const boats = slots.map((slot, k) => {
      const n = slot.n;
      // hull, wheelhouse and mast never move against each other: one mesh (the draw-call budget at the hero pose is 300)
      const model = mergeModel(boatModel(n, { cargo: 'teal' }), { hull: ['deckhouse', 'mast'] });
      const at = [slot.x * BLOCK, WATER_Y, slot.z * BLOCK];
      const yaw = k < 4 ? 0 : IDLE_YAW[k - 4];
      const group = new THREE.Group();
      group.name = `boat${n}`;
      group.position.set(at[0], at[1], at[2]);
      group.rotation.y = yaw;
      boatRoot.add(group);
      const bp = {};
      for (const [name, part] of Object.entries(model.parts)) {
        const shadow = name === 'hull';
        bp[name] = makePart(group, at, `boat${n}-${name}`, part.pivot, part.boxes, { shadow, skip: '-y' });
      }
      bp.cargo.visible = false;
      bp.cargo.scale.setScalar(1.7);
      const boat = {
        n,
        group,
        parts: bp,
        home: { position: group.position.clone(), yaw },
        yaw,
        cargoHue: null,
        setCargo(hue) {
          boat.cargoHue = hue || null;
          bp.cargo.visible = !!hue;
          if (!hue) return;
          const key = `${n}:${hue}`;
          let geo = cargoCache.get(key);
          if (!geo) {
            geo = geometryOf(boatModel(n, { cargo: hue }).parts.cargo.boxes, bp.cargo.userData.at, '-y');
            cargoCache.set(key, geo);
          }
          bp.cargo.userData.mesh.geometry = geo;
        },
      };
      return boat;
    });
    parts.boats = boats;
    parts.queue = boats.slice(0, 4);
    parts.idle = boats.slice(4);
  }

  // ================================================================================================ the Loading Dock
  const stageOrigin = m3([SITE.stageAt[0], 0, SITE.stageAt[1]]); // (0, 0, 5)
  const stage = {};
  {
    const group = new THREE.Group();
    group.name = 'loading-dock';
    group.position.set(stageOrigin[0], 0, stageOrigin[2]);
    root.add(group);
    const byName = {};
    const tiny = /^(ruler|hole|plate)/;
    for (const [name, part] of Object.entries(STAGE_PARTS.parts)) {
      byName[name] = makePart(group, stageOrigin, name, part.pivot, part.boxes, { shadow: !tiny.test(name) && !/^rope/.test(name), skip: '-y' });
    }
    // lit variants
    for (let i = 0; i < 6; i++) litPair(byName[`ruler${i}`], STAGE_PARTS.parts[`ruler${i}`].boxes, RULER_LIT(i));
    for (let i = 0; i < 7; i++) litPair(byName[`peg${i}`], STAGE_PARTS.parts[`peg${i}`].boxes, PEG_LIT);

    const list = (prefix, n) => Array.from({ length: n }, (_, i) => byName[`${prefix}${i}`]);
    stage.group = group;
    stage.origin = new THREE.Vector3(stageOrigin[0], 0, stageOrigin[2]);
    stage.rect = { x0: -6, z0: 1, x1: 6, z1: 9 };
    stage.parts = byName;
    stage.part = (name) => byName[name];
    stage.rulers = list('ruler', 6);
    stage.hooks = list('hook', 6);
    stage.ropes = list('rope', 5);
    stage.hangingCrates = list('hcrate', 6);
    stage.holes = list('hole', 8);
    stage.pegs = list('peg', 7);
    stage.shutterLow = byName.shutterLow;
    stage.shutterHigh = byName.shutterHigh;
    stage.adtPlate = byName.adtPlate;

    // the six number plates: the brass plate part plus an ink digit (3 x 5 pixels of 0.05 m) on its face
    stage.plates = list('plate', 6).map((g, i) => {
      const plate = { group: g, value: 0, digit: null };
      const plateBoxes = STAGE_PARTS.parts[`plate${i}`].boxes;
      plate.set = (n) => {
        const old = g.userData.mesh.geometry;
        plate.value = n;
        // the plate and its digit are ONE geometry (one draw call)
        const boxes = digitBoxes(n, { face: '+z', origin: [-0.075, -0.125, 0.05], px: 0.05, depth: 0.025, colour: 'ink' });
        g.userData.mesh.geometry = geometryOf([...plateBoxes, ...boxes], g.userData.at, '-y');
        if (plate.built) old.dispose();
        plate.built = true;
      };
      plate.set(CRATE_VALUES[i]);
      return plate;
    });

    // slot i centre in the world: x = -1.5 + i, z = 8, standing on the pallet planks
    stage.slotPosition = (i) => new THREE.Vector3(-1.5 + i, PALLET_TOP, 8);
    stage.crates = CRATE_VALUES.map((value, i) => {
      const g = new THREE.Group();
      g.name = `input-crate${i}`;
      const p = stage.slotPosition(i);
      g.position.copy(p);
      root.add(g);
      const crate = { group: g, value: 0, hue: null, mesh: null, slot: i };
      crate.set = (n) => {
        if (crate.mesh) {
          g.remove(crate.mesh);
          crate.mesh.geometry.dispose();
        }
        crate.value = n;
        crate.hue = CRATE_HUES[n - 1];
        crate.mesh = meshOf([...STAGE_CRATE(HUES[n - 1]).parts.body.boxes, ...crateNumberBoxes(n)], [p.x, p.y, p.z], true, '-y');
        crate.mesh.name = `input-crate${i}-mesh`;
        g.add(crate.mesh);
      };
      crate.set(value);
      return crate;
    });

    // DH10 (new, not in the sample): the manifest row. A real run's list (up to 12 whole numbers, -9 to 99) stands here as numbered crates, one
    // mesh per slot whose geometry is swapped (so the batcher keeps drawing it). The slots run along the pallet's row (z 8) at a 0.72 m pitch
    // from x -5.2; the crates are 0.6 m, and stand on the pallet's planks where it is under them (x from -2). Its light is the deck's, one
    // value for every slot, so equal numbers share one geometry. The sample's six crates and brass plates stay for the island at rest.
    const ROW = { count: 12, pitch: 0.72, x0: -5.2, z: 8, size: 0.6, palletX: -2 };
    const ROW_LIGHT_AT = [-1, 0, 8];
    const rowGeometries = new Map();
    const rowGeometry = (n) => {
      const text = plateText(n);
      if (text === null) throw new RangeError(`the manifest row cannot show ${n}`);
      let geometry = rowGeometries.get(text);
      if (!geometry) {
        const columns = textColumns(text.length);
        const half = (columns * 0.1) / 2 + 0.1;
        const NS = '-y-z'; // the plate sits on the crate's front: its back and underside are never seen
        const plate = [[-half, 0.2, 0.5, half, 0.8, 0.53, 'cream', 0, NS]];
        const digits = numberBoxes(text, { origin: [-columns * 0.05, 0.25, 0.53], px: 0.1, depth: 0.02, colour: 'ink' }).map((b) => [...b, 0, NS]);
        geometry = geometryOf([...STAGE_CRATE(HUES[Math.abs(n) % HUES.length]).parts.body.boxes, ...plate, ...digits], ROW_LIGHT_AT, '-y');
        rowGeometries.set(text, geometry);
      }
      return geometry;
    };
    const rowPosition = (i) => new THREE.Vector3(ROW.x0 + ROW.pitch * i, ROW.x0 + ROW.pitch * i >= ROW.palletX ? PALLET_TOP : 0, ROW.z);
    stage.manifest = {
      ...ROW,
      slotPosition: rowPosition,
      crates: Array.from({ length: ROW.count }, (_, i) => {
        const group = new THREE.Group();
        group.name = `manifest-crate${i}`;
        group.position.copy(rowPosition(i));
        group.visible = false;
        const mesh = new THREE.Mesh(rowGeometry(0), material);
        mesh.name = `manifest-crate${i}-mesh`;
        mesh.scale.setScalar(ROW.size);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.noPick = true;
        group.add(mesh);
        root.add(group);
        const slot = { group, mesh, value: null, slot: i };
        slot.set = (n) => {
          slot.value = n;
          group.visible = n !== null;
          if (n !== null) mesh.geometry = rowGeometry(n);
        };
        return slot;
      }),
    };
  }

  // ================================================================================================ the cast
  const cast = {};
  {
    const rnd = mulberry32(20261213);
    const castRoot = new THREE.Group();
    castRoot.name = 'cast';
    root.add(castRoot);
    const put = (entry, at, yaw) => {
      entry.group.position.set(at[0], at[1], at[2]);
      entry.group.rotation.y = yaw;
      entry.home = new THREE.Vector3(at[0], at[1], at[2]);
      entry.yaw = yaw;
      castRoot.add(entry.group);
      return entry;
    };
    const noShadows = (e) => e.group.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    // merged models: the same boxes, far fewer meshes (the hero pose has a budget of 300 draw calls)
    const GULL_M = mergeModel(GULL, { body: ['tail', 'legL', 'legR'], head: ['beak'] });
    const GULL_FLY_M = mergeModel(GULL_FLYING, { body: ['head', 'beak', 'tail', 'legL', 'legR'] });
    const CRAB_M = mergeModel(CRAB, { body: ['eyeL', 'eyeR'], legL1: ['legL2', 'legL3'], legR1: ['legR2', 'legR3'] });
    const CAT_M = mergeModel(DOCK_CAT_NAP(), { body: ['legFL', 'legFR', 'legBL', 'legBR'] });
    const SEAL_M = mergeModel(SEAL, { head: ['whiskerL', 'whiskerR'] });
    const spots = island.creatureSpots;
    // gulls stand on the seven mooring posts, facing out to sea; each has a spread-wing twin (hidden) for the flights
    cast.gulls = spots.gullPosts.map((p, i) => {
      const at = m3(p);
      const e = buildCreature(GULL_M, materials, { name: `gull${i}` });
      noShadows(e);
      put(e, at, Math.atan2(at[0], at[2]) + (rnd() - 0.5) * 0.7);
      e.fly = buildCreature(GULL_FLY_M, materials, { name: `gull${i}-fly` });
      noShadows(e.fly);
      e.fly.group.visible = false;
      castRoot.add(e.fly.group);
      return e;
    });
    // crabs on the pier-wall top, sideways to the wall
    cast.crabs = spots.crabSpots.map((p, i) => {
      const e = buildCreature(CRAB_M, materials, { name: `crab${i}` });
      noShadows(e);
      const at = m3(p);
      return put(e, at, Math.atan2(at[0], at[2]) + Math.PI / 2 + (rnd() - 0.5) * 0.9);
    });
    // the dock cat naps on the kiosk's cushion, facing west toward the stage
    const catEntry = buildCreature(CAT_M, materials, { name: 'dock-cat' });
    noShadows(catEntry);
    cast.cat = put(catEntry, m3(spots.dockCat), -Math.PI / 2);
    // three seals in the basin, head and shoulders above the water
    cast.seals = spots.sealSpots.map((p, i) => {
      const e = buildCreature(SEAL_M, materials, { name: `seal${i}` });
      noShadows(e);
      const at = m3(p);
      at[1] = WATER_Y;
      return put(e, at, [0.9, -2.2, 2.6][i]);
    });
    cast.group = castRoot;
  }

  // ================================================================================================ bunting along the pier (hidden until the finale)
  {
    const buntingRoot = new THREE.Group();
    buntingRoot.name = 'bunting';
    root.add(buntingRoot);
    const posts = [0, 1, 2, 3, 4].map((i) => m3(island.kit.anchors[`lampPost${i}`]));
    const colours = ['container_teal', 'container_mustard', 'container_navy', 'container_oxblood', 'crane_orange', 'cream'];
    const TOP = 3.0; // the lantern height, metres
    const spans = [];
    for (let s = 0; s < posts.length - 1; s++) {
      const a = posts[s];
      const b = posts[s + 1];
      const len = b[0] - a[0];
      const g = new THREE.Group();
      g.name = `bunting${s}`;
      g.position.set(a[0], TOP, a[2]);
      const boxes = [];
      const sag = (x) => 0.45 * Math.sin((Math.PI * x) / len);
      const N = Math.round(len / 0.5);
      for (let k = 0; k < N; k++) {
        const x0 = (k / N) * len;
        const x1 = ((k + 1) / N) * len;
        const y0 = -sag((x0 + x1) / 2);
        boxes.push([x0, y0 - 0.025, -0.025, x1, y0 + 0.025, 0.025, 'rope']);
      }
      const M = Math.round(len / 0.55) - 1;
      for (let k = 0; k < M; k++) {
        const x = ((k + 1) / (M + 1)) * len;
        const y = -sag(x);
        const colour = colours[(k + s) % colours.length];
        boxes.push([x - 0.14, y - 0.3, -0.015, x + 0.14, y - 0.025, 0.015, colour]);
        boxes.push([x - 0.08, y - 0.42, -0.015, x + 0.08, y - 0.3, 0.015, colour]);
      }
      const mesh = meshOf(boxes, [a[0], TOP, a[2]], false, null);
      g.add(mesh);
      g.userData.length = len;
      g.userData.mesh = mesh;
      g.scale.x = 0.001;
      g.visible = false;
      buntingRoot.add(g);
      spans.push(g);
    }
    parts.bunting = { root: buntingRoot, spans, posts: posts.map((p) => [p[0], TOP, p[2]]) };
  }

  return { root, parts, stage, cast };
}
