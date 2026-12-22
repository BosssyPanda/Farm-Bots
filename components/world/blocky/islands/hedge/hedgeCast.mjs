// Ported from the founder-approved look sample (look-samples commit 59f111a, blocky/islands/hedge/hedgeCast.js), option B only. Changes: D0 (imports end in .mjs, shared/ one level up), D14 (curl(on): the win rolls every hedgehog up). To re-sync: copy the file again and re-apply the named changes.
// The animals of the Hedge Maze island in the scene: 4 hedgehogs wandering the south lawn (they curl into a ball when Bossy passes within
// 2 m) and 1 owl on the landmark's rail that turns its head every 7 seconds. Models come from creatures.js (plain data, metres).
//   createCast({ scene, materials, island, creatures, option }) -> { hedgehogs[], owl, update(dt, t, bossyPosition) }
//   hedgehog { group, walk (group), ball (group), home, state: 'walk' | 'curl' }    owl { group, parts: { body, head, tail } }

import * as THREE from 'three';
import { mulberry32 } from '../../shared/util.mjs';
import { buildCreature } from '../market/creatureKit.mjs';

const BLOCK = 0.5;

export function createCast({ scene, materials, island, creatures, option = 'B', reduced = false }) {
  const rnd = mulberry32(4242);
  const A = island.kit.anchors;
  const out = { hedgehogs: [], owl: null };
  let forced = false;
  const root = new THREE.Group();
  root.name = 'hedge-cast';
  scene.add(root);

  // ------------------------------------------------------------ hedgehogs: wander inside 3 m of the lawn's middle, curl when Bossy is within 2 m
  const home = A.hedgehogHome ? [A.hedgehogHome[0] * BLOCK + 1.5, A.hedgehogHome[2] * BLOCK - 0.4] : [0, 19];
  for (let i = 0; i < 4; i++) {
    const group = new THREE.Group();
    group.name = `hedgehog${i}`;
    const walk = buildCreature(creatures.hedgehogModel(), materials, { name: 'walk', scale: 1.5 });
    const ball = buildCreature(creatures.hedgehogBallModel(), materials, { name: 'ball', scale: 1.5 });
    ball.group.visible = false;
    group.add(walk.group, ball.group);
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const hx = home[0] + Math.cos(a) * 2.4;
    const hz = home[1] + Math.sin(a) * 1.2;
    group.position.set(hx, 0, hz);
    root.add(group);
    out.hedgehogs.push({
      group, walk, ball, home: [home[0], home[1]], target: [hx, hz], pos: [hx, hz], yaw: rnd() * 6.28, wait: rnd() * 2, curl: 0, phase: rnd() * 6, speed: 0.42 + rnd() * 0.12,
    });
  }

  // ------------------------------------------------------------ the owl: on the rail of the Belvedere (A) or a lantern post of the tree's planter (B)
  const perch = option === 'A' ? A.ownerPerch : A.post0;
  if (perch) {
    const owl = buildCreature(creatures.owlModel(), materials, { name: 'owl', scale: 1.8 });
    const y = option === 'A' ? perch[1] * BLOCK : perch[1] * BLOCK + 0.3;
    // A: the south side of the gallery rail (the north side is hidden from the game camera), facing south
    const pz = option === 'A' ? 2 * A.landmark[2] - perch[2] : perch[2];
    owl.group.position.set(perch[0] * BLOCK, y, pz * BLOCK);
    owl.group.rotation.y = 0;
    root.add(owl.group);
    out.owl = { group: owl.group, parts: owl.parts, turn: 0, nextTurn: 7 };
  }

  out.curl = (on) => { forced = on; };
  out.update = (dt, t, bossy) => {
    const calm = reduced ? 0 : 1;
    for (const h of out.hedgehogs) {
      const bx = bossy ? bossy.x : 1e9;
      const bz = bossy ? bossy.z : 1e9;
      const near = forced || Math.hypot(h.pos[0] - bx, h.pos[1] - bz) < 2.0;
      h.curl += ((near ? 1 : 0) - h.curl) * Math.min(1, dt * 6);
      const curled = h.curl > 0.5;
      h.walk.group.visible = !curled;
      h.ball.group.visible = curled;
      if (!curled && calm) {
        h.wait -= dt;
        const dx = h.target[0] - h.pos[0];
        const dz = h.target[1] - h.pos[1];
        const d = Math.hypot(dx, dz);
        if (d < 0.1) {
          if (h.wait <= 0) {
            const ang = rnd() * Math.PI * 2;
            const r = rnd() * 3.0;
            h.target = [h.home[0] + Math.cos(ang) * r, h.home[1] + Math.sin(ang) * r * 0.5];
            h.wait = 1.5 + rnd() * 3;
          }
        } else {
          const want = Math.atan2(dx, dz);
          let da = want - h.yaw;
          da = Math.atan2(Math.sin(da), Math.cos(da));
          h.yaw += da * Math.min(1, dt * 5);
          h.pos[0] += Math.sin(h.yaw) * h.speed * dt;
          h.pos[1] += Math.cos(h.yaw) * h.speed * dt;
          h.phase += dt * 9;
          const sw = Math.sin(h.phase) * 0.6;
          const p = h.walk.parts;
          if (p.legFL) { p.legFL.rotation.x = sw; p.legBR.rotation.x = sw; p.legFR.rotation.x = -sw; p.legBL.rotation.x = -sw; }
          if (p.head) p.head.rotation.x = Math.sin(h.phase * 0.5) * 0.12;
        }
      }
      h.group.position.set(h.pos[0], 0, h.pos[1]);
      h.group.rotation.y = h.yaw;
    }
    if (out.owl) {
      const o = out.owl;
      if (calm && t >= o.nextTurn) {
        o.nextTurn = t + 7;
        o.turn = o.turn === 0 ? 1 : 0;
      }
      const goal = o.turn ? 1.4 : 0;
      const cur = o.parts.head.rotation.y;
      o.parts.head.rotation.y = cur + (goal - cur) * Math.min(1, dt * 7);
    }
  };
  return out;
}
