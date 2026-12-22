// Ported as written from the founder-approved look sample (look-samples commit 8a8aeba, blocky/islands/archive/archiveLife.js). Changes: D0, D24. To re-sync: copy the file again and re-apply the named changes.
// D24: `still()` (the host's reduced-motion setting, read each frame) stops all of it: the ink and its mist, the leaves, the pages, the ravens, the
// motes and the lamps' shimmer stand where they are (the motion clock `mt` stops). `life.swirl(on)` draws the loose pages in to the lantern room
// (the win's Great Filing) and `life.flare(k)` lifts every lantern glow at once (the win's flare); neither is in the look sample.
// Everything on Archive Tower that moves by itself and is neither a person nor a part (island 05): the inkfall off the south-east rim
// and its mist, the ink basin's bubbles, the lantern and window glows (one instanced draw), falling ginkgo leaves, loose pages that
// spiral up the tower, nine ravens circling the spire, dust or page motes and rain. Modelled on harbor/harborLife.js (untouched).
// Everything here is in metres; the plan's block positions are multiplied by 0.5.
//
//   life.addGlow({ parent, at, size, color, power })   a lantern glow sprite; life.setGlowPower(handle, k)
//   life.fallPoint   Vector3 at the base of the inkfall      life.update(dt, t, env)      life.counts

import * as THREE from 'three';
import { GeoBuilder } from '../../voxels.mjs';
import { mulberry32, clamp, lerp, smoothstep } from '../../shared/util.mjs';
import { srgb } from '../../shared/fx.mjs';

const BLOCK = 0.5;
const MAX_GLOWS = 120;
const AMBER = 0xffb04e;
const TEAL = 0x7fe3c8;

