// Adapted from the founder-approved look sample (look-samples commit 9f34654, blocky/islands/windmill/windmillLife.js). Changes: D0, D20 (the glow limit is 160; `fx.roar` lifts the forge's sparks and stack smoke for the win). To re-sync: copy the file again and re-apply the named changes.
// Everything on Windmill Works that moves by itself and is not a person, an animal or a part: the race's spill off the east rim and its mist,
// chimney and forge smoke, forge sparks, the flour puff from the tower door, flour dust over the yard, the lantern glows, rain.
// Modelled on harbor/harborLife.js (which stays as it is). `island` is the plan's result; everything here is in metres (blocks x 0.5).
//
//   life.addGlow({ parent, at, size, color, power })   an instanced billboard glow; at = local position (THREE.Vector3, metres) in `parent`
//   life.setGlowPower(entry, k)
//   life.addFall(x0, x1, z0, z1, yTop, length, parent, yWorld)   one more falling-water sheet
//   life.fallPoint   Vector3 at the base of the race's spill (audio, camera)
//   life.flourPuff()  one puff from the tower door now (the demo can call it)

import * as THREE from 'three';
import { GeoBuilder } from '../../voxels.mjs';
import { mulberry32, clamp, lerp, smoothstep } from '../../shared/util.mjs';
import { srgb } from '../../shared/fx.mjs';

const BLOCK = 0.5;
const MAX_GLOWS = 160; // D20: 24 more for the win's Sail Lights
const WARM = 0xffb04e;

