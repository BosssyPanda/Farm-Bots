// Ported from the founder-approved look sample (look-samples commit 59f111a, blocky/islands/hedge/hedgeLife.js), option B only. Changes: D0 (imports end in .mjs, shared/ one level up), D14 (jetBoost: the win raises the fountain jet to 6 m). To re-sync: copy the file again and re-apply the named changes.
// Everything on the Hedge Maze island that moves by itself and is not an animal or a part: the pool-canal waterfall off the south-east rim
// and its mist, the cottage's chimney smoke, the fountain jet (12 drops a second), the lantern glows (one instanced billboard mesh, one
// draw call), 40 fireflies over the lawns, 20 moths round the lamps, the 0.5 m ground mist that drifts across the maze, and rain.
// Copied from blocky/islands/harbor/harborLife.js (which stays untouched) and adapted; `island` is the plan's result; everything is metres.
//
//   life.addGlow({ parent, at, size, color, power })  at = local position (THREE.Vector3, metres) in `parent`'s space; parent null = the scene
//   life.setGlowPower(handle, k)                     0..1
//   life.fallPoint   Vector3 at the base of the waterfall (audio, camera)
//   life.addFall(x0, x1, z0, z1, yTop, length, parent, yWorld)   one more falling-water sheet (the islets use it)
//   life.mist        { mesh, setDrift(vx, vz) }

import * as THREE from 'three';
import { GeoBuilder } from '../../voxels.mjs';
import { mulberry32, clamp, lerp, smoothstep } from '../../shared/util.mjs';
import { srgb } from '../../shared/fx.mjs';

const BLOCK = 0.5;
const MAX_GLOWS = 96;
const WARM = 0xffb04e;

