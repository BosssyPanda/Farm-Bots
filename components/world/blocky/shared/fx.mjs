// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, shared/fx.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Cube particles: one InstancedMesh per pool, simulated on the CPU. Used for smoke, soil specks, petals,
// sparkles, mist and fireworks. "glow" pools are additive and take bright colours that bloom.

import * as THREE from 'three';
import { ease, mulberry32 } from './util.mjs';

// Cosmetic spin only; seeded so pictures repeat.
const spinRnd = mulberry32(9917);

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();
const _c = new THREE.Color();

export class Particles {
  // shape: the particle's geometry (default a cube, 1 unit across).
  constructor(scene, capacity, { glow = false, opacity = 1, shape = null } = {}) {
    this.capacity = capacity;
    this.items = [];
    this.tint = new THREE.Color(1, 1, 1);
    this.glow = glow;
    const material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: glow || opacity < 1,
      opacity,
      blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: !glow && opacity >= 1,
      fog: !glow,
    });
    this.mesh = new THREE.InstancedMesh(shape || new THREE.BoxGeometry(1, 1, 1), material, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, _c.set(1, 1, 1));
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.userData.noPick = true;
    this.mesh.renderOrder = glow ? 6 : 2;
    scene.add(this.mesh);
  }

  // o: { x, y, z, vx, vy, vz, life, size, endSize, color (THREE.Color, linear), gravity, drag, spin,
  //      delay, target (THREE.Vector3, flies there along an arc), onDone }
  spawn(o) {
    if (this.items.length >= this.capacity) this.items.shift();
    const it = {
      x: o.x, y: o.y, z: o.z,
      vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0,
      life: o.life ?? 1, age: -(o.delay || 0),
      size: o.size ?? 0.15, endSize: o.endSize ?? 0,
      r: o.color.r, g: o.color.g, b: o.color.b,
      gravity: o.gravity ?? 0, drag: o.drag ?? 0, spin: o.spin ?? 0,
      rot: spinRnd() * 6.283,
      target: o.target || null,
      sx: o.x, sy: o.y, sz: o.z,
      arc: o.arc ?? 2,
      onDone: o.onDone || null,
      fadeIn: o.fadeIn ?? 0,
    };
    this.items.push(it);
    return it;
  }

  update(dt) {
    const items = this.items;
    let n = 0;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      it.age += dt;
      if (it.age < 0) {
        items[n++] = it;
        continue;
      }
      if (it.age >= it.life) {
        if (it.onDone) it.onDone();
        continue;
      }
      const k = it.age / it.life;
      if (it.target) {
        // Fly along an arc to a moving target (the wheat counter).
        const e = ease.inOutCubic(k);
        const lift = Math.sin(k * Math.PI) * it.arc;
        it.x = it.sx + (it.target.x - it.sx) * e;
        it.y = it.sy + (it.target.y - it.sy) * e + lift;
        it.z = it.sz + (it.target.z - it.sz) * e;
      } else {
        const d = Math.exp(-it.drag * dt);
        it.vx *= d;
        it.vy = it.vy * d - it.gravity * dt;
        it.vz *= d;
        it.x += it.vx * dt;
        it.y += it.vy * dt;
        it.z += it.vz * dt;
      }
      it.rot += it.spin * dt;
      items[n++] = it;
    }
    items.length = n;

    const mesh = this.mesh;
    let w = 0;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.age < 0) continue;
      const k = it.age / it.life;
      let size = it.size + (it.endSize - it.size) * k;
      if (it.fadeIn > 0) size *= Math.min(1, it.age / it.fadeIn);
      _e.set(it.rot, it.rot * 0.7, 0);
      _q.setFromEuler(_e);
      _p.set(it.x, it.y, it.z);
      _s.set(size, size, size);
      _m.compose(_p, _q, _s);
      mesh.setMatrixAt(w, _m);
      const f = this.glow ? 1 - k * k : 1;
      _c.setRGB(it.r * this.tint.r * f, it.g * this.tint.g * f, it.b * this.tint.b * f);
      mesh.setColorAt(w, _c);
      w++;
    }
    mesh.count = w;
    if (w > 0) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }

  clear() {
    this.items.length = 0;
    this.mesh.count = 0;
  }
}

const srgb = (hex, power = 1) => new THREE.Color().setHex(hex).multiplyScalar(power);

export const FIREWORK_PALETTES = [
  [0xffd27a, 0xfff2c4],
  [0xff8fb0, 0xffd0dc],
  [0x7fe3f0, 0xe9fdff],
  [0xff9a5a, 0xffe2a0],
  [0xb8f08a, 0xf4ffd8],
];

// One firework: a rising spark with a trail, then a burst. `at(delay, fn)` schedules on scene time.
export function launchFirework({ glow, at, from, apex, palette, rnd, onBurst }) {
  const rise = 0.6;
  const steps = 12;
  for (let i = 0; i < steps; i++) {
    at((i / steps) * rise, () => {
      const k = i / steps;
      const e = 1 - (1 - k) * (1 - k);
      glow.spawn({
        x: from.x + (apex.x - from.x) * e,
        y: from.y + (apex.y - from.y) * e,
        z: from.z + (apex.z - from.z) * e,
        vx: (rnd() - 0.5) * 0.6, vy: -0.4, vz: (rnd() - 0.5) * 0.6,
        life: 0.5, size: 0.36, endSize: 0.04,
        color: srgb(0xffe2a0, 3.2),
      });
    });
  }
  at(rise, () => {
    if (onBurst) onBurst(apex);
    const main = srgb(palette[0], 4.2);
    const hot = srgb(palette[1], 5.5);
    const count = 180;
    for (let i = 0; i < count; i++) {
      // Even spread over a sphere.
      const u = (i + 0.5) / count;
      const phi = Math.acos(1 - 2 * u);
      const th = i * 2.39996;
      const sp = 13 + rnd() * 7;
      glow.spawn({
        x: apex.x, y: apex.y, z: apex.z,
        vx: Math.sin(phi) * Math.cos(th) * sp,
        vy: Math.cos(phi) * sp,
        vz: Math.sin(phi) * Math.sin(th) * sp,
        life: 1.5 + rnd() * 0.8, size: 0.62, endSize: 0.08,
        gravity: 4.2, drag: 1.5, spin: 3,
        color: i % 5 === 0 ? hot : main,
      });
    }
    for (let i = 0; i < 16; i++) {
      glow.spawn({
        x: apex.x, y: apex.y, z: apex.z,
        vx: (rnd() - 0.5) * 3, vy: (rnd() - 0.5) * 3, vz: (rnd() - 0.5) * 3,
        life: 0.4, size: 1.8, endSize: 0.2,
        color: hot,
      });
    }
    // Late crackle.
    for (let i = 0; i < 22; i++) {
      const dx = (rnd() - 0.5) * 9;
      const dy = (rnd() - 0.7) * 6;
      const dz = (rnd() - 0.5) * 9;
      glow.spawn({
        x: apex.x + dx, y: apex.y + dy, z: apex.z + dz,
        life: 0.18, size: 0.42, endSize: 0.04, delay: 0.55 + rnd() * 0.6,
        color: srgb(0xffffff, 4.5),
      });
    }
  });
}

export { srgb };
