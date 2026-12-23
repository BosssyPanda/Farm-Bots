// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, blocky/bossy.js). Changes: D0, D7. To re-sync: copy the file again and re-apply the named changes.
// Bossy, built from blocks in his locked colours: ivory and brown-black fur, sun-yellow hard hat with
// the ears through, orange work vest, clipboard, and the drone-pack with four rotors.
// The shape is data (buildings/bossy-model.js, in metres); this file turns it into meshes and moves it.
// He faces +z (south, toward the camera) when yaw is 0.

import * as THREE from 'three';
import { GeoBuilder, paletteColor } from './voxels.mjs';
import { BOSSY } from './buildings/bossy-model.mjs';
import { clamp, ease, mulberry32 } from './shared/util.mjs';
import { srgb } from './shared/fx.mjs';
import { getEquippedSkin, watchEquippedSkin } from './shared/equipped.mjs';

const HOVER = BOSSY.hover;
// Centre of the head above his feet, for where he looks and where the victory trail starts.
const HEAD_Y = BOSSY.parts.head.pivot[1] + 0.5;

// D7: `seed` feeds the victory trail's seeded random source; `reducedMotion` sets the bob amplitude to 0.
export const TRAIL_SEED = 0x5eed;
const BOB_AMPLITUDE = 0.07;

