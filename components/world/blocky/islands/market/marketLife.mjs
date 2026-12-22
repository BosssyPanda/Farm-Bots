// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/marketLife.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Everything on Market Town that moves by itself and is not a person or an animal: the waterfall off the east rim and its
// mist, chimney smoke, blossom petals, lantern glows, fireflies, morning sun motes and rain. Copied from the Home Farm
// life.js (which is tied to Home's windmill, hens and chimney anchors) with the Home-only parts removed; Home Farm is
// untouched. `land` is the island group (block units, scaled to metres); everything else is in metres.

import * as THREE from 'three';
import { GeoBuilder } from '../../voxels.mjs';
import { mulberry32, clamp, lerp, smoothstep } from '../../shared/util.mjs';
import { srgb } from '../../shared/fx.mjs';

const BLOCK = 0.5;

export function createMarketLife({ scene, materials, island, dress, pools, seed = 5151 }) {
  const rnd = mulberry32(seed);
  const m = (p) => new THREE.Vector3(p[0] * BLOCK, p[1] * BLOCK, p[2] * BLOCK);
  const root = new THREE.Group();
  root.name = 'life';
  scene.add(root);

  // ------------------------------------------------------------ waterfalls (metres)
  const waterMaterials = [materials.water];
  function addFall(x0, x1, z0, z1, yTop, length, parent = root, yWorld = 0) {
    const mat = materials.water.clone();
    mat.uniforms.uFadeY.value.set(yWorld + yTop - length, yWorld + yTop - length * 0.55);
    waterMaterials.push(mat);
    const b = new GeoBuilder();
    b.box(x0, yTop - length, z0, x1, yTop, z1, 'water', { skip: '+y-y' });
    const mesh = new THREE.Mesh(b.build(), mat);
    mesh.renderOrder = 3;
    mesh.userData.noPick = true;
    parent.add(mesh);
    return mesh;
  }
  const f = island.fall;
  const fall = { x: ((f.x0 + f.x1) / 2) * BLOCK, z: ((f.z0 + f.z1) / 2) * BLOCK, length: 27, yTop: -0.15 };
  addFall(f.x0 * BLOCK, f.x1 * BLOCK, f.z0 * BLOCK, f.z1 * BLOCK, fall.yTop, fall.length);
  let mistClock = 0;

  // ------------------------------------------------------------ smoke (every chimney), petals (the blossom crowns)
  const chimneys = dress.chimneys.map((c) => new THREE.Vector3(c[0], c[1], c[2]));
  const blossoms = island.petals.map(m);
  let smokeClock = 0;
  let smokeNext = 0;
  let petalClock = 0;
  const smokeColor = srgb(0xe9e2d6);
  const mistColor = srgb(0xffffff);
  const petalColors = [srgb(0xf4b6c8), srgb(0xfad0dc), srgb(0xe88fae)];

  // ------------------------------------------------------------ lantern glows
  const glowTex = (() => {
    const size = 48;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const r = Math.hypot((x + 0.5) / size - 0.5, (y + 0.5) / size - 0.5) * 2;
        data.set([255, 255, 255, Math.round(Math.pow(Math.max(0, 1 - r), 2.4) * 255)], (y * size + x) * 4);
      }
    }
    const t = new THREE.DataTexture(data, size, size);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  })();
  const glows = island.kit.glows.map((p, i) => {
    const mat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffb04e, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
    const s = new THREE.Sprite(mat);
    s.position.copy(m(p));
    s.scale.setScalar(2.4);
    s.userData.noPick = true;
    s.renderOrder = 5;
    root.add(s);
    return { s, mat, seed: i * 1.7 };
  });

  // ------------------------------------------------------------ fireflies and sun motes
  function wanderers(count, box, sizePx, color) {
    const pos = new Float32Array(count * 3);
    const seedAttr = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos.set([lerp(box[0], box[3], rnd()), lerp(box[1], box[4], rnd()), lerp(box[2], box[5], rnd())], i * 3);
      seedAttr[i] = rnd();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seedAttr, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uSize: { value: sizePx }, uColor: { value: color } },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        uniform float uSize;
        varying float vPulse;
        void main() {
          vec3 p = position;
          float t = uTime * (0.25 + aSeed * 0.35);
          p.x += sin(t * 1.3 + aSeed * 30.0) * 1.4;
          p.y += sin(t * 1.9 + aSeed * 50.0) * 0.5;
          p.z += cos(t * 1.1 + aSeed * 70.0) * 1.4;
          vPulse = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (1.2 + aSeed * 2.0) + aSeed * 90.0), 3.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uSize * (38.0 / -mv.z);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uAlpha;
        uniform vec3 uColor;
        varying float vPulse;
        void main() {
          gl_FragColor = vec4(uColor, uAlpha * vPulse);
        }
      `,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.userData.noPick = true;
    points.renderOrder = 5;
    root.add(points);
    return mat;
  }
  const fireflies = wanderers(60, [-24, 0.4, -12, 24, 3.2, 20], 3.2, srgb(0xd8ff8a, 3.2));
  const motes = wanderers(90, [-12, 0.3, 0, 12, 6, 16], 1.6, srgb(0xffe2a0, 1.2));

  // ------------------------------------------------------------ rain (4,000 streaks)
  const RAIN = 4000;
  const rainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uColor: { value: new THREE.Color(0xc8d8ee) } },
    vertexShader: /* glsl */ `
      attribute vec4 aDrop; // x, z, phase, speed
      attribute float aEnd;
      uniform float uTime;
      varying float vA;
      void main() {
        float h = 62.0;
        float y = 34.0 - mod(aDrop.z * h + uTime * aDrop.w, h);
        vec3 p = vec3(aDrop.x + y * 0.05, y + aEnd * 0.9, aDrop.y);
        vA = 0.35 + 0.65 * aEnd;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uAlpha;
      uniform vec3 uColor;
      varying float vA;
      void main() {
        gl_FragColor = vec4(uColor, uAlpha * vA * 0.55);
      }
    `,
  });
  {
    const drop = new Float32Array(RAIN * 2 * 4);
    const end = new Float32Array(RAIN * 2);
    const pos = new Float32Array(RAIN * 2 * 3);
    for (let i = 0; i < RAIN; i++) {
      const x = (rnd() - 0.5) * 110;
      const z = (rnd() - 0.5) * 100;
      const ph = rnd();
      const sp = 26 + rnd() * 10;
      drop.set([x, z, ph, sp, x, z, ph, sp], i * 8);
      end.set([0, 1], i * 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aDrop', new THREE.BufferAttribute(drop, 4));
    geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    const lines = new THREE.LineSegments(geo, rainMat);
    lines.frustumCulled = false;
    lines.userData.noPick = true;
    lines.renderOrder = 7;
    root.add(lines);
  }

  // ------------------------------------------------------------ update
  const tint = new THREE.Color();
  function update(dt, t, env) {
    for (const mat of waterMaterials) mat.uniforms.uTime.value = t;

    mistClock += dt;
    while (mistClock > 0.07) {
      mistClock -= 0.07;
      pools.soft.spawn({
        x: fall.x + (rnd() - 0.5) * 2.4, y: fall.yTop - fall.length * (0.62 + rnd() * 0.3), z: fall.z + (rnd() - 0.2) * 1.6,
        vx: (rnd() - 0.5) * 0.8, vy: 0.3 + rnd() * 0.5, vz: 0.2 + rnd() * 0.8,
        life: 2.4, size: 0.5, endSize: 2.2, color: mistColor, fadeIn: 0.3, drag: 0.4,
      });
    }
    // One puff every 0.42 s, shared out round the chimneys in turn: each chimney puffs about every two seconds.
    smokeClock += dt;
    if (smokeClock > 0.42 && chimneys.length) {
      smokeClock = 0;
      const chimney = chimneys[smokeNext++ % chimneys.length];
      pools.soft.spawn({
        x: chimney.x, y: chimney.y + 0.2, z: chimney.z,
        vx: 0.25 + env.wind * 0.6 + (rnd() - 0.5) * 0.2, vy: 1.05, vz: (rnd() - 0.5) * 0.25,
        life: 5.2, size: 0.3, endSize: 1.2, color: smokeColor, spin: 0.4, drag: 0.12, fadeIn: 0.25,
      });
    }
    petalClock += dt;
    if (petalClock > 0.3 && blossoms.length) {
      petalClock = 0;
      const b = blossoms[Math.floor(rnd() * blossoms.length)];
      const a = rnd() * 6.28;
      const r = rnd() * 2.6;
      pools.solid.spawn({
        x: b.x + Math.cos(a) * r, y: b.y - 0.5 + rnd() * 1.5, z: b.z + Math.sin(a) * r,
        vx: 0.35 + env.wind * 0.8, vy: -0.55, vz: (rnd() - 0.5) * 0.5,
        life: 7, size: 0.1, endSize: 0.08, color: petalColors[Math.floor(rnd() * 3)], spin: 2.2, gravity: 0.05, drag: 0.3,
      });
    }
    tint.copy(env.hemiSky).lerp(env.sun, 0.5).multiplyScalar(0.55 + 0.45 * (1 - env.night));
    pools.soft.tint.copy(tint);
    pools.solid.tint.copy(tint);

    const lamp = smoothstep(0.1, 0.7, env.night) + clamp(env.lamps * 0.25, 0, 0.3);
    for (const g of glows) g.mat.opacity = clamp(lamp, 0, 1) * (0.5 + 0.08 * Math.sin(t * 5.3 + g.seed) + 0.05 * Math.sin(t * 11.7 + g.seed * 3.1));
    fireflies.uniforms.uTime.value = t;
    fireflies.uniforms.uAlpha.value = smoothstep(0.45, 0.95, env.night) * (1 - env.rain);
    motes.uniforms.uTime.value = t;
    motes.uniforms.uAlpha.value = (1 - smoothstep(0.2, 0.6, env.night)) * 0.5 * (1 - env.rain);

    rainMat.uniforms.uTime.value = t;
    rainMat.uniforms.uAlpha.value = env.rain;
  }

  return {
    root,
    update,
    addFall,
    fallPoint: new THREE.Vector3(fall.x, -8, fall.z),
    startle() {},
    counts: { glows: glows.length, fireflies: 60, rain: RAIN, chimneys: chimneys.length },
  };
}
