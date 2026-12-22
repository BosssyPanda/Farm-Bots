// Ported from the founder-approved look sample (look-samples commit 012bd1c, blocky/islands/lighthouse/skyLife.js). Changes: D0, D27. To re-sync: copy the file again and re-apply the named changes.
// Signal Lighthouse: the things in the open sky around the island that are not blocks of the island: the beam, the three ships in the
// cloud sea that blink back at it, the circling gull flock, and the lamp glows. Metres; the scene origin is the island centre.
//
//   createBeam({ scene, model, at, tilt, phase, period })   model = a { parts: { beam } } parts model from the landmark file
//   createShips({ scene, materials, beam })                 3 ships at the brief's spots, y -34 m
//   createFlock({ scene, count })                           9 gulls banking round the island
//   partsGroup(model, materials, only)                      the movable parts of a model as groups at their pivots, one merged mesh each

import * as THREE from 'three';
import { GeoBuilder } from '../../voxels.mjs';
import { srgb } from '../../shared/fx.mjs';

const TAU = Math.PI * 2;

// ------------------------------------------------------------------------------------------------ parts of a model
export function partsGroup(model, materials, only, origin = [0, 0, 0]) {
  const root = new THREE.Group();
  root.position.set(origin[0], origin[1], origin[2]);
  const out = { root };
  for (const [name, part] of Object.entries(model.parts)) {
    if (only && !only.includes(name)) continue;
    const g = new THREE.Group();
    g.position.set(part.pivot[0], part.pivot[1], part.pivot[2]);
    const b = new GeoBuilder();
    for (const [x0, y0, z0, x1, y1, z1, colour, emissive] of part.boxes) b.box(x0, y0, z0, x1, y1, z1, colour, emissive ? { emissive: 1, warm: 1 } : {});
    if (b.count) {
      const m = new THREE.Mesh(b.build(), materials.block);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    }
    root.add(g);
    out[name] = g;
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ the beam
// A merged additive mesh of the model's boxes (every face, no normals). The group turns once per `period` seconds; `yaw(t)` is its azimuth.
export function createBeam({ scene, model, at, tilt = 7, phase = 0, period = 8 }) {
  const pos = [];
  const col = [];
  const maxZ = Math.max(...model.parts.beam.boxes.map((b) => b[5]));
  const idx = [];
  let n = 0;
  for (const [x0, y0, z0, x1, y1, z1] of model.parts.beam.boxes) {
    const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    // bright for the first 30 percent, then a smooth fade to nothing at the tip
    for (const p of v) { pos.push(p[0], p[1], p[2]); const t = Math.min(1, Math.max(0, p[2]) / maxZ); const u = Math.min(1, Math.max(0, (t - 0.3) / 0.7)); const f = 1 - u * u * (3 - 2 * u); col.push(f, f * 0.93, f * 0.72); }
    for (const f of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]]) idx.push(n + f[0], n + f[1], n + f[2], n + f[0], n + f[2], n + f[3]);
    n += 8;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, color: srgb(0xfff0b8), transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.userData.noPick = true;
  mesh.rotation.x = (tilt * Math.PI) / 180;
  // the bright core: the same cone at half the width, brighter, so the shaft has a hot centre and a soft outer layer
  const coreMat = mat.clone();
  coreMat.opacity = 0.5;
  const core = new THREE.Mesh(geo, coreMat);
  core.frustumCulled = false;
  core.renderOrder = 7;
  core.userData.noPick = true;
  core.scale.set(0.5, 0.5, 1);
  core.rotation.x = mesh.rotation.x;
  const group = new THREE.Group();
  group.position.set(at.x, at.y, at.z);
  group.rotation.order = 'YXZ';
  group.add(mesh);
  group.add(core);
  scene.add(group);
  const api = {
    group,
    mat,
    coreMat,
    base: 0.2,
    yaw: phase,
    period,
    setYaw(a) { api.yaw = a; group.rotation.y = a; },
    update(t) { api.setYaw(phase + (t / period) * TAU); },
  };
  api.setYaw(phase);
  return api;
}

// ------------------------------------------------------------------------------------------------ ships in the cloud sea
const SHIPS = [
  { x: -26, z: 40, yaw: 0.6, hull: 'lh_navy', sail: 'cloth', trim: 'brass' },
  { x: 6, z: 46, yaw: -0.4, hull: 'barn_red', sail: 'cloth_red', trim: 'cream' },
  { x: 54, z: -18, y: -22, yaw: 2.4, hull: 'plank_dark', sail: 'cloth_blue', trim: 'brass' },
];
const SHIP_Y = -34;

function shipBoxes(s) {
  const b = [];
  const box = (x0, y0, z0, x1, y1, z1, c, e) => b.push([x0, y0, z0, x1, y1, z1, c, e]);
  // hull: three stepped courses, the bow (+z) pointed and lifted, the stern square with a cabin
  box(-0.8, 0, -3.0, 0.8, 0.5, 3.0, s.hull);
  box(-1.2, 0.5, -3.4, 1.2, 1.0, 3.6, s.hull);
  box(-1.35, 1.0, -3.6, 1.35, 1.5, 3.8, s.hull);
  box(-0.9, 1.0, 3.8, 0.9, 1.6, 4.4, s.hull);
  box(-0.45, 1.3, 4.4, 0.45, 1.9, 5.0, s.hull);
  box(-1.4, 1.5, -3.6, 1.4, 1.6, 3.8, s.trim); // gunwale line
  box(-1.15, 1.5, -3.4, 1.15, 1.55, 3.6, 'plank'); // deck
  // the stern cabin with two lit windows
  box(-1.1, 1.55, -3.5, 1.1, 2.7, -1.5, 'plank_dark');
  box(-1.25, 2.7, -3.7, 1.25, 2.9, -1.3, 'roof_slate');
  box(-1.12, 1.95, -2.9, -1.0, 2.4, -2.3, 'window', 1);
  box(1.0, 1.95, -2.9, 1.12, 2.4, -2.3, 'window', 1);
  box(-0.4, 1.95, -3.52, 0.4, 2.4, -3.5, 'window', 1);
  // masts and spars
  box(-0.1, 1.5, -0.4, 0.1, 7.2, -0.2, 'timber');
  box(-0.1, 1.5, 2.2, 0.1, 5.6, 2.4, 'timber');
  box(-1.7, 3.0, -0.4, 1.7, 3.12, -0.2, 'timber');
  box(-1.3, 5.2, -0.4, 1.3, 5.32, -0.2, 'timber');
  box(-1.1, 3.0, 2.2, 1.1, 3.1, 2.4, 'timber');
  // sails: cloth 0.1 thick, set a little aft of the yards
  box(-1.6, 3.12, -0.35, 1.6, 5.2, -0.25, s.sail);
  box(-1.2, 5.32, -0.35, 1.2, 6.8, -0.25, s.sail);
  box(-1.0, 3.1, 2.25, 1.0, 5.0, 2.35, s.sail);
  box(-0.05, 1.7, 4.4, 0.05, 3.4, 5.0, 'cloth'); // jib: a thin triangle read as a plank
  // masthead lamp and a pennant
  box(-0.15, 7.2, -0.35, 0.15, 7.55, -0.05, 'beacon', 1);
  box(-0.04, 7.55, -0.3, 0.04, 7.7, -0.1, 'brass');
  box(0.1, 7.0, -0.3, 0.7, 7.2, -0.28, 'signal_red');
  return b;
}

export function createShips({ scene, materials, beam, origin }) {
  const root = new THREE.Group();
  root.name = 'ships';
  scene.add(root);
  const glowTex = (() => {
    const size = 48;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const r = Math.hypot((x + 0.5) / size - 0.5, (y + 0.5) / size - 0.5) * 2;
        data.set([255, 255, 255, Math.round(Math.pow(Math.max(0, 1 - r), 2.2) * 255)], (y * size + x) * 4);
      }
    const t = new THREE.DataTexture(data, size, size);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  })();
  const ships = SHIPS.map((spec, i) => {
    const b = new GeoBuilder();
    for (const [x0, y0, z0, x1, y1, z1, c, e] of shipBoxes(spec)) b.box(x0, y0, z0, x1, y1, z1, c, e ? { emissive: 1, warm: 1 } : {});
    const mesh = new THREE.Mesh(b.build(), materials.block);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    const hull = new THREE.Group();
    hull.add(mesh);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd98a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.4 }));
    glow.position.set(0, 7.4, -0.2);
    glow.scale.setScalar(3.2);
    glow.renderOrder = 5;
    glow.userData.noPick = true;
    hull.add(glow);
    const g = new THREE.Group();
    g.add(hull);
    g.position.set(spec.x, spec.y ?? SHIP_Y, spec.z);
    root.add(g);
    // D27: `offset` is how many metres the ship has sailed toward the island (the win's flourish raises it)
    return { g, hull, glow, spec, home: { x: spec.x, z: spec.z }, phase: i * 2.3, blink: 0, last: 0, offset: 0 };
  });
  const api = {
    root,
    ships,
    update(t, dt) {
      const yawBeam = beam ? beam.yaw : 0;
      ships.forEach((s, i) => {
        // a slow loop of 10 m radius at 0.8 m/s: the heading follows the circle, so nothing ever pops
        const w = 0.8 / 10;
        const a = s.phase + t * w;
        const homeLen = Math.hypot(s.home.x, s.home.z) || 1;
        s.g.position.x = s.home.x + Math.cos(a) * 10 - Math.cos(s.phase) * 10 - (s.home.x / homeLen) * s.offset;
        s.g.position.z = s.home.z + Math.sin(a) * 10 - Math.sin(s.phase) * 10 - (s.home.z / homeLen) * s.offset;
        s.g.rotation.y = s.spec.yaw + a + Math.PI / 2 + Math.PI;
        s.hull.position.y = Math.sin(t * 0.9 + s.phase) * 0.18;
        s.hull.rotation.z = Math.sin(t * 0.7 + s.phase * 2) * 0.03;
        s.hull.rotation.x = Math.sin(t * 0.8 + s.phase) * 0.025;
        // blink back when the beam passes the ship's bearing from the tower
        if (beam) {
          const dx = s.g.position.x - origin.x;
          const dz = s.g.position.z - origin.z;
          const bearing = Math.atan2(dx, dz);
          let d = ((yawBeam - bearing + Math.PI * 3) % TAU) - Math.PI;
          if (Math.abs(d) < 0.13) s.blink = 1;
        }
        s.blink = Math.max(0, s.blink - (dt || 0.016) * 1.4);
        s.glow.material.opacity = 0.35 + 0.65 * s.blink;
        s.glow.scale.setScalar(3.0 + 3.2 * s.blink);
      });
    },
  };
  return api;
}