export function createBossy({ scene, materials, tweens, pools, start, seed = TRAIL_SEED, reducedMotion = false, followSkin = true }) {
  const root = new THREE.Group();
  root.name = 'bossy';
  const tilt = new THREE.Group();
  root.add(tilt);
  const mk = (builder, material = materials.block) => {
    const m = new THREE.Mesh(builder.build(), material);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };
  const boxesOf = (model) => {
    const b = new GeoBuilder();
    for (const [x0, y0, z0, x1, y1, z1, colour, emissive] of model.boxes) {
      b.box(x0, y0, z0, x1, y1, z1, colour, emissive ? { emissive: 1, warm: 1 } : {});
    }
    return b;
  };
  // One mesh per model group, hung on a pivot the scene can turn.
  const part = (model, parent = tilt) => {
    const g = new THREE.Group();
    g.position.set(model.pivot[0], model.pivot[1], model.pivot[2]);
    g.add(mk(boxesOf(model)));
    parent.add(g);
    return g;
  };
  const bodyG = part(BOSSY.parts.body);
  const armL = part(BOSSY.parts.armL);
  const armR = part(BOSSY.parts.armR);
  const head = part(BOSSY.parts.head);
  const headRest = BOSSY.parts.head.pivot;
  const groups = { body: bodyG, armL, armR, head };

  // Rotors: the modelled blades over a faint disc that reads as blur when they spin.
  const rotors = BOSSY.parts.rotors.map((model) => {
    const g = part(model);
    const disc = new GeoBuilder();
    const r = 0.42;
    const one = [1, 1, 1, 1];
    const zero = [0, 0, 0, 0];
    disc.quad([[-r, 0.03, r], [r, 0.03, r], [r, 0.03, -r], [-r, 0.03, -r]], [0, 1, 0], paletteColor('white'), one, zero, zero, 0);
    const haze = new THREE.Mesh(disc.build(), materials.glass);
    haze.userData.noPick = true;
    g.add(haze);
    return g;
  });

  root.position.set(start[0], start[1] + HOVER, start[2]);
  scene.add(root);

  const state = {
    yaw: 0,
    yawGoal: 0,
    x: start[0],
    z: start[2],
    baseY: start[1],
    lift: 0,
    pitch: 0,
    roll: 0,
    dip: 0,
    cheer: 0,
    loop: 0,
    looping: false,
    look: null,
    prevX: start[0],
    prevZ: start[2],
    speed: 0,
    idle: 0,
  };
  // The victory loop under way: place() stops it, or its tween would keep writing x after he was put down.
  let loopTween = null;
  const stopLoop = () => {
    if (loopTween === null) return;
    loopTween.cancel();
    loopTween = null;
    Object.assign(state, { pitch: 0, looping: false, yawGoal: 0, lift: 0 });
  };
  const lookTarget = new THREE.Vector3();
  const trailColor = srgb(0xffd27a, 3.4);
  let trailClock = 0;
  const trailRand = mulberry32(seed);
  const bobAmplitude = reducedMotion ? 0 : BOB_AMPLITUDE;

  function update(dt, t) {
    // Speed and heading from how far he moved this frame.
    const vx = (state.x - state.prevX) / Math.max(dt, 1e-4);
    const vz = (state.z - state.prevZ) / Math.max(dt, 1e-4);
    state.prevX = state.x;
    state.prevZ = state.z;
    const speed = Math.hypot(vx, vz);
    state.speed += (speed - state.speed) * Math.min(1, dt * 10);
    if (speed > 0.6 && !state.looping) state.yawGoal = Math.atan2(vx, vz);
    // Standing still for a moment, he turns to face the player (south, toward the opening view).
    state.idle = speed < 0.3 && !state.looping ? state.idle + dt : 0;
    if (state.idle > 0.7) state.yawGoal = 0;
    const diff = ((state.yawGoal - state.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    state.yaw += diff * Math.min(1, dt * 12);

    const bob = Math.sin(t * Math.PI * 2 * 1.1) * bobAmplitude;
    root.position.set(state.x, state.baseY + HOVER + bob + state.lift - state.dip * 0.3, state.z);
    root.rotation.y = state.yaw;
    // Lean into travel; dip forward when planting.
    const lean = clamp(state.speed * 0.04, 0, 0.36);
    tilt.rotation.x = lean + state.dip * 0.42 + state.pitch;
    tilt.rotation.z = state.roll + Math.sin(t * 1.7) * 0.015;

    for (let i = 0; i < rotors.length; i++) rotors[i].rotation.y += dt * (38 + state.speed * 3) * (i % 2 === 0 ? 1 : -1);

    // Arms: a small idle swing; one arm reaches down to plant; both go up to cheer.
    const swing = Math.sin(t * 2.2) * 0.08;
    armR.rotation.x = -state.dip * 1.25 + swing - state.cheer * 2.9;
    armL.rotation.x = -0.5 - swing * 0.5 - state.cheer * 2.4;
    armR.rotation.z = -state.cheer * 0.35;
    armL.rotation.z = state.cheer * 0.35;

    // Head follows the cursor when he is not busy.
    let hy = 0;
    let hx = 0;
    if (state.look && state.speed < 0.5 && !state.looping) {
      lookTarget.copy(state.look).sub(root.position);
      const want = Math.atan2(lookTarget.x, lookTarget.z);
      hy = clamp(((want - state.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI, -0.95, 0.95);
      hx = clamp(-Math.atan2(lookTarget.y - HEAD_Y, Math.hypot(lookTarget.x, lookTarget.z)), -0.3, 0.45);
    }
    head.position.set(headRest[0], headRest[1] + Math.sin(t * Math.PI * 2 * 1.1 + 0.9) * 0.018, headRest[2]);
    head.rotation.y += (hy - head.rotation.y) * Math.min(1, dt * 7);
    head.rotation.x += (hx + state.dip * 0.25 - state.cheer * 0.25 - head.rotation.x) * Math.min(1, dt * 7);

    if (state.looping) {
      trailClock += dt;
      while (trailClock > 0.012) {
        trailClock -= 0.012;
        pools.glow.spawn({
          x: root.position.x + (trailRand() - 0.5) * 0.2,
          y: root.position.y + HEAD_Y * 0.7 + (trailRand() - 0.5) * 0.3,
          z: root.position.z + (trailRand() - 0.5) * 0.2,
          life: 0.8, size: 0.34, endSize: 0.03, color: trailColor,
        });
      }
    }
  }

  // A skin swaps the boxes of his four parts and his rotors (same pivots, same groups), so every move keeps working: the groups
  // and their order under `tilt` are the ones the stage and the shrug find him by. `parts` is {body, head, armL, armR, rotors?}.
  function setModel(parts = BOSSY.parts) {
    for (const key of Object.keys(groups)) {
      const mesh = groups[key].children[0];
      mesh.geometry.dispose();
      mesh.geometry = boxesOf(parts[key]).build();
    }
    if (parts.rotors) {
      rotors.forEach((g, i) => {
        const mesh = g.children[0];
        mesh.geometry.dispose();
        mesh.geometry = boxesOf(parts.rotors[i]).build();
      });
    }
  }
  // He wears save.cosmetics.equipped (shared/equipped.mjs): the skin is read when he is made and followed on every change.
  // The skin models load on first use, so a player in Foreman Classic never downloads them.
  let wornSkin = null;
  let wearTicket = 0;
  function wear(id) {
    if (id === wornSkin) return;
    const ticket = ++wearTicket;
    if (id === null) {
      wornSkin = null;
      setModel(BOSSY.parts);
      return;
    }
    import('./skins/index.mjs').then((skins) => {
      if (ticket !== wearTicket) return;
      wornSkin = skins.SKIN_IDS.includes(id) ? id : null;
      setModel(wornSkin === null ? BOSSY.parts : skins.skinParts(wornSkin));
    });
  }
  root.userData.wearSkin = wear;
  // followSkin false: a picture of one skin (shared/modelShot.mjs) that must not change with the player's own.
  if (followSkin) {
    watchEquippedSkin(root, (target, id) => target.userData.wearSkin(id));
    wear(getEquippedSkin());
  }

  return {
    root,
    state,
    setModel,
    wear,
    get skin() {
      return wornSkin;
    },
    get position() {
      return root.position;
    },
    update,
    // Puts him down at once. A victory loop under way stops (no landing, no cheer): back to ready or a new run.
    place(x, z) {
      stopLoop();
      state.x = state.prevX = x;
      state.z = state.prevZ = z;
    },
    moveTo(x, z, duration, easing = ease.linear) {
      return tweens.to(state, { x, z }, { duration, ease: easing });
    },
    face(yaw) {
      state.yawGoal = yaw;
    },
    dip() {
      state.dip = 1;
      tweens.to(state, { dip: 0 }, { duration: 0.2, ease: ease.outCubic });
    },
    cheer(on) {
      tweens.to(state, { cheer: on ? 1 : 0 }, { duration: on ? 0.35 : 0.5, ease: on ? ease.outBack : ease.inOutSine });
    },
    lookAt(v) {
      state.look = v;
    },
    // A loop-the-loop above where he stands, leaving a glowing trail, then a landing.
    victoryLoop(duration = 1.6, radius = 2.6, onDone) {
      state.looping = true;
      state.yawGoal = Math.PI / 2;
      const x0 = state.x;
      const o = { a: 0 };
      loopTween = tweens.to(o, { a: Math.PI * 2 }, {
        duration,
        ease: ease.inOutSine,
        onUpdate: () => {
          state.x = x0 + Math.sin(o.a) * radius;
          state.lift = 0.6 + (1 - Math.cos(o.a)) * radius;
          state.pitch = -o.a;
        },
        onDone: () => {
          loopTween = null;
          state.x = x0;
          state.pitch = 0;
          state.looping = false;
          state.yawGoal = 0;
          tweens.to(state, { lift: 0 }, { duration: 0.45, ease: ease.outBack });
          if (onDone) onDone();
        },
      });
    },
  };
}
