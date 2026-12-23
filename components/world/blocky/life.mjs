// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, blocky/life.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Everything on Home Farm that moves by itself: windmill sails, water wheel, waterfall and mist,
// chimney smoke, petals, birds, hens, lantern glows, fireflies, sun motes, rain and the rainbow.
// `land` is the island group (block units, scaled to metres); everything else here is in metres.

import * as THREE from 'three';
import { GeoBuilder } from './voxels.mjs';
import { mulberry32, clamp, lerp, smoothstep, ease } from './shared/util.mjs';
import { srgb } from './shared/fx.mjs';

const BLOCK = 0.5;

export function createLife({ scene, land, materials, island, parts, pools, tweens, audio, seed = 4242 }) {
  const rnd = mulberry32(seed);
  const A = island.kit.anchors;
  const m = (p) => new THREE.Vector3(p[0] * BLOCK, p[1] * BLOCK, p[2] * BLOCK);
  const root = new THREE.Group();
  root.name = 'life';
  scene.add(root);
  const blockMesh = (builder, material = materials.block) => {
    const mesh = new THREE.Mesh(builder.build(), material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // ------------------------------------------------------------ windmill sails (block units, inside the land group)
  const sails = new THREE.Group();
  sails.position.set(A.hub[0], A.hub[1], A.hub[2]);
  {
    const b = new GeoBuilder();
    const arm = parts.sailArm();
    for (let k = 0; k < 4; k++) for (const [x0, y0, z0, x1, y1, z1, color] of arm) b.boxRotZ(x0, y0, z0, x1, y1, z1, color, (k * Math.PI) / 2);
    b.cbox(0, 0, 0, 1.8, 1.8, 1.0, 'timber');
    b.cbox(0, 0, 0.6, 1.0, 1.0, 0.4, 'cream');
    sails.add(blockMesh(b));
  }
  land.add(sails);
  let sailBoost = 1;
  let lastQuarter = 0;

  // ------------------------------------------------------------ water wheel
  const wheel = new THREE.Group();
  wheel.position.set(A.wheel[0], A.wheel[1], A.wheel[2]);
  {
    const b = new GeoBuilder();
    const seg = parts.wheelSegment();
    for (let k = 0; k < 8; k++) for (const [x0, y0, z0, x1, y1, z1, color] of seg) b.boxRotZ(x0, y0, z0, x1, y1, z1, color, (k * Math.PI) / 4);
    wheel.add(blockMesh(b));
  }
  land.add(wheel);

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

  // ------------------------------------------------------------ smoke, petals
  const chimney = m(A.chimney);
  const blossoms = island.petals.map(m);
  let smokeClock = 0;
  let petalClock = 0;
  const smokeColor = srgb(0xe9e2d6);
  const mistColor = srgb(0xffffff);
  const petalColors = [srgb(0xf4b6c8), srgb(0xfad0dc), srgb(0xe88fae)];

  // ------------------------------------------------------------ birds (9)
  const BIRDS = 9;
  const birdMat = new THREE.MeshLambertMaterial({ color: 0x2f2a2e });
  const birdBody = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.2, 0.24), birdMat, BIRDS);
  const wingGeo = new THREE.BoxGeometry(0.34, 0.05, 0.6);
  wingGeo.translate(0, 0, 0.3);
  const birdWingL = new THREE.InstancedMesh(wingGeo, birdMat, BIRDS);
  const birdWingR = new THREE.InstancedMesh(wingGeo, birdMat, BIRDS);
  for (const mesh of [birdBody, birdWingL, birdWingR]) {
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.userData.noPick = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(mesh);
  }
  const birds = [];
  for (let i = 0; i < BIRDS; i++) {
    birds.push({ radius: 18 + rnd() * 8 + (i % 3) * 1.5, height: 13 + rnd() * 8, phase: (i / BIRDS) * 0.9 + rnd() * 0.25, speed: 0.085 + rnd() * 0.02, flap: rnd() * 6, wobble: rnd() * 6 });
  }
  const _bm = new THREE.Matrix4();
  const _wm = new THREE.Matrix4();
  const _rot = new THREE.Matrix4();
  const _bp = new THREE.Vector3();
  const _bq = new THREE.Quaternion();
  const _be = new THREE.Euler();
  const _bs = new THREE.Vector3();
  let scatter = 0;

  // ------------------------------------------------------------ hens (4), in the coop's run
  const hens = [];
  const yard = island.coop.yard.map((v) => v * BLOCK);
  {
    const body = new GeoBuilder();
    body.cbox(0, 0.36, 0, 0.36, 0.34, 0.5, 'white');
    body.cbox(0, 0.56, -0.26, 0.12, 0.3, 0.12, 'white');
    body.cbox(-0.19, 0.38, 0.02, 0.05, 0.2, 0.3, 'cloth');
    body.cbox(0.19, 0.38, 0.02, 0.05, 0.2, 0.3, 'cloth');
    body.cbox(-0.08, 0.1, 0.02, 0.05, 0.2, 0.05, 'flower_yellow');
    body.cbox(0.08, 0.1, 0.02, 0.05, 0.2, 0.05, 'flower_yellow');
    const head = new GeoBuilder();
    head.cbox(0, 0.1, 0.04, 0.2, 0.24, 0.2, 'white');
    head.cbox(0, 0.25, 0.04, 0.06, 0.1, 0.14, 'cloth_red');
    head.cbox(0, 0.08, 0.18, 0.08, 0.06, 0.1, 'flower_yellow');
    head.cbox(0, -0.01, 0.15, 0.05, 0.08, 0.04, 'cloth_red');
    head.cbox(-0.105, 0.14, 0.08, 0.02, 0.05, 0.05, 'ink');
    head.cbox(0.105, 0.14, 0.08, 0.02, 0.05, 0.05, 'ink');
    const bodyGeo = body.build();
    const headGeo = head.build();
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const b = new THREE.Mesh(bodyGeo, materials.block);
      const h = new THREE.Mesh(headGeo, materials.block);
      b.castShadow = h.castShadow = true;
      b.receiveShadow = h.receiveShadow = true;
      const neck = new THREE.Group();
      neck.position.set(0, 0.5, 0.2);
      neck.add(h);
      g.add(b, neck);
      g.position.set(lerp(yard[0] + 0.4, yard[2] - 0.4, rnd()), 0, lerp(yard[1] + 0.4, yard[3] - 0.4, rnd()));
      g.rotation.y = rnd() * 6.28;
      root.add(g);
      hens.push({ g, neck, state: 'peck', timer: rnd() * 2, tx: g.position.x, tz: g.position.z, hop: 0, vy: 0, air: 0, peck: rnd() * 3 });
    }
  }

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
  const fireflies = wanderers(60, [-20, 0.4, -14, 20, 3.2, 14], 3.2, srgb(0xd8ff8a, 3.2));
  const motes = wanderers(90, [-10, 0.3, -2, 10, 6, 12], 1.6, srgb(0xffe2a0, 1.2));

  // ------------------------------------------------------------ rain (4,000 streaks) and the rainbow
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
  const rainbowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uAlpha: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uAlpha;
      varying vec2 vUv;
      void main() {
        // Seven flat bands, like a ribbon of blocks.
        float b = floor(vUv.y * 7.0);
        vec3 c = b < 1.0 ? vec3(0.62, 0.42, 0.9) : b < 2.0 ? vec3(0.42, 0.52, 1.0) : b < 3.0 ? vec3(0.38, 0.78, 1.0) :
                 b < 4.0 ? vec3(0.46, 0.92, 0.52) : b < 5.0 ? vec3(1.0, 0.92, 0.42) : b < 6.0 ? vec3(1.0, 0.64, 0.32) : vec3(1.0, 0.4, 0.38);
        float fade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        gl_FragColor = vec4(c * 0.42, uAlpha * fade);
      }
    `,
  });
  const rainbow = new THREE.Mesh(new THREE.RingGeometry(62, 70, 64, 1, 0.12, Math.PI - 0.24), rainbowMat);
  {
    const uv = rainbow.geometry.attributes.uv;
    const pos = rainbow.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      uv.setXY(i, Math.atan2(y, x) / Math.PI, (Math.hypot(x, y) - 62) / 8);
    }
    uv.needsUpdate = true;
  }
  rainbow.position.set(6, -14, -46);
  rainbow.userData.noPick = true;
  rainbow.renderOrder = 4;
  root.add(rainbow);
  let lastRain = 0;

  // ------------------------------------------------------------ update
  const tint = new THREE.Color();
  // A bird that comes near the camera gets smaller and is gone before it can cover the field: whole from BIRD_WHOLE metres on, gone at BIRD_GONE.
  const BIRD_GONE = 15, BIRD_WHOLE = 24;
  const birdSize = (at, eye) => (eye ? Math.max(1e-4, Math.min(1, (at.distanceTo(eye) - BIRD_GONE) / (BIRD_WHOLE - BIRD_GONE))) : 1);

  function update(dt, t, env, bossyPos, eye = null) {
    const w = ((Math.PI * 2) / 10) * sailBoost * (0.55 + env.wind * 0.9);
    sails.rotation.z -= w * dt;
    const quarter = Math.floor(-sails.rotation.z / (Math.PI / 2));
    if (quarter !== lastQuarter) {
      lastQuarter = quarter;
      audio.windmillTick();
    }
    wheel.rotation.z += ((Math.PI * 2) / 8) * dt;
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
    smokeClock += dt;
    if (smokeClock > 0.42) {
      smokeClock = 0;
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

    scatter = Math.max(0, scatter - dt * 0.35);
    for (let i = 0; i < BIRDS; i++) {
      const b = birds[i];
      const a = (b.phase + t * b.speed) * Math.PI * 2;
      const r = b.radius + scatter * 9 + Math.sin(t * 0.3 + b.wobble) * 2;
      const y = b.height + Math.sin(t * 0.5 + b.wobble) * 1.6 + scatter * 4;
      _bp.set(Math.cos(a) * r, y, Math.sin(a) * r - 2);
      _be.set(0, -a + Math.PI, 0.22 + scatter * 0.3, 'YXZ');
      _bq.setFromEuler(_be);
      _bm.compose(_bp, _bq, _bs.setScalar(birdSize(_bp, eye)));
      birdBody.setMatrixAt(i, _bm);
      const glide = Math.sin(t * 0.37 + b.wobble * 2) > 0.72 ? 0.15 : 1;
      const flap = Math.sin(t * 7.5 + b.flap) * 0.75 * glide + 0.1;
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

    for (const h of hens) {
      const g = h.g;
      h.timer -= dt;
      const dxB = g.position.x - bossyPos.x;
      const dzB = g.position.z - bossyPos.z;
      const near = dxB * dxB + dzB * dzB < 2.2 * 2.2 && bossyPos.y < 2.5;
      if (near && h.state !== 'flee') {
        h.state = 'flee';
        h.timer = 1.1;
        const d = Math.hypot(dxB, dzB) || 1;
        h.tx = clamp(g.position.x + (dxB / d) * 3.2, yard[0] + 0.3, yard[2] - 0.3);
        h.tz = clamp(g.position.z + (dzB / d) * 3.2, yard[1] + 0.3, yard[3] - 0.3);
        h.vy = 2.4;
        audio.play('cluck');
      }
      if (h.state === 'peck') {
        h.peck += dt;
        const cyc = h.peck % 2.6;
        h.neck.rotation.x = cyc < 0.9 ? Math.max(0, Math.sin(cyc * Math.PI * 4.4)) * 1.05 : 0;
        if (h.timer <= 0) {
          h.state = 'walk';
          h.timer = 1.5 + rnd() * 2.5;
          h.tx = lerp(yard[0] + 0.3, yard[2] - 0.3, rnd());
          h.tz = lerp(yard[1] + 0.3, yard[3] - 0.3, rnd());
        }
      } else {
        const speed = h.state === 'flee' ? 2.6 : 0.85;
        const dx = h.tx - g.position.x;
        const dz = h.tz - g.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.08) {
          g.position.x += (dx / d) * Math.min(d, speed * dt);
          g.position.z += (dz / d) * Math.min(d, speed * dt);
          const want = Math.atan2(dx, dz);
          const diff = ((want - g.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          g.rotation.y += diff * Math.min(1, dt * 10);
          h.hop += dt * (h.state === 'flee' ? 22 : 11);
        }
        h.neck.rotation.x = Math.sin(h.hop) * 0.18;
        if (d <= 0.08 || h.timer <= 0) {
          h.state = 'peck';
          h.timer = 1.5 + rnd() * 3.5;
        }
      }
      if (h.vy !== 0 || h.air > 0) {
        h.air += h.vy * dt;
        h.vy -= 9.5 * dt;
        if (h.air <= 0) {
          h.air = 0;
          h.vy = 0;
        }
      }
      g.position.y = h.air + Math.abs(Math.sin(h.hop)) * (h.state === 'peck' ? 0 : 0.04);
    }

    const lamp = smoothstep(0.1, 0.7, env.night) + clamp(env.lamps * 0.25, 0, 0.3);
    for (const g of glows) g.mat.opacity = clamp(lamp, 0, 1) * (0.5 + 0.08 * Math.sin(t * 5.3 + g.seed) + 0.05 * Math.sin(t * 11.7 + g.seed * 3.1));
    fireflies.uniforms.uTime.value = t;
    fireflies.uniforms.uAlpha.value = smoothstep(0.45, 0.95, env.night) * (1 - env.rain);
    motes.uniforms.uTime.value = t;
    motes.uniforms.uAlpha.value = (1 - smoothstep(0.2, 0.6, env.night)) * 0.5 * (1 - env.rain);

    rainMat.uniforms.uTime.value = t;
    rainMat.uniforms.uAlpha.value = env.rain;
    if (lastRain > 0.6 && env.rain < lastRain && env.rain < 0.6 && env.night < 0.4 && rainbowMat.uniforms.uAlpha.value < 0.01 && !rainbow.userData.busy) {
      rainbow.userData.busy = true;
      tweens.to(rainbowMat.uniforms.uAlpha, { value: 1 }, { duration: 2.5, ease: ease.inOutSine });
      tweens.to(rainbowMat.uniforms.uAlpha, { value: 0 }, { duration: 4, delay: 11, ease: ease.inOutSine, onDone: () => (rainbow.userData.busy = false) });
    }
    lastRain = env.rain;
  }

  return {
    root,
    update,
    addFall,
    fallPoint: new THREE.Vector3(fall.x, -8, fall.z),
    celebrate() {
      const o = { v: sailBoost };
      tweens.to(o, { v: 3 }, { duration: 0.6, ease: ease.outCubic, onUpdate: () => (sailBoost = o.v) });
      tweens.to(o, { v: 1 }, { duration: 1.4, delay: 4, ease: ease.inOutSine, onUpdate: () => (sailBoost = o.v) });
      hens.forEach((h, i) => {
        tweens.to({ k: 0 }, { k: 1 }, { duration: 0.01, delay: 0.25 + i * 0.12, onDone: () => { h.vy = 3.4; audio.play('cluck'); } });
        tweens.to({ k: 0 }, { k: 1 }, { duration: 0.01, delay: 1.2 + i * 0.1, onDone: () => { h.vy = 2.8; } });
      });
      scatter = 1;
    },
    startle() {
      scatter = Math.max(scatter, 0.6);
    },
    counts: { birds: BIRDS, hens: hens.length, glows: glows.length, fireflies: 60, rain: RAIN },
  };
}
