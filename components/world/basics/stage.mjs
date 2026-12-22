// The 3D stage of the Basics tutorial: Bossy's workbench inside Home Farm's barn (the founder-approved "Workbench in the barn").
// Contract with the screen (see stage.d.mts): createBasicsStage(canvas, { reduced, words }) draws the room, loads 1 step module at
// a time from ./steps/<id>.mjs, hands the screen a list of clickable spots (canvas pixels) and forwards act() to the step.
// Every import here is relative or 'three': the quick test page loads this file without the game's bundler.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createMaterials } from '../blocky/materials.mjs';
import { GeoBuilder } from '../blocky/voxels.mjs';
import { Particles } from '../blocky/shared/fx.mjs';
import { Tweens, mulberry32 } from '../blocky/shared/util.mjs';
import { createKit } from './kit.mjs';
import { createStageBossy } from './bossy.mjs';

const SRGB = THREE.SRGBColorSpace;
const lin1 = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const BENCH_Y = 1.1;
/** The room group sits here so that the middle of the bench top is the origin of the step group. */
const ROOM_AT = new THREE.Vector3(-0.2, -BENCH_Y, -0.65);
/** The camera: fov 36, 30 degrees up, aimed at TARGET (step group coordinates), at least DIST_MIN away. */
const FOV = 36;
const ELEV = (30 * Math.PI) / 180;
const DIST_MIN = 16;
const TARGET = new THREE.Vector3(-2.5, 0.9, -0.35);
/** What must be in view, right of the paper (step group coordinates). */
const FOCUS = [
  new THREE.Box3(new THREE.Vector3(-5.2, 0, -1.9), new THREE.Vector3(4.8, 2.4, -0.3)),
  new THREE.Box3(new THREE.Vector3(-5.2, 0, -0.3), new THREE.Vector3(3.9, 1.6, 1.2)),
  new THREE.Box3(new THREE.Vector3(-3.4, 0, 1.2), new THREE.Vector3(3.0, 1.2, 3.2)),
];
const PAPER = 448; // px: the paper column of the screen, on the left
const MARGIN = { left: 0, right: 40, top: 70, bottom: 110 }; // px around the focus box (left: from the paper's edge)
const FONTS = ['700 40px Fredoka', '700 40px "JetBrains Mono"'];

