// Ported as written from the founder-approved look sample (look-samples commit 17ecbbc, blocky/islands/observatory/life.js). Changes: D0, D17. To re-sync: copy the file again and re-apply the named changes.
// Everything on the Observatory that moves by itself and is not a person, an animal or a part: the aurora ribbons (night; rose streaks at
// dawn), the meteor every 12 s, the starfall off the rim and its mist, the lantern glows, the four lens-glints, chimney smoke, 40 star
// moths, 9 night swifts, the data shed's blinking rack lights, rain. Metres; scene origin = the island centre.
// Modelled on harbor/harborLife.js. `island` is the plan's result, `option` 'A' | 'B'.
//
//   life.addGlow({ parent, at, size, color, power })   one more lantern-like sprite (at in metres in `parent`'s space; parent null = scene)
//   life.fallPoint     Vector3 at the base of the starfall (audio, camera)
//   life.update(dt, t, env)
//   life.counts        { glows(), moths, swifts, rackLights, aurora }
//   life.meteorAt(t)   the start time of the meteor active at (or next after) t, for pictures

import * as THREE from 'three';
import { mulberry32, clamp, lerp, smoothstep } from '../../shared/util.mjs';
import { srgb } from '../../shared/fx.mjs';

const BLOCK = 0.5;
const MAX_GLOWS = 128;
const WARM = 0xffb04e;
const COOL = 0xa8c8ff;