export function createWindmillLife({ scene, materials, island, pools, seed = 7171 }) {
  const rnd = mulberry32(seed);
  const fx = { roar: 0 }; // D20: the win's forge roar, 0..1: more sparks and thicker stack smoke
  const m = (p) => new THREE.Vector3(p[0] * BLOCK, p[1] * BLOCK, p[2] * BLOCK);
  const root = new THREE.Group();
  root.name = 'life';
  scene.add(root);

  // ------------------------------------------------------------ the race's spill (metres)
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
  const f = island.fallBox;
  const fall = { x: ((f.x0 + f.x1) / 2) * BLOCK, z: ((f.z0 + f.z1) / 2) * BLOCK, length: 26, yTop: -0.15 };
  addFall(f.x0 * BLOCK, f.x1 * BLOCK, f.z0 * BLOCK, f.z1 * BLOCK, fall.yTop, fall.length);
  let mistClock = 0;

  // ------------------------------------------------------------ smoke, sparks, flour puff
  const chimneys = island.chimneys.map((c, i) => ({ at: m(c), clock: i * 0.7, big: i === 1 }));
  const sparkAt = island.sparks.map(m);
  const door = island.kit.anchors.door ? m(island.kit.anchors.door) : null;
  let puffClock = 2.5;
  let sparkClock = 0;
  const smokeColor = srgb(0xd8cfdc);
  const forgeSmoke = srgb(0x6e6672);
  const mistColor = srgb(0xe6eef7);
  const flourColor = srgb(0xfff4e4);
  const emberColor = srgb(0xff9a3c, 3.6);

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
    if (i >= MAX_GLOWS) throw new Error('windmillLife: too many glows');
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
  // the plan's own lanterns and the forge's coals
  for (const p of island.kit.glows) addGlow({ at: m(p), size: 2.4 });
  for (const p of island.sparks) addGlow({ at: m([p[0], p[1] - 0.4, p[2]]), size: 3.4, color: 0xff7a2a, power: 1.1 });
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
  // flour dust: a faint haze low over the mill yard (brief: 1 m of dust at z -6 to 0 m) and a few motes higher up in the wind
  const dust = wanderers(90, [-12, 0.2, -6, 12, 1.0, 0], 1.7, srgb(0xfff2dc, 1.3));
  const motes = wanderers(50, [-14, 1.5, -2, 14, 7, 18], 1.4, srgb(0xffe8b8, 1.1));
  const fireflies = wanderers(1, [0, 0, 0, 1, 1, 1], 1, srgb(0xd8ff8a, 1));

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
  function flourPuff() {
    if (!door) return;
    for (let k = 0; k < 7; k++) {
      pools.soft.spawn({
        x: door.x + (rnd() - 0.5) * 1.2, y: door.y - 0.4 + rnd() * 0.6, z: door.z + 0.6 + rnd() * 0.6,
        vx: (rnd() - 0.5) * 0.7, vy: 0.5 + rnd() * 0.5, vz: 0.5 + rnd() * 0.9,
        life: 2.6, size: 0.35, endSize: 1.5, color: flourColor, drag: 0.5, fadeIn: 0.2,
      });
    }
  }
  function update(dt, t, env) {
    for (const mat of waterMaterials) mat.uniforms.uTime.value = t;

    mistClock += dt;
    while (mistClock > 0.07) {
      mistClock -= 0.07;
      pools.soft.spawn({
        x: fall.x + (rnd() - 0.5) * 1.6, y: fall.yTop - fall.length * (0.62 + rnd() * 0.3), z: fall.z + (rnd() - 0.5) * 1.6,
        vx: 0.2 + rnd() * 0.8, vy: 0.3 + rnd() * 0.5, vz: (rnd() - 0.5) * 0.6,
        life: 2.4, size: 0.5, endSize: 2.2, color: mistColor, fadeIn: 0.3, drag: 0.4,
      });
    }
    for (const c of chimneys) {
      c.clock += dt;
      if (c.clock > (c.big ? 1.1 : 1.9) / (1 + fx.roar * (c.big ? 3 : 0))) {
        c.clock = 0;
        pools.soft.spawn({
          x: c.at.x, y: c.at.y + 0.2, z: c.at.z,
          vx: 0.45 + env.wind * 1.1 + (rnd() - 0.5) * 0.2, vy: c.big ? 1.5 : 1.05, vz: (rnd() - 0.5) * 0.25,
          life: c.big ? 6.2 : 5.2, size: c.big ? 0.55 : 0.3, endSize: c.big ? 2.4 : 1.2, color: c.big ? forgeSmoke : smokeColor, spin: 0.4, drag: 0.12, fadeIn: 0.25,
        });
      }
    }
    sparkClock += dt;
    if (sparkAt.length && sparkClock > 0.16 / (1 + fx.roar * 5)) {
      sparkClock = 0;
      const s = sparkAt[Math.floor(rnd() * sparkAt.length)];
      pools.glow.spawn({
        x: s.x + (rnd() - 0.5) * 0.4, y: s.y, z: s.z + (rnd() - 0.5) * 0.3,
        vx: 0.6 + rnd() * 1.4 + env.wind * 0.6, vy: 0.8 + rnd() * 1.3, vz: (rnd() - 0.3) * 0.8,
        life: 1.7, size: 0.07, endSize: 0.02, color: emberColor, gravity: 3.2, fadeIn: 0.02,
      });
    }
    puffClock -= dt;
    if (puffClock < 0) {
      puffClock = 5;
      flourPuff();
    }
    tint.copy(env.hemiSky).lerp(env.sun, 0.5).multiplyScalar(0.55 + 0.45 * (1 - env.night));
    pools.soft.tint.copy(tint);
    pools.solid.tint.copy(tint);

    // lanterns: full at dusk and night, off by day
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
    dust.uniforms.uTime.value = t;
    dust.uniforms.uAlpha.value = (0.28 + 0.2 * smoothstep(0.2, 0.7, env.night)) * (1 - env.rain);
    motes.uniforms.uTime.value = t;
    motes.uniforms.uAlpha.value = (1 - smoothstep(0.2, 0.6, env.night)) * 0.45 * (1 - env.rain) + 0.12;
    fireflies.uniforms.uAlpha.value = 0;
    rainMat.uniforms.uTime.value = t;
    rainMat.uniforms.uAlpha.value = env.rain;
  }

  return {
    root,
    fx,
    update,
    addFall,
    addGlow,
    setGlowPower,
    flourPuff,
    fallPoint: new THREE.Vector3(fall.x, -8, fall.z),
    startle() {},
    counts: { glows: () => glowList.length, rain: RAIN, chimneys: chimneys.length },
  };
}
