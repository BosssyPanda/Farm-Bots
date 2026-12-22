// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/stage.js). Changes: D0, D11. To re-sync: copy the file again and re-apply the named changes.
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

export function createStage({ scene, materials, dress }) {
  const group = new THREE.Group();
  group.name = 'sorting-row';
  scene.add(group);
  const slotPosition = (i) => new THREE.Vector3(slotX(i), 0, STAGE.trayZ);

  // ---- rails (static) ------------------------------------------------------------------------------------------
  const rails = new THREE.Group();
  rails.name = 'rails';
  for (let i = 0; i < STAGE.slots; i++) {
    const m = mesh(railBoxes(), materials.block, false);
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
    const tray = mesh(trayBoxes(), materials.block);
    g.add(tray);
    const s = { group: g, tray, crates: null, height: 0, slot: i };
    s.setHeight = (h) => {
      if (s.crates) {
        g.remove(s.crates);
        s.crates.geometry.dispose();
      }
      s.height = h;
      s.crates = mesh(stackBoxes(h, rampRgb(h)), materials.block);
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
    g.add(mesh(plateBackBoxes(), materials.block, false));
    const p = { group: g, value: 0, digits: null };
    p.set = (n) => {
      if (p.digits) {
        g.remove(p.digits);
        p.digits.geometry.dispose();
      }
      p.value = n;
      p.digits = mesh(plateDigitBoxes(n), materials.block, false);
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