export function createObservatoryLife({ scene, materials, island, pools, option = 'A', seed = 9191 }) {
  const rnd = mulberry32(seed);
  const m = (p) => new THREE.Vector3(p[0] * BLOCK, p[1] * BLOCK, p[2] * BLOCK);
  const root = new THREE.Group();
  root.name = 'life';
  scene.add(root);
  const B = option === 'B';

  // ------------------------------------------------------------ the starfall: a sheet of teal and violet light 26 m long off the rim
  const f = island.fallBox; // blocks, axis 'z'
  const fall = { x: ((f.x0 + f.x1) / 2) * BLOCK, z: ((f.z0 + f.z1) / 2) * BLOCK, w: (f.x1 - f.x0) * BLOCK, length: 26, yTop: -0.15 };
  const fallMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: { value: 0 }, uPower: { value: 1 }, uA: { value: new THREE.Color(0x5fe0c0).multiplyScalar(1.5) }, uB: { value: new THREE.Color(0x9a7bff).multiplyScalar(1.7) } },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPower;
      uniform vec3 uA;
      uniform vec3 uB;
      varying vec3 vW;
      varying vec2 vUv;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      void main() {
        float down = 1.0 - vUv.y; // 0 at the lip, 1 at the bottom
        vec2 cell = vec2(floor((vW.x + vW.z) * 4.0), floor((vW.y + uTime * 7.0) * 2.0));
        float n = hash(cell);
        float lane = hash(vec2(cell.x, 7.0));
        float streak = step(0.35 - lane * 0.2, n);
        float sparkle = step(0.93, hash(cell + 3.1));
        vec3 col = mix(uA, uB, smoothstep(0.1, 0.9, down + (lane - 0.5) * 0.35));
        col += vec3(1.0) * sparkle * 0.9;
        float a = (0.22 + 0.7 * streak) * smoothstep(0.0, 0.06, down) * (1.0 - smoothstep(0.55, 1.0, down));
        gl_FragColor = vec4(col, a * uPower);
      }
    `,
  });
  const fallMesh = new THREE.Mesh(new THREE.BoxGeometry(fall.w, fall.length, 0.35), fallMat);
  fallMesh.position.set(fall.x, fall.yTop - fall.length / 2, fall.z);
  fallMesh.renderOrder = 4;
  fallMesh.userData.noPick = true;
  fallMesh.frustumCulled = false;
  root.add(fallMesh);
  let mistClock = 0;
  const mistA = srgb(0x7ff0d4, 1.6);
  const mistB = srgb(0xb49cff, 1.6);

  // ------------------------------------------------------------ chimney smoke (the lodge)
  const chimney = island.kit.anchors.lodge_chimney ? m(island.kit.anchors.lodge_chimney) : null;
  let smokeClock = 0;
  const smokeColor = srgb(0xcfd6e8);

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
        vA = uLamp * aPower * (0.5 + 0.1 * sin(uTime * 3.1 + aSeed) + 0.06 * sin(uTime * 7.7 + aSeed * 3.1));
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
  root.add(glowMesh);
  const tmp = new THREE.Vector3();
  function addGlow({ parent = null, at, size = 2.4, color = WARM, power = 1 }) {
    const i = glowList.length;
    if (i >= MAX_GLOWS) return null;
    const entry = { index: i, parent, local: at.clone(), size, power, twinkle: 0 };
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
  for (const p of island.kit.glows) addGlow({ at: m(p), size: p[3] ? 2.5 : 2.4, color: p[3] || WARM });
  for (const p of island.lensGlints) addGlow({ at: m(p), size: 3.4, color: COOL, power: 1.2 });
  island.lensGlints.forEach(() => {});
  const staticGlows = glowList.length;

  // ------------------------------------------------------------ wandering points: star moths, rack lights
  function wanderers(count, box, sizePx, color, { blink = false, speed = 1 } = {}) {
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
      uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uSize: { value: sizePx }, uColor: { value: color }, uSpeed: { value: speed } },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        uniform float uSize;
        uniform float uSpeed;
        varying float vPulse;
        void main() {
          vec3 p = position;
          float t = uTime * (0.25 + aSeed * 0.35) * uSpeed;
          p.x += sin(t * 1.3 + aSeed * 30.0) * 1.6;
          p.y += sin(t * 1.9 + aSeed * 50.0) * 0.6;
          p.z += cos(t * 1.1 + aSeed * 70.0) * 1.6;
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
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c) * 2.0;
          float a = smoothstep(1.0, 0.2, d);
          gl_FragColor = vec4(uColor, uAlpha * vPulse * a);
        }
      `,
    });
    const points = new THREE.Points(g, mat);
    points.frustumCulled = false;
    points.userData.noPick = true;
    points.renderOrder = 5;
    root.add(points);
    void blink;
    return mat;
  }
  const moths = wanderers(40, [-26, 0.5, -3, 26, 4.5, 23], 3.4, srgb(0xb8ffe8, 3.2));

  // the data shed's rack lights: each blinks on its own clock (a hard on/off at about 2 Hz)
  const rackPts = Object.entries(island.kit.anchors).filter(([k]) => k.startsWith('dataShed_rackLight')).map(([, p]) => m(p));
  let rackMat = null;
  if (rackPts.length) {
    const pos = new Float32Array(rackPts.length * 3);
    const sd = new Float32Array(rackPts.length);
    rackPts.forEach((p, i) => { pos.set([p.x, p.y, p.z], i * 3); sd[i] = rnd(); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
    rackMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uAlpha: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        varying float vOn;
        varying float vHue;
        void main() {
          float k = floor(uTime * (1.5 + aSeed * 2.5) + aSeed * 40.0);
          vOn = step(0.45, fract(sin(k * 12.9898 + aSeed * 78.233) * 43758.5453));
          vHue = aSeed;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = 70.0 / -mv.z;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uAlpha;
        varying float vOn;
        varying float vHue;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float a = smoothstep(0.5, 0.1, length(c));
          vec3 col = vHue < 0.5 ? vec3(0.25, 1.0, 0.7) : vec3(0.5, 0.75, 1.0);
          gl_FragColor = vec4(col * 1.6, a * vOn * uAlpha);
        }
      `,
    });
    const pts = new THREE.Points(g, rackMat);
    pts.frustumCulled = false;
    pts.renderOrder = 5;
    pts.userData.noPick = true;
    root.add(pts);
  }

  // ------------------------------------------------------------ the aurora: 3 wavy ribbons far behind the island (night); rose streaks at dawn
  const ribbons = [];
  const auroraGroup = new THREE.Group();
  auroraGroup.name = 'aurora';
  root.add(auroraGroup);
  const specs = [
    { z: -58, y: 10, h: 30, w: 300, amp: 8, ph: 0.0, drift: 0.8 },
    { z: -84, y: 16, h: 34, w: 380, amp: 11, ph: 2.1, drift: -0.65 },
    { z: -130, y: 26, h: 36, w: 440, amp: 13, ph: 4.3, drift: 0.5 },
    // two curtains straight behind the landmark (night only): teal on the left, violet on the right, so the pale dome stands against colour
    { z: -46, y: 6, h: 44, w: 58, amp: 2.5, ph: 1.2, drift: 0.4, x: -19, cover: 0, low: 0x5fe0c0, high: 0x5fe0c0, gain: 1.1, night: true },
    { z: -50, y: 6, h: 44, w: 58, amp: 2.5, ph: 3.6, drift: -0.4, x: 17, cover: 0, low: 0x9a7bff, high: 0x9a7bff, gain: 1.1, night: true },
  ];
  const ribbonMat = (spec, i) => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: {
      uTime: { value: 0 }, uAlpha: { value: 0 }, uPhase: { value: spec.ph }, uAmp: { value: spec.amp }, uDrift: { value: spec.drift }, uH: { value: spec.h }, uW: { value: spec.w }, uSeed: { value: i * 7.3 }, uCover: { value: spec.cover !== undefined ? spec.cover : B ? 0.3 : 0.06 }, uY: { value: spec.y }, uZ: { value: spec.z }, uX: { value: spec.x || 0 }, uGain: { value: spec.gain || 1.25 },
      uLow: { value: new THREE.Color(spec.low || (B ? 0xffc0a8 : 0x5fe0c0)) }, uHigh: { value: new THREE.Color(spec.high || (B ? 0xf0b4e8 : 0x9a7bff)) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPhase;
      uniform float uAmp;
      uniform float uDrift;
      uniform float uH;
      uniform float uW;
      uniform float uY;
      uniform float uZ;
      uniform float uX;
      varying vec2 vUv;
      varying float vX;
      void main() {
        vUv = uv;
        float x = (uv.x - 0.5) * uW;
        float t = uTime * 0.25;
        float wave = sin(x * 0.034 + t + uPhase) * uAmp + sin(x * 0.013 - t * 0.7 + uPhase * 2.0) * uAmp * 0.8;
        vec3 p = vec3(x + uX, uY + uv.y * uH + sin(x * 0.06 + t * 1.3 + uPhase) * 2.0 * (1.0 - uv.y), uZ + wave);
        vX = x + uTime * uDrift;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uAlpha;
      uniform float uTime;
      uniform float uSeed;
      uniform float uCover;
      uniform float uGain;
      uniform vec3 uLow;
      uniform vec3 uHigh;
      varying vec2 vUv;
      varying float vX;
      float h1(float n) { return fract(sin(n * 127.1 + uSeed) * 43758.5453); }
      float vn(float x) { float i = floor(x); float f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
      void main() {
        float ray = 0.12 + 0.88 * pow(vn(vX * 0.55), 1.6) * (0.45 + 0.55 * vn(vX * 2.3 + uTime * 0.7));
        float cover = smoothstep(uCover, uCover + 0.32, vn(vX * 0.03 + 3.0 + uSeed));
        float v = vUv.y;
        float body = pow(1.0 - v, 2.1) * smoothstep(0.0, 0.04, v);
        float edge = smoothstep(0.0, 0.03, vUv.x) * smoothstep(1.0, 0.97, vUv.x);
        vec3 col = mix(uLow, uHigh, smoothstep(0.22, 0.95, v));
        gl_FragColor = vec4(col * (0.8 + 0.5 * (1.0 - v)), body * ray * cover * edge * uAlpha * uGain);
      }
    `,
  });
  specs.forEach((spec, i) => {
    if (spec.night && B) return;
    const mat = ribbonMat(spec, i);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 150, 8), mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -6;
    mesh.userData.noPick = true;
    auroraGroup.add(mesh);
    ribbons.push(mat);
  });

  // ------------------------------------------------------------ the meteor: 14 m long, 0.8 s, every 12 s
  const METEOR_EVERY = 12;
  const METEOR_FIRST = 5.15;
  const meteorMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uHead: { value: 0 }, uAlpha: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uAlpha;
      varying vec2 vUv;
      void main() {
        float along = vUv.x; // 0 tail .. 1 head
        float across = 1.0 - abs(vUv.y - 0.5) * 2.0;
        float a = pow(along, 2.2) * smoothstep(0.0, 0.5, across);
        vec3 col = mix(vec3(0.5, 0.7, 1.0), vec3(1.0), pow(along, 5.0));
        gl_FragColor = vec4(col * 3.0, a * uAlpha);
      }
    `,
  });
  const meteor = new THREE.Mesh(new THREE.PlaneGeometry(14, 0.55), meteorMat);
  meteor.frustumCulled = false;
  meteor.renderOrder = -5;
  meteor.userData.noPick = true;
  meteor.visible = false;
  root.add(meteor);
  const meteorAt = (t) => {
    const k = Math.floor((t - METEOR_FIRST) / METEOR_EVERY);
    return METEOR_FIRST + Math.max(0, k) * METEOR_EVERY;
  };

  // ------------------------------------------------------------ night swifts (9, dark silhouettes 18-26 m up)
  const BIRDS = 9;
  const birdMat = new THREE.MeshLambertMaterial({ color: B ? 0x4a3a52 : 0x191d33 });
  const birdBody = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.2, 0.24), birdMat, BIRDS);
  const wingGeo = new THREE.BoxGeometry(0.34, 0.05, 0.6);
  wingGeo.translate(0, 0, 0.3);
  const birdWingL = new THREE.InstancedMesh(wingGeo, birdMat, BIRDS);
  const birdWingR = new THREE.InstancedMesh(wingGeo, birdMat, BIRDS);
  for (const mesh of [birdBody, birdWingL, birdWingR]) {
    mesh.frustumCulled = false;
    mesh.userData.noPick = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(mesh);
  }
  const birds = [];
  for (let i = 0; i < BIRDS; i++) birds.push({ radius: 20 + rnd() * 8 + (i % 3) * 1.5, height: 18 + rnd() * 8, phase: (i / BIRDS) * 0.9 + rnd() * 0.25, speed: 0.07 + rnd() * 0.02, flap: rnd() * 6, wobble: rnd() * 6 });
  const _bm = new THREE.Matrix4();
  const _wm = new THREE.Matrix4();
  const _rot = new THREE.Matrix4();
  const _bp = new THREE.Vector3();
  const _bq = new THREE.Quaternion();
  const _be = new THREE.Euler();
  const _one = new THREE.Vector3(1, 1, 1);

  // ------------------------------------------------------------ rain (2,500 streaks)
  const RAIN = 2500;
  const rainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uColor: { value: new THREE.Color(0xb8c8f0) } },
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
  const pa = new THREE.Vector3();
  function update(dt, t, env) {
    // starfall and its mist
    fallMat.uniforms.uTime.value = t;
    fallMat.uniforms.uPower.value = 0.65 + 0.5 * env.night;
    mistClock += dt;
    while (mistClock > 0.06) {
      mistClock -= 0.06;
      pools.glow.spawn({
        x: fall.x + (rnd() - 0.5) * fall.w, y: fall.yTop - fall.length * (0.8 + rnd() * 0.18), z: fall.z + (rnd() - 0.3) * 1.4,
        vx: (rnd() - 0.5) * 0.9, vy: 0.4 + rnd() * 0.7, vz: 0.3 + rnd() * 0.8,
        life: 2.2, size: 0.28, endSize: 0.05, color: rnd() < 0.5 ? mistA : mistB, fadeIn: 0.25, drag: 0.5,
      });
      pools.soft.spawn({
        x: fall.x + (rnd() - 0.5) * 2, y: fall.yTop - fall.length * (0.65 + rnd() * 0.3), z: fall.z + (rnd() - 0.2) * 1.4,
        vx: (rnd() - 0.5) * 0.8, vy: 0.3 + rnd() * 0.5, vz: 0.2 + rnd() * 0.8,
        life: 2.4, size: 0.5, endSize: 2.2, color: mistA, fadeIn: 0.3, drag: 0.4,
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

    // lanterns: full at night, about half at dawn, off by day
    const lamp = smoothstep(0.1, 0.7, env.night) + clamp(env.lamps * 0.25, 0, 0.3);
    glowMat.uniforms.uLamp.value = clamp(lamp, 0, 1);
    glowMat.uniforms.uTime.value = t;
    let moved = false;
    for (let i = staticGlows; i < glowList.length; i++) {
      const g = glowList[i];
      if (!g.parent) continue;
      g.parent.updateWorldMatrix(true, false);
      pa.copy(g.local).applyMatrix4(g.parent.matrixWorld);
      aPos[i * 3] = pa.x;
      aPos[i * 3 + 1] = pa.y;
      aPos[i * 3 + 2] = pa.z;
      moved = true;
    }
    if (moved) attrs.aPos.needsUpdate = true;
    moths.uniforms.uTime.value = t;
    moths.uniforms.uAlpha.value = smoothstep(0.2, 0.9, env.night) * (1 - env.rain) * (B ? 0.5 : 1);
    if (rackMat) {
      rackMat.uniforms.uTime.value = t;
      rackMat.uniforms.uAlpha.value = 0.55 + 0.45 * smoothstep(0.1, 0.8, env.night);
    }

    // aurora: bright at night, a thin rose-gold veil at dawn, gone by day
    const show = B ? smoothstep(0.1, 0.5, env.night) * 0.3 : smoothstep(0.5, 1, env.night) * 1.0;
    for (const mat of ribbons) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uAlpha.value = show * (1 - env.rain * 0.7);
    }
    auroraGroup.visible = show > 0.01;

    // meteor
    const start = meteorAt(t);
    const age = t - start;
    const k = Math.round((start - METEOR_FIRST) / METEOR_EVERY);
    const showMeteor = env.night > 0.5 && age >= 0 && age < 0.8;
    meteor.visible = showMeteor;
    if (showMeteor) {
      const u = age / 0.8;
      const r1 = ((k * 0.6180339) % 1 + 1) % 1;
      const r2 = ((k * 0.7548776 + 0.3) % 1 + 1) % 1;
      const x0 = -40 + r1 * 55;
      const y0 = 40 + r2 * 14;
      const dirx = 0.86;
      const diry = -0.5;
      const run = 38;
      meteor.position.set(x0 + dirx * run * u, y0 + diry * run * u, -85);
      meteor.rotation.set(0, 0, Math.atan2(diry, dirx));
      meteorMat.uniforms.uAlpha.value = Math.sin(u * Math.PI) * 0.95;
    }

    // swifts
    for (let i = 0; i < BIRDS; i++) {
      const b = birds[i];
      const a = (b.phase + t * b.speed) * Math.PI * 2;
      const r = b.radius + Math.sin(t * 0.3 + b.wobble) * 2;
      const y = b.height + Math.sin(t * 0.5 + b.wobble) * 1.6;
      _bp.set(Math.cos(a) * r, y, Math.sin(a) * r - 2);
      _be.set(0, -a + Math.PI, 0.22, 'YXZ');
      _bq.setFromEuler(_be);
      _bm.compose(_bp, _bq, _one);
      birdBody.setMatrixAt(i, _bm);
      const glide = Math.sin(t * 0.37 + b.wobble * 2) > 0.72 ? 0.15 : 1;
      const flap = Math.sin(t * 9.5 + b.flap) * 0.75 * glide + 0.1;
      _rot.makeRotationX(-flap);
      _wm.multiplyMatrices(_bm, _rot);
      birdWingL.setMatrixAt(i, _wm);
      _rot.makeRotationX(flap + Math.PI);
      _wm.multiplyMatrices(_bm, _rot);
      birdWingR.setMatrixAt(i, _wm);
    }
    birdBody.instanceMatrix.needsUpdate = true;
    birdWingL.instanceMatrix.needsUpdate = true;
    birdWingR.instanceMatrix.needsUpdate = true;

    rainMat.uniforms.uTime.value = t;
    rainMat.uniforms.uAlpha.value = env.rain;
  }

  return {
    root,
    update,
    addGlow,
    meteorAt,
    fallPoint: new THREE.Vector3(fall.x, -8, fall.z),
    startle() {},
    // D17: the win moment's island half. The moths fly faster (1 is the calm drift); a lit window's glow is brightened by `power`.
    swarm(speed) {
      moths.uniforms.uSpeed.value = speed;
    },
    setGlowPower(entry, power) {
      aPower[entry.index] = power * entry.power;
      attrs.aPower.needsUpdate = true;
    },
    counts: { glows: () => glowList.length, moths: 40, swifts: BIRDS, rackLights: rackPts.length, aurora: ribbons.length, rain: RAIN },
  };
}
