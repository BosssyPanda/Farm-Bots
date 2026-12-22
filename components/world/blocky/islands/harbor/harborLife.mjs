// Ported as written from the founder-approved look sample (look-samples commit 587a904, blocky/islands/harbor/harborLife.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Everything on Harbor Warehouse that moves by itself and is not a person, an animal or a part: the dock-channel waterfall off the
// south rim and its mist, the harbourmaster's chimney smoke, the lantern glows, fireflies, day motes, rain and the water clock.
// Modelled on market/marketLife.js (Market's is tied to its own anchors and is untouched). `island` is the plan's result;
// everything here is in metres.
//
// LANTERNS are the mood of this island, so every lantern the island has gets a glow: the plan's 27 kit lanterns (lamp posts, wall
// lanterns, stage lamps, container and loft lanterns) come from island.kit.glows, the eight hanging buoy lamps from island.buoyLamps,
// and addGlow() lets index.js add the rest (crane cab window, crane lamps, the seven boat lanterns, the islet lamp). Unlike Market
// (one sprite, one draw call, per lantern) ALL glows are one instanced billboard mesh: one draw call. A glow can follow a moving
// parent (boats, the swinging jib): its world position is re-read every frame.
//
//   life.addGlow({ parent, at, size, color, power })  at = local position (THREE.Vector3, metres) in `parent`'s space; parent null =
//                                                     the scene. Returns { set(on) } is NOT provided: use life.setGlowPower(handle, k)
//   life.fallPoint   Vector3 at the base of the waterfall (audio, camera)
//   life.addFall(x0, x1, z0, z1, yTop, length, parent, yWorld)   one more falling-water sheet (the islets use it)

import * as THREE from 'three';
import { GeoBuilder } from '../../voxels.mjs';
import { mulberry32, clamp, lerp, smoothstep } from '../../shared/util.mjs';
import { srgb } from '../../shared/fx.mjs';

const BLOCK = 0.5;
const MAX_GLOWS = 96;
const WARM = 0xffb04e;

export function createHarborLife({ scene, materials, island, pools, seed = 5151 }) {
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
  // The dock channel spills over the south rim: the plan's fall box is x 8..12 blocks wide, 0.5 block deep in z (axis 'z').
  const f = island.fallBox;
  const fall = { x: ((f.x0 + f.x1) / 2) * BLOCK, z: ((f.z0 + f.z1) / 2) * BLOCK, length: 26, yTop: -0.15 };
  addFall(f.x0 * BLOCK, f.x1 * BLOCK, f.z0 * BLOCK, f.z1 * BLOCK, fall.yTop, fall.length);
  let mistClock = 0;

  // ------------------------------------------------------------ chimney smoke (the harbourmaster's chimney)
  const chimney = island.kit.anchors.harbourmaster_chimney ? m(island.kit.anchors.harbourmaster_chimney) : null;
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
  const fireflies = wanderers(48, [-22, 0.4, -17, 20, 3.2, 16], 3.2, srgb(0xd8ff8a, 3.2));
  const motes = wanderers(70, [-14, 0.3, -2, 14, 6, 17], 1.6, srgb(0xffe2a0, 1.2));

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
        x: fall.x + (rnd() - 0.5) * 2.4, y: fall.yTop - fall.length * (0.62 + rnd() * 0.3), z: fall.z + (rnd() - 0.2) * 1.6,
        vx: (rnd() - 0.5) * 0.8, vy: 0.3 + rnd() * 0.5, vz: 0.2 + rnd() * 0.8,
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

    rainMat.uniforms.uTime.value = t;
    rainMat.uniforms.uAlpha.value = env.rain;
  }

  return {
    root,
    update,
    addFall,
    addGlow,
    setGlowPower,
    // the glows (static ones, with no parent) within r metres of (x, z) on the ground plan: the lamp-post lanterns
    glowsNear(x, y, z, r = 1.2) {
      return glowList.filter((g) => !g.parent && Math.hypot(g.local.x - x, g.local.z - z) <= r);
    },
    fallPoint: new THREE.Vector3(fall.x, -8, fall.z),
    startle() {},
    counts: { glows: () => glowList.length, fireflies: 48, rain: RAIN, chimneys: chimney ? 1 : 0 },
  };
}