export function createArchiveLife({ scene, materials, island, pools, option, seed = 6161, still = () => false }) {
  const rnd = mulberry32(seed);
  const m = (p) => new THREE.Vector3(p[0] * BLOCK, p[1] * BLOCK, p[2] * BLOCK);
  const root = new THREE.Group();
  root.name = 'life';
  scene.add(root);
  const B = option === 'B';

  // ------------------------------------------------------------ the ink: the shared water material is the ink everywhere here
  const ink = B
    ? { deep: 0xb07c24, shallow: 0xe0b44a, foam: 0xfff0b8 }
    : { deep: 0x2b3a6b, shallow: 0x5a74b8, foam: 0xc9d6f5 };
  const setInk = (mat) => {
    mat.uniforms.uDeep.value.setHex(ink.deep);
    mat.uniforms.uShallow.value.setHex(ink.shallow);
    mat.uniforms.uFoam.value.setHex(ink.foam);
  };
  setInk(materials.water);

  const inkMaterials = [materials.water];
  function addFall(x0, x1, z0, z1, yTop, length, parent = root, yWorld = 0) {
    const mat = materials.water.clone();
    mat.uniforms.uFadeY.value.set(yWorld + yTop - length, yWorld + yTop - length * 0.55);
    setInk(mat);
    inkMaterials.push(mat);
    const b = new GeoBuilder();
    b.box(x0, yTop - length, z0, x1, yTop, z1, 'water', { skip: '+y-y' });
    const mesh = new THREE.Mesh(b.build(), mat);
    mesh.renderOrder = 3;
    mesh.userData.noPick = true;
    parent.add(mesh);
    return mesh;
  }
  const f = island.fallBox; // axis 'z': 3 blocks wide in x, half a block deep in z
  const fall = { x: ((f.x0 + f.x1) / 2) * BLOCK, z: ((f.z0 + f.z1) / 2) * BLOCK, length: 26, yTop: -0.15 };
  addFall(f.x0 * BLOCK, f.x1 * BLOCK, f.z0 * BLOCK, f.z1 * BLOCK, fall.yTop, fall.length);
  let mistClock = 0;
  const mistColor = srgb(B ? 0xfff0c8 : 0xc9d6f5);

  // ------------------------------------------------------------ lantern glows: one instanced billboard mesh, one draw call
  const glowList = [];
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
  function addGlow({ parent = null, at, size = 2.4, color = AMBER, power = 1 }) {
    const i = glowList.length;
    if (i >= MAX_GLOWS) return null;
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
  for (const p of island.kit.glows) addGlow({ at: m(p), size: 2.2 });
  for (const p of island.kit.tealGlows || []) addGlow({ at: m(p), size: 2.4, color: TEAL });
  for (const p of island.hanging) addGlow({ at: m(p), size: 2.8, color: 0xffc860 });
  const staticGlows = glowList.length;

  // ------------------------------------------------------------ falling gold ginkgo leaves
  const leafColors = [srgb(0xe6b93c, 1.1), srgb(0xf2d060, 1.2), srgb(0xd4a52e, 1.0)];
  const gingko = island.crowns.filter((c) => c.kind === 'ginkgo');
  let leafClock = 0;

  // ------------------------------------------------------------ loose pages spiralling up the tower, one lap per 14 s
  const towerAt = island.kit.anchors.tower ? m(island.kit.anchors.tower) : new THREE.Vector3(0, 0, -12);
  const PAGES = 12;
  const pageMat = new THREE.MeshLambertMaterial({ color: 0xf2e6c4, emissive: 0x2a2418 });
  const pages = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), pageMat, PAGES);
  pages.frustumCulled = false;
  pages.userData.noPick = true;
  root.add(pages);
  const pageDummy = new THREE.Object3D();

  // ------------------------------------------------------------ nine ravens circling the spire (body + two flapping wings each)
  const RAVENS = 9;
  const ravenMat = new THREE.MeshLambertMaterial({ color: 0x2a2421 });
  const bodyGeo = new THREE.BoxGeometry(0.22, 0.18, 0.5);
  const wingGeo = new THREE.BoxGeometry(0.55, 0.05, 0.28);
  wingGeo.translate(0.28, 0, 0);
  const ravenBody = new THREE.InstancedMesh(bodyGeo, ravenMat, RAVENS);
  const ravenWingL = new THREE.InstancedMesh(wingGeo, ravenMat, RAVENS);
  const ravenWingR = new THREE.InstancedMesh(wingGeo, ravenMat, RAVENS);
  for (const r of [ravenBody, ravenWingL, ravenWingR]) { r.frustumCulled = false; r.userData.noPick = true; root.add(r); }
  const ravens = Array.from({ length: RAVENS }, (_, i) => ({
    r: 7 + rnd() * 5.5, h: 17 + rnd() * 7, w: (0.35 + rnd() * 0.25) * (i % 2 ? 1 : -1), ph: rnd() * 6.28, flap: 6 + rnd() * 3, bob: 0.4 + rnd() * 0.8,
  }));
  const rv = new THREE.Object3D();

  // ------------------------------------------------------------ motes (page motes at night, dust by day)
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
        void main() { gl_FragColor = vec4(uColor, uAlpha * vPulse); }
      `,
    });
    const points = new THREE.Points(g, mat);
    points.frustumCulled = false;
    points.userData.noPick = true;
    points.renderOrder = 5;
    root.add(points);
    return mat;
  }
  const nightMotes = wanderers(56, [-16, 0.6, -14, 16, 14, 14], 2.2, srgb(0xffe2a0, 2.4));
  const dayMotes = wanderers(64, [-16, 0.4, -10, 16, 10, 16], 1.6, srgb(0xfff2c8, 1.4));

  // ------------------------------------------------------------ rain
  const RAIN = 3200;
  const rainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uColor: { value: new THREE.Color(0xc8d0f0) } },
    vertexShader: /* glsl */ `
      attribute vec4 aDrop;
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
      void main() { gl_FragColor = vec4(uColor, uAlpha * vA * 0.55); }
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
  const inkLight = new THREE.Color();
  let mt = 0;
  let swirlOn = false;
  let swirlK = 0;
  let flareK = 0;
  function update(dt, t0, env) {
    void t0;
    const stopped = still();
    if (!stopped) mt += dt;
    const t = mt;
    swirlK += ((swirlOn ? 1 : 0) - swirlK) * Math.min(1, dt * (swirlOn ? 1.6 : 2.5));
    flareK = Math.max(0, flareK - dt * 0.8);
    for (const mat of inkMaterials) mat.uniforms.uTime.value = t;
    // the ink keeps its own colour: only a light tint from the sky, not the blue-water tint of the other islands
    inkLight.copy(env.water).lerp(new THREE.Color(1, 1, 1), 0.6).multiplyScalar(0.62 + 0.38 * (1 - env.night));
    for (const mat of inkMaterials) mat.uniforms.uLight.value.copy(inkLight);
    for (const mat of inkMaterials) mat.uniforms.uGlow.value = 0;

    mistClock += stopped ? 0 : dt;
    while (mistClock > 0.07) {
      mistClock -= 0.07;
      pools.soft.spawn({
        x: fall.x + (rnd() - 0.5) * 2.4, y: fall.yTop - fall.length * (0.62 + rnd() * 0.3), z: fall.z + (rnd() - 0.2) * 1.6,
        vx: (rnd() - 0.5) * 0.8, vy: 0.3 + rnd() * 0.5, vz: 0.2 + rnd() * 0.8,
        life: 2.4, size: 0.5, endSize: 2.2, color: mistColor, fadeIn: 0.3, drag: 0.4,
      });
    }
    tint.copy(env.hemiSky).lerp(env.sun, 0.5).multiplyScalar(0.55 + 0.45 * (1 - env.night));
    pools.soft.tint.copy(tint);
    pools.solid.tint.copy(tint);
    // gold leaves let go of the ginkgos
    leafClock += stopped ? 0 : dt;
    while (gingko.length && leafClock > 0.18) {
      leafClock -= 0.18;
      const c = gingko[Math.floor(rnd() * gingko.length)];
      const a = rnd() * 6.283;
      const d = Math.sqrt(rnd()) * c.r * 0.5 * BLOCK * 2;
      pools.solid.spawn({
        x: (c.x + Math.cos(a) * d) * BLOCK, y: c.y * BLOCK + 1 + rnd() * 2, z: (c.z + Math.sin(a) * d) * BLOCK,
        vx: 0.35 + env.wind * 0.5 + rnd() * 0.3, vy: -0.2, vz: (rnd() - 0.5) * 0.5,
        life: 6 + rnd() * 3, size: 0.2, endSize: 0.16, color: leafColors[Math.floor(rnd() * 3)], gravity: 0.25, drag: 1.4, spin: 2.4,
      });
    }
    // pages
    for (let i = 0; i < PAGES; i++) {
      const u = ((t / 14 + i / PAGES) % 1 + 1) % 1;
      const a = u * Math.PI * 2 * 1.4 + i * 0.9 + swirlK * t * 1.6;
      const rad = (4.4 + Math.sin(u * 9 + i) * 0.5) * (1 - 0.7 * swirlK);
      const h = (1.2 + u * 12.8) * (1 - swirlK) + (12.6 + Math.sin(i) * 0.4) * swirlK;
      pageDummy.position.set(towerAt.x + Math.cos(a) * rad, h, towerAt.z + Math.sin(a) * rad);
      pageDummy.rotation.set(Math.sin(t * 1.3 + i) * 0.5, a + t * 0.4, Math.cos(t * 1.1 + i * 2) * 0.5);
      const s = Math.min(1, u * 8, (1 - u) * 6) * (1 - 0.85 * swirlK * swirlK);
      pageDummy.scale.setScalar(Math.max(0.01, s));
      pageDummy.updateMatrix();
      pages.setMatrixAt(i, pageDummy.matrix);
    }
    pages.instanceMatrix.needsUpdate = true;
    // ravens
    for (let i = 0; i < RAVENS; i++) {
      const r = ravens[i];
      const a = t * r.w + r.ph;
      const x = towerAt.x + Math.cos(a) * r.r;
      const z = towerAt.z + Math.sin(a) * r.r * 0.8;
      const y = r.h + Math.sin(t * 0.7 + r.ph) * r.bob;
      const yaw = -a + (r.w > 0 ? -Math.PI / 2 : Math.PI / 2) + Math.PI;
      rv.position.set(x, y, z);
      rv.rotation.set(0, yaw, Math.sin(t * 0.8 + r.ph) * 0.12);
      rv.scale.setScalar(1);
      rv.updateMatrix();
      ravenBody.setMatrixAt(i, rv.matrix);
      const flap = Math.sin(t * r.flap + r.ph) * 0.55;
      for (const [mesh, side] of [[ravenWingL, 1], [ravenWingR, -1]]) {
        rv.rotation.set(0, yaw, Math.sin(t * 0.8 + r.ph) * 0.12);
        rv.updateMatrix();
        const base = rv.matrix.clone();
        const wing = new THREE.Matrix4().makeRotationZ(side * flap).setPosition(side * 0.1, 0.05, 0);
        if (side < 0) wing.multiply(new THREE.Matrix4().makeScale(-1, 1, 1));
        mesh.setMatrixAt(i, base.multiply(wing));
      }
    }
    ravenBody.instanceMatrix.needsUpdate = true;
    ravenWingL.instanceMatrix.needsUpdate = true;
    ravenWingR.instanceMatrix.needsUpdate = true;

    // lamps: full at dusk and night, off by day
    const lamp = smoothstep(0.1, 0.7, env.night) + clamp(env.lamps * 0.25, 0, 0.3);
    glowMat.uniforms.uLamp.value = clamp(lamp + flareK * 0.9, 0, 1.6);
    glowMat.uniforms.uTime.value = t;
    let moved = false;
    for (let i = staticGlows; i < glowList.length; i++) {
      const g = glowList[i];
      if (!g.parent) continue;
      g.parent.updateWorldMatrix(true, false);
      tmp.copy(g.local).applyMatrix4(g.parent.matrixWorld);
      aPos[i * 3] = tmp.x; aPos[i * 3 + 1] = tmp.y; aPos[i * 3 + 2] = tmp.z;
      moved = true;
    }
    if (moved) attrs.aPos.needsUpdate = true;
    nightMotes.uniforms.uTime.value = t;
    nightMotes.uniforms.uAlpha.value = smoothstep(0.45, 0.95, env.night) * (1 - env.rain) * 0.8;
    dayMotes.uniforms.uTime.value = t;
    dayMotes.uniforms.uAlpha.value = (1 - smoothstep(0.2, 0.6, env.night)) * (B ? 0.55 : 0.2) * (1 - env.rain);
    rainMat.uniforms.uTime.value = t;
    rainMat.uniforms.uAlpha.value = env.rain;
  }

  return {
    root,
    update,
    addFall,
    addGlow,
    setGlowPower,
    swirl(on) {
      swirlOn = !!on;
    },
    flare(k = 1) {
      flareK = k;
    },
    fallPoint: new THREE.Vector3(fall.x, -8, fall.z),
    counts: { glows: () => glowList.length, pages: PAGES, ravens: RAVENS, rain: RAIN },
  };
}
