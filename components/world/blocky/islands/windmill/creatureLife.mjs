// Adapted from the founder-approved look sample (look-samples commit 9f34654, blocky/islands/windmill/creatureLife.js). Changes: D0, D20. To re-sync: copy the file again and re-apply the named changes.
// D20: the models arrive lit (the worker baked their light, partsLight.mjs), and where they stand comes from creatures.mjs; the geese's
//      flap model (GOOSE_FLAP, the win's) is a second lit set, shown for the win by `flap(on)`.
// Windmill Works life stage: puts the mill cat, the geese and the mice into the scene as movable parts and gives them small idle behaviour.
// Metres, scene origin = island centre.   createCreatureLife({ scene, materials, lit, perch }) -> { update(dt, t), flap(on), cat, geese, mice }
import * as THREE from 'three';
import { CAT_YAW, SWIMMERS, BANK_GEESE, MOUSE_ROUTES, catPlace } from './creatures.mjs';
import { createModelParts } from './parts.mjs';

const place = (opts, lit, x, y, z, yaw) => {
  const built = createModelParts({ ...opts, lit, origin: [x, y, z], shadow: true });
  built.root.rotation.y = yaw;
  return built;
};

export function createCreatureLife({ scene, materials, lit, perch }) {
  const opts = { scene, materials };

  // ---- the mill cat on the granary ridge cap (anchor catPerch), facing south toward the yard; the stretch pose swaps in every 12 s
  const [cx, cy, cz] = catPlace(perch);
  const sit = place(opts, lit.cat, cx, cy, cz, CAT_YAW);
  const stretch = place(opts, lit.catStretch, cx, cy, cz, CAT_YAW);
  stretch.root.visible = false;
  const cat = { sit, stretch };

  // ---- four geese on the millpond (waterline y 0, the model sunk 0.15 m), two on the bank
  const geese = [];
  SWIMMERS.forEach(([x, z, ph], i) => {
    const g = place(opts, lit.goose, x, -0.15, z, ph);
    const flap = place(opts, lit.gooseFlap, x, -0.15, z, ph);
    flap.root.visible = false;
    geese.push({ ...g, flap, kind: 'swim', cx: x, cz: z, ph, rx: 0.5 + 0.12 * (i % 2), rz: 0.35 });
  });
  BANK_GEESE.forEach(([x, z, yaw]) => {
    const g = place(opts, lit.goose, x, 0, z, yaw);
    const flap = place(opts, lit.gooseFlap, x, 0, z, yaw);
    flap.root.visible = false;
    geese.push({ ...g, flap, kind: 'bank', cx: x, cz: z, ph: yaw });
  });

  // ---- five mice: two on sack stacks, three on the ground between them, each darting between short waypoints
  const mice = MOUSE_ROUTES.map((r, i) => {
    const m = place(opts, lit.mouse, r[0][0], r[0][1], r[0][2], i * 1.3);
    return { ...m, route: r, ph: i * 3.7, seg: 0 };
  });

  // The win: every goose beats its wings (the flap model stands in for the folded one).
  let flapping = false;
  const flap = (on) => {
    flapping = !!on;
    for (const g of geese) {
      g.root.visible = !flapping;
      g.flap.root.visible = flapping;
    }
  };

  const v = new THREE.Vector3();
  function update(dt, t) {
    // cat: blink (eyes squash for 0.15 s every 4 s), tail sway, stretch for 1.8 s every 12 s
    const stretching = (t % 12) > 10.2;
    sit.root.visible = !stretching;
    stretch.root.visible = stretching;
    const blink = (t % 4) > 3.85 ? 0.1 : 1;
    for (const c of [sit, stretch]) {
      if (c.parts.eyes) c.parts.eyes.scale.y = blink;
      if (c.parts.tail) c.parts.tail.rotation.y = Math.sin(t * 1.3) * 0.35;
    }
    // geese: slow loops with a paddling bob; the bank pair peck
    for (const g of geese) {
      if (g.kind === 'swim') {
        const a = t * 0.22 + g.ph;
        const x = g.cx + Math.cos(a) * g.rx;
        const z = g.cz + Math.sin(a) * g.rz;
        g.root.position.set(x, -0.15 + Math.sin(t * 2.2 + g.ph) * 0.012, z);
        g.root.rotation.y = Math.atan2(-Math.sin(a) * g.rx, Math.cos(a) * g.rz);
        g.flap.root.position.copy(g.root.position);
        g.flap.root.rotation.y = g.root.rotation.y;
      } else if (g.parts.neck) {
        g.parts.neck.rotation.x = Math.max(0, Math.sin(t * 0.8 + g.ph * 3)) * 0.5;
      }
    }
    // mice: dart to the next waypoint (0.7 s), wait (1.6 s), back
    for (const m of mice) {
      const cycle = (t + m.ph) % 4.6;
      const leg = Math.floor((t + m.ph) / 4.6) % 2;
      const a = m.route[leg];
      const b = m.route[1 - leg];
      const k = Math.min(1, Math.max(0, (cycle - 1.6) / 0.7));
      const e = k * k * (3 - 2 * k);
      v.set(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e);
      m.root.position.copy(v);
      if (k > 0 && k < 1) m.root.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]);
    }
  }
  return { update, flap, cat, geese, mice };
}
