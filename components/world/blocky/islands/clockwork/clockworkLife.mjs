// Ported as written from the founder-approved look sample (look-samples commit b452884, blocky/islands/clockwork/clockworkLife.js, option B only). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Everything on Clockwork Workshop that moves by itself and is not a person, an animal or a part: the outfall water (option A) or the
// dripping slag (option B), steam and smoke, forge sparks, drifting embers, the lantern and forge glows, day motes and rain.
// Modelled on ../harbor/harborLife.js (same instanced glow billboards, one draw call). Everything here is in metres.
//
//   life.addGlow({ parent, at, size, color, power })  life.setGlowPower(entry, k)   life.fallPoint   life.addFall(...)
//   life.steam(at, n)  one puff of steam;  life.sparks(at, n)  a burst of forge sparks;  life.embers  the drifting glow points

import * as THREE from 'three';
import { GeoBuilder } from '../../voxels.mjs';
import { mulberry32, clamp, lerp, smoothstep } from '../../shared/util.mjs';
import { srgb } from '../../shared/fx.mjs';

const BLOCK = 0.5;
const MAX_GLOWS = 96;
const WARM = 0xffb04e;

export function createClockworkLife({ scene, materials, island, pools, seed = 5151, option = 'A' }) {
  const rnd = mulberry32(seed);
  const m = (p) => new THREE.Vector3(p[0] * BLOCK, p[1] * BLOCK, p[2] * BLOCK);
  const root = new THREE.Group();
  root.name = 'life';
  scene.add(root);

  // ------------------------------------------------------------ waterfall (metres)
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
  // Option A: the copper flume spills hot water over the east rim (the plan's fall box is 3 blocks wide, axis 'x'). Option B has no
  // water: the slag trough drips (see update).
  const f = island.fallBox;
  const slagLip = island.slag ? m([island.slag.x, 0.6, island.slag.z]) : null;
  const sb = island.slagBox;
  const fall = f
    ? { x: ((f.x0 + f.x1) / 2) * BLOCK, z: ((f.z0 + f.z1) / 2) * BLOCK, length: 26, yTop: -0.15 }
    : { x: slagLip.x, z: slagLip.z, length: 20, yTop: -0.15 };
  const fallMesh = null;
  const fallTint = new THREE.Color(0xffb070);
  // The outfall is drawn as 0.5 m strips of lit colour (hot copper water in A, slag in B), not the sea's water shader: the strips keep their
  // colour at any hour. A: 5 touching strips, uneven lengths. B: three separate slag strands.
  {
    const fb = f || sb;
    const b = new GeoBuilder();
    const strips = f ? [[0, 24], [0.2, 21], [0.4, 25], [0.6, 20], [0.8, 23]] : [[0.1, 11], [0.45, 7], [0.8, 13]];
    for (const [u, len] of strips) {
      const x0 = (fb.x0 + (fb.x1 - fb.x0) * u) * BLOCK;
      const z0 = fb.z0 * BLOCK;
      b.box(x0, fall.yTop - len, z0, x0 + 0.5, fall.yTop, z0 + 0.5, f ? 'hot_water' : 'forge', { emissive: f ? 0.55 : 1, warm: 1, cool: 0 });
    }
    const mesh = new THREE.Mesh(b.build(), materials.block);
    mesh.userData.noPick = true;
    root.add(mesh);
  }
  let mistClock = 0;
  let dripClock = 0;
  let sparkClock = 0;
  let sparkArch = 0;
  let steamClock = 0;

  // ------------------------------------------------------------ smoke and steam sources (anchors from the plan and the buildings)
  const A = island.kit.anchors;
  const at = (name) => (A[name] ? m(A[name]) : null);
  const smokers = [
    { p: at('stackA'), every: 1.1, size: 0.7, end: 2.8, life: 6.5, vy: 1.5, color: srgb(0x4b4650), clock: 0 },
    { p: at('stackB'), every: 1.4, size: 0.7, end: 2.6, life: 6.5, vy: 1.4, color: srgb(0x4b4650), clock: 0.6 },
    { p: at('lodgeChimney'), every: 2.2, size: 0.3, end: 1.2, life: 5.2, vy: 1.0, color: srgb(0xbfb3b0), clock: 1.1 },
    { p: at('chimneyTop'), every: 0.8, size: 0.6, end: 2.4, life: 6.0, vy: 1.6, color: srgb(0x6a7384), clock: 0.2 },
    { p: at('flue'), every: 1.6, size: 0.25, end: 1.0, life: 4.0, vy: 1.3, color: srgb(0xcfc6c8), clock: 0.3 },
  ].filter((e) => e.p);
  const steamers = [
    { p: at('steam'), every: 4, size: 0.5, end: 2.6, life: 3.4, vy: 1.6, clock: 2.5 },
    { p: at('steamVent'), every: 3, size: 0.3, end: 1.3, life: 2.6, vy: 1.3, clock: 1 },
  ].filter((e) => e.p);
  const arches = [0, 1, 2, 3].map((i) => at(`arch${i}`)).filter(Boolean);
  const steamColor = srgb(0xf4f0ec);
  const smokeColor = srgb(0xcfd6e4);
  const mistColor = srgb(0xf0ece6);
  const sparkColor = srgb(0xffa24a, 3.4);
  const slagColor = srgb(0xff8a30, 3.2);
  const pipeEnd = island.pipeEnd ? m(island.pipeEnd) : null;

  // ------------------------------------------------------------ lantern glows: one instanced billboard mesh, one draw call
  const glowList = []; // { index, parent, local, base, power }
  const aPos = new Float32Array(MAX_GLOWS * 3);
  const aSize = new Float32Array(MAX_GLOWS);
  const aSeed = new Float32Array(MAX_GLOWS);
  const aColor = new Float32Array(MAX_GLOWS * 3);
  const aPower = new Float32Array(MAX_GLOWS).fill(1);
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index;
  geo.setAttribute('position', quad.getAttribute('position'));
  geo.setAttribute('uv', quad.getAttribute('uv'));
  const attrs = {
    aPos: new THREE.InstancedBufferAttribute(aPos, 3),
    aSize: new THREE.InstancedBufferAttribute(aSize, 1),
    aSeed: new THREE.InstancedBufferAttribute(aSeed, 1),
    aColor: new THREE.InstancedBufferAttribute(aColor, 3),
    aPower: new THREE.InstancedBufferAttribute(aPower, 1),
  };
  for (const [k, a] of Object.entries(attrs)) {
    a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(k, a);
  }
  geo.instanceCount = 0;
  const glowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uLamp: { value: 0 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 aPos;
      attribute float aSize;
      attribute float aSeed;
      attribute vec3 aColor;
      attribute float aPower;
      uniform float uLamp;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vCol;
      varying float vA;
      void main() {
        vec4 mv = viewMatrix * vec4(aPos, 1.0);
        mv.xy += position.xy * aSize;
        gl_Position = projectionMatrix * mv;
        vUv = uv;
        vCol = aColor;
        vA = uLamp * aPower * (0.5 + 0.08 * sin(uTime * 5.3 + aSeed) + 0.05 * sin(uTime * 11.7 + aSeed * 3.1));
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vCol;
      varying float vA;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        float a = pow(max(0.0, 1.0 - r), 2.4);
        gl_FragColor = vec4(vCol, a * vA);
      }
    `,
  });
  const glowMesh = new THREE.Mesh(geo, glowMat);
  glowMesh.frustumCulled = false;
  glowMesh.renderOrder = 5;
  glowMesh.userData.noPick = true;
  glowMesh.name = 'lantern-glows';
  root.add(glowMesh);

  const tmp = new THREE.Vector3();
  function addGlow({ parent = null, at, size = 2.4, color = WARM, power = 1 }) {
    const i = glowList.length;
    if (i >= MAX_GLOWS) throw new Error('clockworkLife: too many glows');
    const entry = { index: i, parent, local: at.clone(), size, power };
    glowList.push(entry);
    const c = new THREE.Color(color);
    aColor.set([c.r, c.g, c.b], i * 3);
    aSize[i] = size;
    aSeed[i] = i * 1.7;
    aPower[i] = power;
    if (parent) {
      parent.updateWorldMatrix(true, false);
      tmp.copy(at).applyMatrix4(parent.matrixWorld);
    } else tmp.copy(at);
    aPos.set([tmp.x, tmp.y, tmp.z], i * 3);
    geo.instanceCount = glowList.length;
    for (const a of Object.values(attrs)) a.needsUpdate = true;
    return entry;
  }
  function setGlowPower(entry, k) {
    entry.power = k;
    aPower[entry.index] = k;
    attrs.aPower.needsUpdate = true;
  }
  // the plan's own lanterns and the eight hanging buoy lamps
  for (const p of island.kit.glows) addGlow({ at: m(p), size: 2.4 });
  for (const p of island.buoyLamps) addGlow({ at: m(p), size: 3.0, color: 0xffc860 });
  const staticGlows = glowList.length;

  // ------------------------------------------------------------ fireflies and day motes
  function wanderers(count, box, sizePx, color) {
    const pos = new Float32Array(count * 3);
    const seedAttr = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos.set([lerp(box[0], box[3], rnd()), lerp(box[1], box[4], rnd()), lerp(box[2], box[5], rnd())], i * 3);
      seedAttr[i] = rnd();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seedAttr, 1));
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
    const points = new THREE.Points(g, mat);
    points.frustumCulled = false;
    points.userData.noPick = true;
    points.renderOrder = 5;
    root.add(points);
    return mat;
  }
  // over the meadows behind the warehouse and the clover border, kept off the basin and the open sea
  const fireflies = wanderers(46, [-6, 1.0, -12, 22, 9.5, 6], 3.6, srgb(0xff9a4a, 3.0)); // embers over the foundry yard
  const motes = wanderers(60, [-14, 0.3, -6, 14, 6, 17], 1.6, srgb(0xffd2a0, 1.2));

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
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aDrop', new THREE.BufferAttribute(drop, 4));
    g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    const lines = new THREE.LineSegments(g, rainMat);
    lines.frustumCulled = false;
    lines.userData.noPick = true;
    lines.renderOrder = 7;
    root.add(lines);
  }

  // ------------------------------------------------------------ update
  const tint = new THREE.Color();
  function update(dt, t, env) {
    for (const mat of waterMaterials) mat.uniforms.uTime.value = t;
    if (fallMesh && env) { // the hot water is copper-coloured, not the sea's blue
      const u = fallMesh.material.uniforms;
      u.uLight.value.copy(env.water).lerp(fallTint, 0.65);
      u.uGlow.value = 0.35;
    }

    if (f) {
      mistClock += dt;
      while (mistClock > 0.07) {
        mistClock -= 0.07;
        pools.soft.spawn({
          x: fall.x + (rnd() - 0.5) * 1.6, y: fall.yTop - fall.length * (0.62 + rnd() * 0.3), z: fall.z + (rnd() - 0.5) * 1.6,
          vx: 0.3 + rnd() * 0.5, vy: 0.3 + rnd() * 0.5, vz: (rnd() - 0.5) * 0.6,
          life: 2.4, size: 0.5, endSize: 2.2, color: mistColor, fadeIn: 0.3, drag: 0.4,
        });
      }
      if (pipeEnd) { // hot water: steam rises off the flume
        steamClock += dt;
        if (steamClock > 0.45) {
          steamClock = 0;
          pools.soft.spawn({ x: fall.x - 1 + rnd() * 1.4, y: 0.6, z: fall.z + (rnd() - 0.5) * 1.2, vx: 0.3, vy: 0.8, vz: 0, life: 2.6, size: 0.3, endSize: 1.3, color: steamColor, fadeIn: 0.2, drag: 0.3 });
        }
      }
    }
    if (slagLip) { // option B: glowing slag drips off the edge in a falling beads and a few sparks
      dripClock += dt;
      while (dripClock > 0.16) {
        dripClock -= 0.16;
        const stream = rnd() < 0.5;
        pools.glow.spawn({ x: slagLip.x + (rnd() - 0.5) * 2.4, y: slagLip.y - 0.1, z: slagLip.z + 0.3 + rnd() * 0.3, vx: 0, vy: stream ? -1 : 0.4, vz: 0.15 + rnd() * 0.3, gravity: 9, life: 2.4, size: stream ? 0.22 : 0.14, endSize: 0.06, color: slagColor });
      }
    }
    for (const e of smokers) {
      e.clock += dt;
      if (e.clock > e.every) {
        e.clock = 0;
        pools.soft.spawn({ x: e.p.x, y: e.p.y + 0.2, z: e.p.z, vx: 0.35 + env.wind * 0.9 + (rnd() - 0.5) * 0.25, vy: e.vy, vz: (rnd() - 0.5) * 0.3, life: e.life, size: e.size, endSize: e.end, color: e.color, spin: 0.4, drag: 0.12, fadeIn: 0.25 });
      }
    }
    for (const e of steamers) {
      e.clock += dt;
      if (e.clock > e.every) {
        e.clock = 0;
        for (let k = 0; k < 3; k++) pools.soft.spawn({ x: e.p.x + (rnd() - 0.5) * 0.3, y: e.p.y + 0.1 + k * 0.2, z: e.p.z + (rnd() - 0.5) * 0.3, vx: 0.2 + env.wind * 0.5, vy: e.vy, vz: (rnd() - 0.5) * 0.2, life: e.life, size: e.size, endSize: e.end, color: steamColor, fadeIn: 0.15, drag: 0.2, delay: k * 0.1 });
      }
    }
    sparkClock += dt;
    if (arches.length && sparkClock > 3 / arches.length) { // a burst of forge sparks every 3 s, arch by arch
      sparkClock = 0;
      const a = arches[sparkArch++ % arches.length];
      for (let k = 0; k < 9; k++) pools.glow.spawn({ x: a.x + (rnd() - 0.5) * 0.8, y: a.y - 0.2, z: a.z + 0.3, vx: (rnd() - 0.5) * 2.2, vy: 1.6 + rnd() * 2.2, vz: 0.8 + rnd() * 2.4, gravity: 7, life: 1.3 + rnd() * 0.8, size: 0.09, endSize: 0.02, color: sparkColor });
    }
    tint.copy(env.hemiSky).lerp(env.sun, 0.5).multiplyScalar(0.55 + 0.45 * (1 - env.night));
    pools.soft.tint.copy(tint);
    pools.solid.tint.copy(tint);

    // lanterns: full at blue hour and night (night 0.75 and above), half lit at dusk, off by day
    const lamp = smoothstep(0.1, 0.7, env.night) + clamp(env.lamps * 0.25, 0, 0.3);
    glowMat.uniforms.uLamp.value = clamp(lamp, 0, 1);
    glowMat.uniforms.uTime.value = t;
    let moved = false;
    for (let i = staticGlows; i < glowList.length; i++) {
      const g = glowList[i];
      if (!g.parent) continue;
      g.parent.updateWorldMatrix(true, false);
      tmp.copy(g.local).applyMatrix4(g.parent.matrixWorld);
      aPos[i * 3] = tmp.x;
      aPos[i * 3 + 1] = tmp.y;
      aPos[i * 3 + 2] = tmp.z;
      moved = true;
    }
    if (moved) attrs.aPos.needsUpdate = true;
    fireflies.uniforms.uTime.value = t;
    fireflies.uniforms.uAlpha.value = (0.25 + 0.75 * smoothstep(0.3, 0.95, env.night)) * (1 - env.rain);
    motes.uniforms.uTime.value = t;
    motes.uniforms.uAlpha.value = (1 - smoothstep(0.2, 0.6, env.night)) * 0.5 * (1 - env.rain);

    rainMat.uniforms.uTime.value = t;
    rainMat.uniforms.uAlpha.value = env.rain;
  }

  return {
    root,
    update,
    addFall,
    addGlow,
    setGlowPower,
    fallPoint: new THREE.Vector3(fall.x, -8, fall.z),
    steamAt(p, n = 3) { for (let k = 0; k < n; k++) pools.soft.spawn({ x: p.x, y: p.y + k * 0.2, z: p.z, vx: 0.2, vy: 1.5, vz: 0, life: 3, size: 0.4, endSize: 2, color: steamColor, fadeIn: 0.15, drag: 0.2 }); },
    startle() {},
    counts: { glows: () => glowList.length, fireflies: 46, rain: RAIN, chimneys: smokers.length },
  };
}