export function createBasicsStage(canvas, { reduced: reducedStart = false, words = null } = {}) {
  let reduced = !!reducedStart;
  const isReduced = () => reduced;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 4, 300);
  const disposables = [];
  const makeTex = (w, h, draw) => {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = SRGB;
    disposables.push(t);
    return t;
  };
  const rnd = mulberry32(0xbe4c4);
  const col = (hex, j = 0.03) => {
    const f = 1 + (rnd() - 0.5) * 2 * j;
    return [lin1(((hex >> 16) & 255) / 255) * f, lin1(((hex >> 8) & 255) / 255) * f, lin1((hex & 255) / 255) * f];
  };

  const materials = createMaterials();
  const M = materials.block;
  const tweens = new Tweens();
  const pools = { solid: new Particles(scene, 200), soft: new Particles(scene, 100, { opacity: 0.5 }), glow: new Particles(scene, 200, { glow: true }) };
  const room = new THREE.Group();
  room.name = 'room';
  room.position.copy(ROOM_AT);
  scene.add(room);
  const mk = (fn, mat = M, cast = true) => {
    const b = new GeoBuilder();
    fn(b);
    const g = b.build();
    disposables.push(g);
    const m = new THREE.Mesh(g, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    return m;
  };

  // ------------------------------------------------------------------ light: warm lamp light, golden gap behind
  const key = new THREE.DirectionalLight(0xffc27a, 3.1);
  key.position.set(-7, 13, 9);
  key.target.position.set(1, 1, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(3072, 3072);
  Object.assign(key.shadow.camera, { left: -13, right: 13, top: 11, bottom: -11, near: 2, far: 50 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 3;
  const rim = new THREE.DirectionalLight(0xffd9a0, 1.5);
  rim.position.set(1, 5, -14);
  rim.target.position.set(0, 1.5, 0);
  const hemi = new THREE.HemisphereLight(0xffd7a0, 0x7a4c30, 1.2);
  const lampLight = new THREE.PointLight(0xffa447, 130, 26, 2);
  lampLight.position.set(-2.4, 4.7, -5.4);
  room.add(key, key.target, rim, rim.target, hemi, lampLight);

  // ------------------------------------------------------------------ the barn
  const floor = mk((b) => {
    b.box(-26, -0.4, -12, 28, -0.05, 22, col(0x2a1a10, 0.0));
    for (let i = 0; i < 64; i++) {
      const tone = [0x5b3f29, 0x65462d, 0x543a26][i % 3];
      b.box(-26 + i * 0.82, -0.3, -12, -26 + i * 0.82 + 0.81, 0, 22, col(tone, 0.05));
    }
  });
  floor.castShadow = false;
  room.add(floor);
  // the back wall (door opening x in [-4.2, 4.2], y in [0, 8.4]), tool rack, hay and barrels, all in one mesh
  room.add(
    mk((b) => {
      const z0 = -9.8;
      const z1 = -9.2;
      const tones = [0x6b4a2f, 0x77542f, 0x5e4129, 0x70492f];
      for (let i = 0; i < 52; i++) {
        const x0 = -22 + i * 0.85;
        const x1 = x0 + 0.82;
        const t = col(tones[i % 4], 0.05);
        if (x1 <= -4.2 || x0 >= 4.2) b.box(x0, 0, z0, x1, 14, z1, t);
        else b.box(x0, 8.4, z0, x1, 14, z1, t);
      }
      b.box(-4.9, 0, -9.3, -4.2, 9.2, -8.7, col(0x3d2a1c, 0.02));
      b.box(4.2, 0, -9.3, 4.9, 9.2, -8.7, col(0x3d2a1c, 0.02));
      b.box(-4.9, 8.4, -9.3, 4.9, 9.2, -8.7, col(0x3d2a1c, 0.02));
      b.box(-22, 0.0, -9.2, 22, 0.55, -8.95, col(0x4a3323, 0.02));
      b.box(-22, 5.2, -9.2, -4.9, 5.7, -8.95, col(0x4a3323, 0.02));
      b.box(4.9, 5.2, -9.2, 22, 5.7, -8.95, col(0x4a3323, 0.02));
      for (const x of [-15, -10, 11, 16]) b.box(x, 0, -9.3, x + 0.7, 14, -8.7, col(0x3d2a1c, 0.02));
      // tool rack at (7.8, 0, -8.7)
      const rx = 7.8;
      const rz = -8.7;
      b.box(rx - 2.3, 2.1, rz, rx + 2.3, 2.6, rz + 0.3, 'plank_dark');
      b.box(rx - 2.3, 4.3, rz, rx + 2.3, 4.8, rz + 0.3, 'plank_dark');
      b.box(rx - 1.8, 2.2, rz + 0.3, rx - 1.65, 4.6, rz + 0.45, 'plank');
      b.box(rx - 2.05, 3.9, rz + 0.3, rx - 1.4, 4.0, rz + 0.45, 'iron');
      for (const x of [-2.05, -1.8, -1.55, -1.4]) b.box(rx + x, 3.3, rz + 0.3, rx + x + 0.08, 3.9, rz + 0.45, 'iron');
      b.box(rx - 0.8, 2.7, rz + 0.3, rx + 0.9, 3.5, rz + 0.34, 'metal');
      b.box(rx + 0.9, 2.9, rz + 0.3, rx + 1.4, 3.5, rz + 0.45, 'plank_dark');
      b.box(rx + 1.8, 2.7, rz + 0.3, rx + 1.95, 3.9, rz + 0.45, 'plank');
      b.box(rx + 1.5, 3.8, rz + 0.3, rx + 2.3, 4.15, rz + 0.5, 'iron');
      b.box(rx - 0.4, 4.4, rz + 0.3, rx + 0.5, 4.9, rz + 0.8, 'metal');
      // hay bales in the far-left corner and barrels
      for (const [x, y, d] of [[-9.6, 0, 0], [-9.4, 0.9, 0.2], [-9.8, 1.8, 0.1]]) b.box(x, y, -8.6, x + 2.4, y + 0.9, -7.0 + d, col([0xcf9f48, 0xdcae52, 0xc89a40][(y * 1.1) | 0], 0.05));
      b.box(9.0, 0, -6.3, 10.2, 1.5, -5.1, col(0x6b4a2f, 0.03));
      b.box(9.0, 1.5, -6.3, 10.2, 1.6, -5.1, 'iron');
      b.box(9.0, 0.5, -6.3, 10.2, 0.6, -5.1, 'iron');
    }),
  );
  // hinged doors, a little ajar: a gap shows the sky
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.name = side < 0 ? 'doorLeft' : 'doorRight';
    pivot.position.set(side * 4.2, 0, -8.9);
    const dir = -side;
    pivot.add(
      mk((b) => {
        const L = 3.55;
        for (let i = 0; i < 10; i++) {
          const a = dir > 0 ? i * 0.355 : -(i + 1) * 0.355;
          b.box(a, 0.1, -0.08, a + 0.34, 8.3, 0.2, col(i % 2 ? 0x7a2f26 : 0x8a3a2e, 0.05));
        }
        const e0 = dir > 0 ? 0 : -L;
        const e1 = dir > 0 ? L : 0;
        b.box(e0, 0.1, 0.2, e1, 0.7, 0.34, col(0x3d2a1c, 0.02));
        b.box(e0, 3.9, 0.2, e1, 4.4, 0.34, col(0x3d2a1c, 0.02));
        b.box(e0, 7.7, 0.2, e1, 8.3, 0.34, col(0x3d2a1c, 0.02));
        for (const y of [1.2, 6.8]) b.box(dir > 0 ? 0 : -1.4, y, 0.34, dir > 0 ? 1.4 : 0, y + 0.22, 0.4, 'iron');
      }),
    );
    pivot.rotation.y = side < 0 ? -0.52 : 0.52;
    pivot.children[0].castShadow = false;
    room.add(pivot);
  }
  // golden sky and one far island through the gap
  scene.background = makeTex(8, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#ffc470');
    gr.addColorStop(0.3, '#ffdc98');
    gr.addColorStop(0.5, '#ffe6b0');
    gr.addColorStop(0.62, '#ffc487');
    gr.addColorStop(1, '#f2976f');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  const far = mk((b) => {
    const e = { emissive: 0.42 };
    b.box(-3, 0, -2.5, 3, 0.8, 2.5, 'grass', e);
    b.box(-2.7, -0.9, -2.2, 2.7, 0, 2.2, 'dirt', e);
    b.box(-2.1, -1.8, -1.7, 2.1, -0.9, 1.7, 'dirt', e);
    b.box(-1.2, -2.8, -1.0, 1.2, -1.8, 1.0, 'rock', e);
    b.box(-0.4, -3.6, -0.4, 0.4, -2.8, 0.4, 'rock', e);
    b.box(-1.2, 0.8, -0.7, 0.4, 2.2, 0.7, 'cream', e);
    b.box(-1.4, 2.2, -0.9, 0.6, 2.7, 0.9, 'roof_terra', e);
    b.box(1.5, 0.8, 0.3, 1.9, 2.0, 0.7, 'log', e);
    b.box(1.0, 2.0, -0.2, 2.4, 3.2, 1.2, 'leaf', e);
  }, M, false);
  far.name = 'farIsland';
  far.scale.setScalar(1.5);
  room.add(far);
  const clouds = mk((b) => {
    const e = { emissive: 0.75 };
    for (const [x, y, w, d] of [[-9, 0, 5, 2.4], [-6, 0.8, 3, 1.6], [8, -1, 6, 2.6], [11, -0.2, 3.5, 1.6], [-14, -2.2, 7, 3]]) b.box(x, y, 0, x + w, y + 1.4, d, 'cream', e);
  }, M, false);
  room.add(clouds);
  // Both ride the camera ray through the gap, so they stay in the gap at every zoom.
  const rayPoint = new THREE.Vector3();
  const onRay = (wx, wy, d, out) => {
    const p0 = out.copy(camera.position).sub(room.position);
    const wall = new THREE.Vector3(wx, wy, -9);
    const dir = wall.clone().sub(p0);
    const t = (p0.z + 9 + d) / (p0.z + 9);
    return p0.add(dir.multiplyScalar(t));
  };
  // rays of golden light coming through the gap
  const rayTex = makeTex(16, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,214,140,0.55)');
    gr.addColorStop(1, 'rgba(255,214,140,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  const rayGeos = [];
  for (const [x, w, ang] of [[-0.8, 1.0, 0.1], [0.2, 1.5, 0.0], [1.0, 0.8, -0.1]]) {
    const g = new THREE.PlaneGeometry(w, 11);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, 3.2, -6.5), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.95, ang, 0)), new THREE.Vector3(1, 1, 1)));
    rayGeos.push(g);
  }
  const rays = new THREE.Mesh(mergeGeometries(rayGeos), new THREE.MeshBasicMaterial({ map: rayTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.16, side: THREE.DoubleSide }));
  rayGeos.forEach((g) => g.dispose());
  disposables.push(rays.geometry, rays.material);
  room.add(rays);
  // lantern on a chain
  const lantern = mk((b) => {
    for (let i = 0; i < 12; i++) b.box(-0.05, 0.9 + i * 0.28, -0.05, 0.05, 1.1 + i * 0.28, 0.05, 'iron');
    b.box(-0.5, 0.5, -0.5, 0.5, 0.62, 0.5, 'iron');
    b.box(-0.3, 0.62, -0.3, 0.3, 0.9, 0.3, 'iron');
    b.box(-0.42, -0.5, -0.42, 0.42, -0.4, 0.42, 'iron');
    for (const [x, z] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) b.box(x - 0.05, -0.4, z - 0.05, x + 0.05, 0.5, z + 0.05, 'iron');
    b.box(-0.34, -0.4, -0.34, 0.34, 0.5, 0.34, 'lantern', { emissive: 1, warm: 0 });
  }, M, false);
  lantern.position.set(-2.4, 4.7, -6.0);
  room.add(lantern);
  // dust in the light
  const dustTex = makeTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,236,190,1)');
    gr.addColorStop(0.4, 'rgba(255,220,150,0.5)');
    gr.addColorStop(1, 'rgba(255,210,140,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  const dustN = 140;
  const dustPos = new Float32Array(dustN * 3);
  const dustSeed = [];
  for (let i = 0; i < dustN; i++) dustSeed.push([(rnd() - 0.5) * 14 + 1, 1.5 + rnd() * 5, -7 + rnd() * 11, rnd() * 6.28, 0.04 + rnd() * 0.07]);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({ map: dustTex, size: 0.3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 });
  disposables.push(dustGeo, dustMat);
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  room.add(dust);
  const moveDust = (t) => {
    for (let i = 0; i < dustN; i++) {
      const s = dustSeed[i];
      dustPos[i * 3] = s[0] + Math.sin(t * 0.3 + s[3]) * 0.5;
      dustPos[i * 3 + 1] = 1.2 + ((s[1] - 1.2 + t * s[4]) % 5.4);
      dustPos[i * 3 + 2] = s[2] + Math.cos(t * 0.23 + s[3]) * 0.4;
    }
    dustGeo.attributes.position.needsUpdate = true;
  };

  // ------------------------------------------------------------------ the workbench
  const BX0 = -7.2;
  const BX1 = 7.6;
  const BZ0 = -2.6;
  const BZ1 = 3.9;
  room.add(
    mk((b) => {
      b.box(BX0 + 0.05, 0.56, BZ0 + 0.05, BX1 - 0.05, 1.0, BZ1 - 0.05, col(0x3a2618, 0.02));
      const tones = [0xb88a55, 0xc4955e, 0xb08050, 0xbf9059, 0xaa7b4b];
      let z = BZ0;
      let i = 0;
      while (z < BZ1 - 0.05) {
        const wdt = Math.min(0.62, BZ1 - z);
        const cut = BX0 + 4 + rnd() * 7;
        for (const [x0, x1] of [[BX0, cut - 0.02], [cut + 0.02, BX1]]) {
          const y1 = BENCH_Y + (rnd() - 0.5) * 0.012;
          b.box(x0, 0.6, z + 0.015, x1, y1, z + wdt - 0.015, col(tones[(i + (x0 > cut ? 2 : 0)) % 5], 0.045));
        }
        z += wdt;
        i++;
      }
      const w = 0.3;
      const hi = col(0xd9b078, 0.02);
      b.box(BX0, BENCH_Y, BZ1 - w, BX1, BENCH_Y + 0.02, BZ1, hi);
      b.box(BX0, BENCH_Y, BZ0, BX1, BENCH_Y + 0.02, BZ0 + 0.22, hi);
      b.box(BX0, BENCH_Y, BZ0, BX0 + 0.2, BENCH_Y + 0.02, BZ1, hi);
      b.box(BX1 - 0.2, BENCH_Y, BZ0, BX1, BENCH_Y + 0.02, BZ1, hi);
      b.box(BX0 - 0.02, 0.4, BZ1 - 0.02, BX1 + 0.02, 0.62, BZ1 + 0.1, col(0x7a5233, 0.03));
      b.box(BX0 + 0.1, 0.05, BZ1 - 0.5, BX1 - 0.1, 0.38, BZ1 - 0.3, col(0x5e4129, 0.03));
      for (const [x, zz] of [[BX0 + 0.1, BZ0 + 0.2], [BX1 - 0.9, BZ0 + 0.2], [BX0 + 0.1, BZ1 - 1.0], [BX1 - 0.9, BZ1 - 1.0]]) b.box(x, 0, zz, x + 0.8, 0.6, zz + 0.8, col(0x5e4129, 0.03));
      for (let k = 0; k < 40; k++) {
        const x = BX0 + 0.4 + rnd() * (BX1 - BX0 - 0.8);
        const zz = BZ0 + 0.5 + rnd() * (BZ1 - BZ0 - 0.9);
        const l = 0.15 + rnd() * 0.45;
        b.box(x, BENCH_Y - 0.004, zz, x + l, BENCH_Y + 0.008, zz + 0.035, col(0x6e4a2c, 0.05));
      }
      for (const [x, zz] of [[-1.2, -1.9], [3.4, 0.1], [-4.5, 2.3], [5.9, 2.5]]) b.box(x, BENCH_Y - 0.004, zz, x + 0.22, BENCH_Y + 0.008, zz + 0.18, col(0x5a3a22, 0.03));
      // a mallet and some nails on the right front corner
      b.box(4.3, BENCH_Y, 3.1, 5.6, BENCH_Y + 0.16, 3.28, 'plank');
      b.box(5.2, BENCH_Y, 2.9, 5.8, BENCH_Y + 0.55, 3.5, 'plank_dark');
      for (let n = 0; n < 6; n++) b.box(6.2 + n * 0.12, BENCH_Y, 3.0 + (n % 2) * 0.1, 6.28 + n * 0.12, BENCH_Y + 0.05, 3.3 + (n % 2) * 0.1, 'iron');
    }),
  );
  const blobTex = makeTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(20,10,4,0.55)');
    gr.addColorStop(0.6, 'rgba(20,10,4,0.28)');
    gr.addColorStop(1, 'rgba(20,10,4,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  const mallet = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: 0.5, depthWrite: false }));
  disposables.push(mallet.geometry, mallet.material);
  mallet.rotation.x = -Math.PI / 2;
  mallet.position.set(5.1, BENCH_Y + 0.006, 3.2);
  mallet.renderOrder = 1;
  room.add(mallet);

  // ------------------------------------------------------------------ Bossy and the steps
  const bossy = createStageBossy({ parent: room, materials, tweens, pools, reduced: isReduced });
  const kit = createKit({ materials, tweens, reduced: isReduced, pools });
  const stepRoot = new THREE.Group();
  stepRoot.name = 'step';
  scene.add(stepRoot);
  let step = null;
  let stepScope = null;
  let stepGroup = null;
  let carryState = {};
  let showTicket = 0;
  let introDone = false;
  let fontsReady = null;
  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => fn());

  // ------------------------------------------------------------------ the camera
  let W = 1;
  let H = 1;
  let pr = 1;
  const corner = new THREE.Vector3();
  const ZERO = new THREE.Vector3();
  // The focus box projected to pixels with the current camera (no view offset)
  const projectBox = (boxes) => {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const box of boxes) {
      for (let i = 0; i < 8; i++) {
        corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
        const px = ((corner.x + 1) / 2) * W;
        const py = ((1 - corner.y) / 2) * H;
        x0 = Math.min(x0, px);
        x1 = Math.max(x1, px);
        y0 = Math.min(y0, py);
        y1 = Math.max(y1, py);
      }
    }
    return { x0, y0, x1, y1 };
  };
  const fit = { dist: DIST_MIN, shiftX: 0, shiftY: 0 };
  const setDist = (d) => {
    camera.position.set(TARGET.x, TARGET.y + d * Math.sin(ELEV), TARGET.z + d * Math.cos(ELEV));
    camera.lookAt(TARGET);
    camera.updateMatrixWorld();
  };
  function fitCamera() {
    camera.aspect = W / H;
    camera.clearViewOffset();
    const availW = W - PAPER - MARGIN.left - MARGIN.right;
    const availH = H - MARGIN.top - MARGIN.bottom;
    const fits = (d) => {
      setDist(d);
      camera.updateProjectionMatrix();
      const b = projectBox(FOCUS);
      return b.x1 - b.x0 <= availW && b.y1 - b.y0 <= availH;
    };
    let d = DIST_MIN;
    if (!fits(d)) {
      let lo = DIST_MIN;
      let hi = 60;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) hi = mid;
        else lo = mid;
      }
      d = hi;
    }
    setDist(d);
    camera.updateProjectionMatrix();
    // the smallest shift that puts the focus box inside the free area (none at 1440 x 900: the approved framing)
    const b = projectBox(FOCUS);
    const slide = (lo, hi, a, z) => (a < lo ? lo - a : z > hi ? hi - z : 0);
    fit.dist = d;
    fit.shiftX = slide(PAPER + MARGIN.left, W - MARGIN.right, b.x0, b.x1);
    fit.shiftY = slide(MARGIN.top, H - MARGIN.bottom, b.y0, b.y1);
    camera.setViewOffset(W, H, -fit.shiftX, -fit.shiftY, W, H);
    camera.updateMatrixWorld();
    onRay(1.1, 3.7, 55, rayPoint);
    far.position.copy(rayPoint);
    onRay(0.4, 2.2, 75, rayPoint);
    clouds.position.copy(rayPoint);
    clouds.position.x -= 3;
  }
  function resize() {
    const rect = canvas.getBoundingClientRect();
    W = Math.max(1, Math.round(rect.width || canvas.clientWidth || window.innerWidth));
    H = Math.max(1, Math.round(rect.height || canvas.clientHeight || window.innerHeight));
    pr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(pr);
    renderer.setSize(W, H, false);
    fitCamera();
    dirty = 3;
    emit();
  }

  // ------------------------------------------------------------------ spots: the clickable boxes as canvas pixels
  const tmp = new THREE.Vector3();
  const rectOf = (box) => {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    const g = stepGroup ? stepGroup.position : ZERO;
    for (let i = 0; i < 8; i++) {
      tmp.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).add(g).project(camera);
      const px = ((tmp.x + 1) / 2) * W;
      const py = ((1 - tmp.y) / 2) * H;
      x0 = Math.min(x0, px);
      x1 = Math.max(x1, px);
      y0 = Math.min(y0, py);
      y1 = Math.max(y1, py);
    }
    x0 = Math.max(0, x0);
    y0 = Math.max(0, y0);
    x1 = Math.min(W, x1);
    y1 = Math.min(H, y1);
    return { x: Math.round(x0), y: Math.round(y0), w: Math.max(0, Math.round(x1 - x0)), h: Math.max(0, Math.round(y1 - y0)) };
  };
  function spots() {
    if (!step) return [];
    camera.updateMatrixWorld();
    const out = [];
    for (const s of step.spots()) {
      const r = rectOf(s.box);
      if (r.w > 2 && r.h > 2) out.push({ id: s.id, label: s.label, ...r });
    }
    return out;
  }
  let lastSig = '';
  const signature = () => spots().map((s) => `${s.id}:${s.x},${s.y},${s.w},${s.h}`).join('|');

  // ------------------------------------------------------------------ steps
  function disposeStep() {
    if (!step && !stepScope) return;
    try {
      step?.dispose();
    } finally {
      carryState = { ...carryState, ...(step?.carry?.() || {}) };
      stepScope?.dispose();
      stepGroup?.removeFromParent();
      step = stepScope = stepGroup = null;
      bossy.idle();
    }
  }
  async function show(stepId, carry = {}) {
    if (!/^[a-z0-9-]+$/.test(String(stepId))) throw new Error(`basics stage: bad step id "${stepId}"`);
    const ticket = ++showTicket;
    fontsReady ||= Promise.all(FONTS.map((f) => document.fonts.load(f)));
    const [mod] = await Promise.all([import(`./steps/${stepId}.mjs`), fontsReady]);
    if (ticket !== showTicket) return;
    disposeStep();
    introDone = false;
    carryState = { ...carry };
    stepGroup = new THREE.Group();
    stepGroup.name = `step:${stepId}`;
    stepRoot.add(stepGroup);
    stepScope = kit.scope(stepGroup);
    let seed = 2166136261;
    for (const ch of String(stepId)) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
    const ctx = {
      group: stepGroup,
      kit: stepScope,
      bossy,
      reduced,
      carry: carryState,
      rng: mulberry32(seed >>> 0),
      step: words?.steps?.find((s) => s.id === stepId) ?? null,
      words,
      stepId,
    };
    Object.defineProperty(ctx, 'reduced', { get: () => reduced, enumerable: true });
    step = mod.createStep(ctx);
    bossy.idle();
    // When the intro ends, the screen is told at once: with reduced motion the intro is over before a frame has run, and an idle loop
    // would never notice that the step's clickable things have appeared.
    Promise.resolve(step.enter()).then(
      () => {
        if (ticket !== showTicket) return;
        introDone = true;
        dirty = 3;
        emit();
      },
      (e) => setTimeout(() => { throw e; }),
    );
    dirty = 3;
    emit();
  }
  function act(spotId, data) {
    if (!step) throw new Error('basics stage: act() before a step is shown');
    const out = step.act(spotId, data);
    dirty = 3;
    emit();
    return out;
  }

  // ------------------------------------------------------------------ the loop
  let t = 0;
  let last = 0;
  let acc = 0;
  let dirty = 3;
  let raf = 0;
  let sigClock = 0;
  const busy = () => tweens.items.length > 0 || !!step?.busy?.();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dtReal = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    if (document.hidden) return;
    const active = busy();
    if (reduced && !active && dirty <= 0) return;
    // ambient (nothing moving but the dust and Bossy's bob): 30 fps
    acc += dtReal;
    if (!active && !reduced && dirty <= 0 && acc < 1 / 30) return;
    const dt = Math.min(0.05, acc);
    acc = 0;
    t += dt;
    tweens.update(dt);
    kit.update(dt, t);
    step?.update(dt, t);
    bossy.update(dt, t);
    materials.shared.uTime.value = t;
    for (const p of Object.values(pools)) p.update?.(dt);
    if (!reduced) {
      rays.material.opacity = 0.16 * (0.85 + 0.15 * Math.sin(t * 0.7));
      moveDust(t);
    }
    renderer.render(scene, camera);
    if (dirty > 0) dirty--;
    sigClock += dt;
    if (sigClock > 0.1 && (active || dirty > 0)) {
      sigClock = 0;
      const sig = signature();
      if (sig !== lastSig) {
        lastSig = sig;
        emit();
      }
    }
  }
  const onLost = (e) => e.preventDefault();
  const onRestored = () => (dirty = 3);
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => resize()) : null;
  ro?.observe(canvas);
  moveDust(0);
  bossy.idle();
  resize();
  raf = requestAnimationFrame(frame);

  return {
    show,
    act,
    spots,
    code: () => step?.code?.() ?? null,
    /** True once the shown step's intro has ended: from then on the step takes the player's clicks and keys. */
    ready: () => introDone,
    carry: () => ({ ...carryState, ...(step?.carry?.() || {}) }),
    setReduced(b) {
      reduced = !!b;
      dirty = 3;
    },
    resize,
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /** For tests and the proof pack: what the renderer drew last. */
    stats: () => {
      let meshes = 0;
      let casters = 0;
      scene.traverseVisible((o) => {
        if (!o.isMesh && !o.isPoints) return;
        meshes++;
        if (o.castShadow) casters++;
      });
      return { calls: renderer.info.render.calls, meshes, casters, triangles: renderer.info.render.triangles, dist: fit.dist, shiftX: fit.shiftX, shiftY: fit.shiftY, width: W, height: H };
    },
    dispose() {
      cancelAnimationFrame(raf);
      showTicket++;
      ro?.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      disposeStep();
      bossy.dispose();
      kit.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose?.();
      });
      disposables.forEach((d) => d.dispose());
      Object.values(pools).forEach((p) => p.clear?.());
      materials.block.dispose();
      materials.glass.dispose();
      materials.bit.dispose();
      materials.water.dispose();
      renderer.dispose();
      listeners.clear();
    },
  };
}
