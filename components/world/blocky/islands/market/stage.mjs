// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/stage.js). Changes: D0, D11, D17 (geometries are cached by shape, and a stack's crates and a plate's digits are one persistent mesh whose geometry is swapped, so equal shapes share one buffer and the batcher can draw them in one call). To re-sync: copy the file again and re-apply the named changes.
// "The Sorting Row" as scene objects: twelve crate stacks (each its own group on a brass tray), the rails under the
// trays, a number plate on every stall sign, and the Price Ledger pennants. Metres; the scene origin is the island centre.
// Everything here is NOT part of the island mesh, so the next stage can move, re-colour and re-number it.
//
//   stage = { group, rect, stacks: [{ group, tray, crates, height, slot, setHeight(h) }], slotPosition(i) -> Vector3,
//             plates: [{ group, value, set(n) }], rails, ledger: { group, pennants: [{ group, home }] } }

import * as THREE from 'three';
import { GeoBuilder } from '../../voxels.mjs';
import { STAGE, slotX, LEDGER, ledgerPoint } from './stageSpec.mjs';
import { TRAY, rampRgb, stackBoxes, trayBoxes, railBoxes, plateBackBoxes, plateDigitBoxes, PLATE, pennantBoxes } from './stageGeometry.mjs';

const lin = (v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const toGeo = (boxes) => {
  const b = new GeoBuilder();
  for (const [x0, y0, z0, x1, y1, z1, colour] of boxes) b.box(x0, y0, z0, x1, y1, z1, Array.isArray(colour) ? colour.map(lin) : colour);
  return b.build();
};
const mesh = (boxes, material, shadow = true) => {
  const m = new THREE.Mesh(toGeo(boxes), material);
  m.castShadow = shadow;
  m.receiveShadow = true;
  m.userData.noPick = true;
  return m;
};

// D17: one geometry per shape. A stack's crates depend on its height only, a plate's digits on its number only.
const shapeCache = new Map();
const shared = (key, make) => {
  let g = shapeCache.get(key);
  if (!g) {
    g = make();
    shapeCache.set(key, g);
  }
  return g;
};
const sharedGeometry = (key, boxes) => shared(key, () => toGeo(boxes()));
const sharedMesh = (key, boxes, material, shadow = true) => {
  const m = new THREE.Mesh(sharedGeometry(key, boxes), material);
  m.castShadow = shadow;
  m.receiveShadow = true;
  m.userData.noPick = true;
  return m;
};

export function createStage({ scene, materials, dress }) {
  const group = new THREE.Group();
  group.name = 'sorting-row';
  scene.add(group);
  const slotPosition = (i) => new THREE.Vector3(slotX(i), 0, STAGE.trayZ);

  // ---- rails (static) ------------------------------------------------------------------------------------------
  const rails = new THREE.Group();
  rails.name = 'rails';
  for (let i = 0; i < STAGE.slots; i++) {
    const m = sharedMesh('rail', railBoxes, materials.block, false);
    m.position.copy(slotPosition(i));
    rails.add(m);
  }
  group.add(rails);

  // ---- stacks ------------------------------------------------------------------------------------------------------
  const stacks = [];
  for (let i = 0; i < STAGE.slots; i++) {
    const g = new THREE.Group();
    g.name = `stack-${i}`;
    g.position.copy(slotPosition(i));
    const tray = sharedMesh('tray', trayBoxes, materials.block);
    g.add(tray);
    const s = { group: g, tray, crates: null, height: 0, slot: i };
    s.setHeight = (h) => {
      s.height = h;
      const geometry = sharedGeometry(`crates-${h}`, () => stackBoxes(h, rampRgb(h)));
      if (s.crates) {
        s.crates.geometry = geometry; // one persistent mesh per stack: the batcher regroups it by geometry every frame
        return;
      }
      s.crates = sharedMesh(`crates-${h}`, () => stackBoxes(h, rampRgb(h)), materials.block);
      s.crates.name = 'crates';
      g.add(s.crates);
    };
    s.setHeight(STAGE.start[i]);
    group.add(g);
    stacks.push(s);
  }

  // ---- number plates, one group per stall ----------------------------------------------------------------------------
  const plates = [];
  for (let i = 0; i < STAGE.slots; i++) {
    const g = new THREE.Group();
    g.name = `plate-${i}`;
    const a = dress.signs[i]; // the sign anchor, metres
    g.position.set(a[0], a[1], a[2]);
    g.add(sharedMesh('plate-back', plateBackBoxes, materials.block, false));
    const p = { group: g, value: 0, digits: null };
    p.set = (n) => {
      p.value = n;
      if (p.digits) {
        p.digits.geometry = sharedGeometry(`digits-${n}`, () => plateDigitBoxes(n));
        p.digits.visible = true;
        return;
      }
      p.digits = sharedMesh(`digits-${n}`, () => plateDigitBoxes(n), materials.block, false);
      g.add(p.digits);
    };
    p.set(STAGE.start[i]);
    group.add(g);
    plates.push(p);
  }

  // ---- Price Ledger pennants (15) hang from the cord between the two ledger posts ----------------------------------------
  const ledger = { group: new THREE.Group(), pennants: [] };
  ledger.group.name = 'price-ledger';
  const penGeo = toGeo(pennantBoxes());
  for (let k = 0; k < LEDGER.count; k++) {
    const [x, y, z] = ledgerPoint((k + 0.5) / LEDGER.count);
    const g = new THREE.Group();
    g.name = `pennant-${k}`;
    g.position.set(x * 0.5, y * 0.5, z * 0.5);
    const m = new THREE.Mesh(penGeo, materials.block);
    m.castShadow = true;
    m.userData.noPick = true;
    g.add(m);
    ledger.group.add(g);
    ledger.pennants.push({ group: g, home: g.position.clone() });
  }
  group.add(ledger.group);

  return { group, rect: { ...STAGE.rect }, stacks, slotPosition, plates, rails, ledger, update() {} };
}
export { TRAY, PLATE };
