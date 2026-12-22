// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/cast.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The living cast of Market Town in their static poses: seven shoppers, the donkey with its cart, the cat on booth 3's
// awning and nine pigeons. Each entry is { group, parts, home } so the next stage can walk, flap and sit them down:
// `group` is positioned in metres (feet on the ground), `parts` are the part pivots from creatureKit, `home` is where
// they were placed.

import * as THREE from 'three';
import { buildCreature } from './creatureKit.mjs';
import { SHOPPER_LOOKS, shopperFor, DONKEY, CART, CAT, PIGEON } from './creatures.mjs';

export function createCast({ scene, materials, dress }) {
  const root = new THREE.Group();
  root.name = 'cast';
  scene.add(root);
  const put = (entry, x, y, z, yaw = 0) => {
    entry.group.position.set(x, y, z);
    entry.group.rotation.y = yaw;
    entry.home = new THREE.Vector3(x, y, z);
    entry.yaw = yaw;
    root.add(entry.group);
    return entry;
  };

  // ---- shoppers (all six looks; the child stands beside an adult) -------------------------------------------------------
  const shoppers = dress.cast.shoppers.map((s, i) => {
    const look = SHOPPER_LOOKS.find((l) => l.name === s.look);
    const model = shopperFor(look);
    const e = buildCreature(model, materials, { name: `shopper-${s.look}-${i}`, scale: model.scale });
    e.look = s.look;
    return put(e, s.x, 0, s.z, s.yaw);
  });

  // ---- donkey and cart: the cart is a second model in the same group, behind the donkey ---------------------------------
  let donkey = null;
  if (dress.cast.donkey) {
    const d = dress.cast.donkey;
    donkey = buildCreature(DONKEY, materials, { name: 'donkey' });
    const off = DONKEY.cartOffset || [0, 0, -1.5];
    const cart = buildCreature(CART, materials, { into: donkey.group, at: off, name: 'cart' });
    donkey.parts.cart = cart.parts.cart;
    put(donkey, d.x, 0, d.z, d.yaw);
  }

  // ---- cat on booth 3's awning (anchor roof3) -------------------------------------------------------------------------------
  const cat = put(buildCreature(CAT, materials, { name: 'cat' }), dress.roof3[0], dress.roof3[1], dress.roof3[2], 0.15);

  // ---- pigeons: 4 on the clock tower, 3 on the row-house gables, 2 on the plaza by the fountain ------------------------------
  const pigeons = [];
  const spots = [
    ...dress.perches.tower.map((p, i) => [p[0], p[1], p[2], 0.7 + i * 1.3]),
    ...dress.perches.gables.map((p, i) => [p[0], p[1], p[2], -0.4 + i * 1.1]),
    ...dress.cast.plazaPigeons.map((p) => [p.x, 0, p.z, p.yaw]),
  ];
  spots.forEach(([x, y, z, yaw], i) => pigeons.push(put(buildCreature(PIGEON, materials, { name: `pigeon-${i}` }), x, y, z, yaw)));

  return { group: root, shoppers, donkey, cat, pigeons };
}