// ------------------------------------------------------------------------------------------------ the gull flock
// D27: `api.lift` (0 to 1) sends the flock up and faster: the win's gulls take off.
export function createFlock({ scene, count = 9, centre = { x: 0, z: 0 } }) {
  const body = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x161616 });
  const n = count * 4; // body, head, two wings
  const mesh = new THREE.InstancedMesh(body, mat, n);
  mesh.frustumCulled = false;
  mesh.userData.noPick = true;
  mesh.castShadow = false;
  const col = new THREE.Color();
  for (let i = 0; i < count; i++) {
    mesh.setColorAt(i * 4, col.set(0xf4f1ea));
    mesh.setColorAt(i * 4 + 1, col.set(0xf4f1ea));
    mesh.setColorAt(i * 4 + 2, col.set(0xe9e6df));
    mesh.setColorAt(i * 4 + 3, col.set(0xe9e6df));
  }
  scene.add(mesh);
  const gulls = Array.from({ length: count }, (_, i) => ({
    r: 18 + (i % 5) * 2 + (i > 4 ? 1.5 : 0), a0: (i / count) * TAU, speed: 0.07 + (i % 3) * 0.012, y: 9 + (i % 4) * 2.4, flap: i * 1.7,
  }));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const put = (k, x, y, z, sx, sy, sz, rx, ry, rz) => {
    e.set(rx, ry, rz, 'YXZ');
    q.setFromEuler(e);
    m.compose(p.set(x, y, z), q, s.set(sx, sy, sz));
    mesh.setMatrixAt(k, m);
  };
  let lastT = 0;
  let spin = 0;
  const api = {
    mesh,
    lift: 0,
    update(t) {
      spin += Math.max(0, Math.min(0.25, t - lastT)) * (1 + api.lift * 1.5);
      lastT = t;
      gulls.forEach((g, i) => {
        const a = g.a0 + spin * g.speed;
        const x = centre.x + Math.cos(a) * g.r;
        const z = centre.z + Math.sin(a) * g.r * 0.85;
        const y = g.y + Math.sin(t * 0.5 + g.flap) * 0.8 + api.lift * (6 + (i % 3) * 3);
        const yaw = Math.atan2(-Math.sin(a) * g.r, Math.cos(a) * g.r * 0.85); // heading along the circle
        const heading = Math.atan2(-Math.sin(a) * g.speed * g.r, Math.cos(a) * g.speed * g.r * 0.85); // dx, dz of motion
        const bank = 0.35;
        const flap = Math.sin(t * 5.5 + g.flap) * 0.5;
        const cx = Math.sin(heading), cz = Math.cos(heading); // forward vector (x, z)
        const rx = cz, rz = -cx; // right vector
        const B = (k, ox, oy, oz, sx, sy, sz, rr) => put(k, x + cx * oz + rx * ox, y + oy, z + cz * oz + rz * ox, sx, sy, sz, 0, heading, rr);
        void yaw;
        B(i * 4, 0, 0, 0, 0.32, 0.26, 0.95, bank * 0.5);
        B(i * 4 + 1, 0, 0.1, 0.55, 0.2, 0.2, 0.28, 0);
        B(i * 4 + 2, -0.7, flap * 0.5, 0, 1.15, 0.07, 0.42, bank + flap * 0.8);
        B(i * 4 + 3, 0.7, flap * 0.5, 0, 1.15, 0.07, 0.42, bank - flap * 0.8);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
  return api;
}
