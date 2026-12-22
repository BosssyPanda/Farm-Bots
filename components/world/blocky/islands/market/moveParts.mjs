// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/moveParts.js). Changes: D0, D11. To re-sync: copy the file again and re-apply the named changes.
// The extra moving parts Market Town needs for stage 2, as three.js objects (everything that moves is a plain group, so
// living.js and demo.js, which hold no three.js, can turn and lift them):
//   clock hands (hour, minute, second) on the south face of the clock tower, and the bell with its clapper
//   the compare bracket: a gold frame of light on the flagstones under the two trays being compared
//   a gold tray and a gold lid per stack (shown when a stack is settled / when the golden wave passes)
//   a two-sided pennant per Price Ledger pennant: cream on the front, a colour of the teal-to-red ramp on the back
// All of it is created hidden or at rest, so Home Farm and the static scene look exactly as before until a demo starts.

import * as THREE from 'three';
import { GeoBuilder } from '../../voxels.mjs';
import { BELL } from './bellModel.mjs';
import { TRAY, trayBoxes, rampRgb, pennantBoxes } from './stageGeometry.mjs';
import { STAGE, slotX } from './stageSpec.mjs';

const BLOCK = 0.5;
const lin = (v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const rgbLin = (rgb) => rgb.map(lin);
const GOLD = [255, 208, 84];
const GOLD_GLOW = [255, 214, 110];

function geo(boxes, { emissive = false } = {}) {
  const b = new GeoBuilder();
  for (const [x0, y0, z0, x1, y1, z1, colour] of boxes) {
    b.box(x0, y0, z0, x1, y1, z1, Array.isArray(colour) ? rgbLin(colour) : colour, emissive ? { emissive: 1, warm: 1 } : {});
  }
  return b.build();
}
function meshOf(boxes, material, { shadow = false, emissive = false } = {}) {
  const m = new THREE.Mesh(geo(boxes, { emissive }), material);
  m.castShadow = shadow;
  m.receiveShadow = false;
  m.userData.noPick = true;
  return m;
}
const scaled = (boxes) => boxes.map(([x0, y0, z0, x1, y1, z1, c]) => [x0 * BLOCK, y0 * BLOCK, z0 * BLOCK, x1 * BLOCK, y1 * BLOCK, z1 * BLOCK, c]);

export function createMoveParts({ scene, materials, stage, dress }) {
  const root = new THREE.Group();
  root.name = 'market-move-parts';
  scene.add(root);

  // ---- clock hands: pivot at the hub, hands point up (12 o'clock) at rest ----------------------------------------------
  const cc = dress.clockCentre; // metres: the centre of the face, one block proud of it
  const hub = new THREE.Group();
  hub.name = 'clock-hands';
  hub.position.set(cc[0], cc[1], cc[2] - 0.43);
  const hand = (boxes, z) => {
    const g = new THREE.Group();
    g.position.z = z;
    g.add(meshOf(boxes, materials.block));
    hub.add(g);
    return g;
  };
  const hour = hand([[-0.07, -0.14, 0, 0.07, 0.68, 0.024, 'ink']], 0);
  const minute = hand([[-0.05, -0.18, 0, 0.05, 1.04, 0.024, 'ink']], 0.03);
  const second = hand([[-0.016, -0.26, 0, 0.016, 1.14, 0.018, 'brick'], [-0.07, -0.07, 0, 0.07, 0.07, 0.018, 'brick']], 0.06);
  hub.add(meshOf([[-0.09, -0.09, 0.0, 0.09, 0.09, 0.09, 'brass']], materials.block));
  root.add(hub);

  // ---- the bell: body and clapper on the anchor `bell` --------------------------------------------------------------------
  const bellRoot = new THREE.Group();
  bellRoot.name = 'bell';
  bellRoot.position.set(dress.bell[0], dress.bell[1], dress.bell[2]);
  const bellBody = meshOf(scaled(BELL.body), materials.block, { shadow: true });
  bellRoot.add(bellBody);
  const clapper = new THREE.Group();
  clapper.position.y = -1.3 * BLOCK;
  // the clapper boxes are given relative to the anchor; the pivot is where it hangs from (the lip of the bell, 1.3 blocks down)
  clapper.add(meshOf(scaled(BELL.clapper.map(([x0, y0, z0, x1, y1, z1, c]) => [x0, y0 + 1.3, z0, x1, y1 + 1.3, z1, c])), materials.block));
  bellRoot.add(clapper);
  root.add(bellRoot);

  // ---- compare bracket: a gold frame round both trays, with a bar between them -----------------------------------------------
  const bracketBoxes = (() => {
    const half = STAGE.pitch / 2 + TRAY.w / 2 + 0.08; // from the pair's centre to the outer edge of the frame
    const hz = TRAY.d / 2 + 0.08;
    const t = 0.07;
    const y0 = 0.004;
    const y1 = 0.05;
    return [
      [-half, y0, -hz, half, y1, -hz + t, GOLD_GLOW],
      [-half, y0, hz - t, half, y1, hz, GOLD_GLOW],
      [-half, y0, -hz + t, -half + t, y1, hz - t, GOLD_GLOW],
      [half - t, y0, -hz + t, half, y1, hz - t, GOLD_GLOW],
      [-t / 2, y0, -hz + t, t / 2, y1, hz - t, GOLD_GLOW],
    ];
  })();
  const bracket = meshOf(bracketBoxes, materials.block, { emissive: true });
  bracket.visible = false;
  bracket.name = 'compare-bracket';
  root.add(bracket);

  // ---- a gold tray and a gold lid for every stack ---------------------------------------------------------------------------------
  const goldTrays = stage.stacks.map((s) => {
    const m = meshOf(trayBoxes().map(([x0, y0, z0, x1, y1, z1]) => [x0, y0, z0, x1, y1, z1, GOLD]), materials.block, { shadow: true });
    m.visible = false;
    m.name = 'gold-tray';
    s.group.add(m);
    return m;
  });
  const lids = stage.stacks.map((s) => {
    const top = TRAY.top + s.height * 0.5;
    const m = meshOf([[-0.42, top + 0.03, -0.42, 0.42, top + 0.08, 0.42, GOLD_GLOW]], materials.block, { emissive: true });
    m.visible = false;
    m.name = 'gold-lid';
    s.group.add(m);
    return m;
  });

  // ---- two-sided ledger pennants --------------------------------------------------------------------------------------------------
  const pennants = stage.ledger.pennants.map((p, k) => {
    const g = p.group;
    for (const child of g.children.slice()) g.remove(child);
    const back = rampRgb(1 + (7 * k) / (stage.ledger.pennants.length - 1));
    const dark = back.map((v) => Math.round(v * 0.8));
    const faces = [];
    pennantBoxes().forEach(([x0, y0, , x1, y1, , colour], r) => {
      faces.push([x0, y0, 0, x1, y1, 0.012, colour]);
      faces.push([x0, y0, -0.012, x1, y1, 0, r === 0 ? dark : back]);
    });
    const m = meshOf(faces, materials.block, { shadow: true });
    g.add(m);
    return g;
  });

  // ---- positions of the slots, for the demo --------------------------------------------------------------------------------------
  const slotXs = Array.from({ length: STAGE.slots }, (_, i) => slotX(i));

  return {
    root,
    clock: { hour, minute, second },
    bell: { root: bellRoot, clapper },
    bracket,
    goldTrays,
    lids,
    pennants,
    slotXs,
  };
}