export function createHedgeLife({ scene, materials, island, pools, seed = 8088 }) {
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
  // The pool's canal spills over the east rim: the plan's fall box is 3 blocks wide in z, 0.5 block deep in x (axis 'x').
  const f = island.fallBox;
  const fall = { x: ((f.x0 + f.x1) / 2) * BLOCK, z: ((f.z0 + f.z1) / 2) * BLOCK, length: 26, yTop: -0.15 };
  addFall(f.x0 * BLOCK, f.x1 * BLOCK, f.z0 * BLOCK, f.z1 * BLOCK, fall.yTop, fall.length);
  let mistClock = 0;

  // ------------------------------------------------------------ chimney smoke (the harbourmaster's chimney)
  const chimney = island.kit.anchors.cottage_chimney ? m(island.kit.anchors.cottage_chimney) : null;
  let smokeClock = 0;
  const smokeColor = srgb(0xcfd6e4);
  const mistColor = srgb(0xe6eef7);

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
    if (i >= MAX_GLOWS) throw new Error('harborLife: too many glows');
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
  const fireflies = wanderers(40, [-32, 0.5, -18, 32, 3.4, 36], 3.4, srgb(0xd8ff8a, 3.4));
  const motes = wanderers(60, [-20, 0.3, -6, 20, 6, 30], 1.6, srgb(0xffe2a0, 1.2));

  // ------------------------------------------------------------ 20 moths round the lamps (they orbit a lamp, bob, flutter)
  const lampCentres = island.lampPosts.map((p) => m(p));
  const MOTHS = 20;
  const mothMat = (() => {
    const pos = new Float32Array(MOTHS * 3);
    const seedAttr = new Float32Array(MOTHS);
    for (let i = 0; i < MOTHS; i++) {
      const c = lampCentres.length ? lampCentres[i % lampCentres.length] : new THREE.Vector3();
      pos.set([c.x, c.y, c.z], i * 3);
      seedAttr[i] = rnd();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seedAttr, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uSize: { value: 2.4 }, uColor: { value: srgb(0xfff0c8, 2.4) } },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        uniform float uSize;
        varying float vFlutter;
        void main() {
          vec3 p = position;
          float a = uTime * (1.1 + aSeed * 1.4) + aSeed * 40.0;
          float r = 0.55 + aSeed * 0.7;
          p.x += cos(a) * r;
          p.z += sin(a * 0.93) * r;
          p.y += sin(a * 2.1) * 0.35 + 0.1;
          vFlutter = 0.55 + 0.45 * sin(uTime * (14.0 + aSeed * 9.0) + aSeed * 90.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uSize * (38.0 / -mv.z);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uAlpha;
        uniform vec3 uColor;
        varying float vFlutter;
        void main() {
          gl_FragColor = vec4(uColor, uAlpha * vFlutter);
        }
      `,
    });
    const points = new THREE.Points(g, mat);
    points.frustumCulled = false;
    points.userData.noPick = true;
    points.renderOrder = 5;
    root.add(points);
    return mat;
  })();

  // ------------------------------------------------------------ ground mist: a 0.5 m deep white veil over the maze floor, drifting 0.2 m/s
  // One plane, one draw call. Its alpha is soft noise, lower over the corridors' middle so every path tile stays readable.
  const mist = (() => {
    const mz = island.kit.anchors.mazeCentre;
    const centre = new THREE.Vector3(mz[0] * BLOCK + 0.5, 0.42, mz[2] * BLOCK + 0.5);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: { uTime: { value: 0 }, uAlpha: { value: 0.0 }, uDrift: { value: new THREE.Vector2(0.2, 0.05) }, uColor: { value: new THREE.Color(0xf4f7ff) } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uAlpha;
        uniform vec2 uDrift;
        uniform vec3 uColor;
        varying vec2 vUv;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
        }
        void main() {
          vec2 p = vUv * 15.0 - uDrift * uTime;
          float v = 0.55 * n(p * 0.55) + 0.3 * n(p * 1.3 + 4.0) + 0.15 * n(p * 2.9 + 9.0);
          float a = smoothstep(0.42, 0.78, v);
          vec2 e = abs(vUv - 0.5) * 2.0;
          float edge = 1.0 - smoothstep(0.82, 1.0, max(e.x, e.y));
          gl_FragColor = vec4(uColor, a * edge * uAlpha);
        }
      `,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2), mat);
    mesh.position.copy(centre);
    mesh.renderOrder = 4;
    mesh.frustumCulled = false;
    mesh.userData.noPick = true;
    mesh.name = 'maze-mist';
    root.add(mesh);
    return { mesh, mat };
  })();

  // ------------------------------------------------------------ the fountain jet: 12 drops a second from the pedestal top
  const jet = island.kit.anchors.fountain_jet ? m(island.kit.anchors.fountain_jet) : null;
  let jetClock = 0;
  let jetBoost = false;
  const dropColor = srgb(0xd6eeff);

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

    mistClock += dt;
    while (mistClock > 0.07) {
      mistClock -= 0.07;
      pools.soft.spawn({
        x: fall.x + (rnd() - 0.2) * 1.6, y: fall.yTop - fall.length * (0.62 + rnd() * 0.3), z: fall.z + (rnd() - 0.5) * 2.4,
        vx: 0.2 + rnd() * 0.8, vy: 0.3 + rnd() * 0.5, vz: (rnd() - 0.5) * 0.8,
        life: 2.4, size: 0.5, endSize: 2.2, color: mistColor, fadeIn: 0.3, drag: 0.4,
      });
    }
    if (chimney) {
      smokeClock += dt;
      if (smokeClock > 1.9) {
        smokeClock = 0;
        pools.soft.spawn({
          x: chimney.x, y: chimney.y + 0.2, z: chimney.z,
          vx: 0.35 + env.wind * 0.7 + (rnd() - 0.5) * 0.2, vy: 1.05, vz: (rnd() - 0.5) * 0.25,
          life: 5.2, size: 0.3, endSize: 1.2, color: smokeColor, spin: 0.4, drag: 0.12, fadeIn: 0.25,
        });
      }
    }
    if (jet) {
      jetClock += dt;
      while (jetClock > 1 / 12) {
        jetClock -= 1 / 12;
        const a = rnd() * Math.PI * 2;
        const sp = 0.25 + rnd() * 0.55;
        pools.solid.spawn({
          x: jet.x, y: jet.y, z: jet.z,
          vx: Math.cos(a) * sp, vy: jetBoost ? 10.6 + rnd() * 1.1 : 6.2 + rnd() * 1.1, vz: Math.sin(a) * sp,
          life: jetBoost ? 2.4 : 1.5, size: 0.09, endSize: 0.05, color: dropColor, gravity: 9.8,
        });
      }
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
    fireflies.uniforms.uAlpha.value = smoothstep(0.45, 0.95, env.night) * (1 - env.rain);
    motes.uniforms.uTime.value = t;
    motes.uniforms.uAlpha.value = (1 - smoothstep(0.2, 0.6, env.night)) * 0.5 * (1 - env.rain);

    mothMat.uniforms.uTime.value = t;
    mothMat.uniforms.uAlpha.value = smoothstep(0.35, 0.8, env.night) * 0.9 * (1 - env.rain);
    mist.mat.uniforms.uTime.value = t;
    mist.mat.uniforms.uAlpha.value = 0.2 + 0.14 * smoothstep(0.3, 1.0, env.night);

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
    startle() {},
    jetBoost(on) { jetBoost = on; },
    mist: { mesh: mist.mesh, setDrift(vx, vz) { mist.mat.uniforms.uDrift.value.set(vx, vz); } },
    counts: { glows: () => glowList.length, fireflies: 40, moths: 20, mistPlanes: 1, rain: RAIN, chimneys: chimney ? 1 : 0 },
  };
}
