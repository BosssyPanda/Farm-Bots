// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, blocky/sky.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Sky for the blocky sample: gradient dome, a square sun and moon, stars, and drifting block clouds:
// separate chunky cumulus shapes at three depths under the island and tall ones on the horizon,
// with open sky between them (founder ruling: "Chunky separate clouds").

import * as THREE from 'three';
import { mulberry32 } from './shared/util.mjs';

export function createSky(scene, seed = 77, opts = {}) {
  const rnd = mulberry32(seed);
  const group = new THREE.Group();
  group.name = 'sky';
  scene.add(group);

  // ------------------------------------------------------------ dome
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uMid: { value: new THREE.Color() },
      uDeep: { value: new THREE.Color() },
      uGlow: { value: new THREE.Color() },
      uBelow: { value: new THREE.Color() },
      uDisc: { value: new THREE.Vector3(0, 1, 0) },
      uGlowPower: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uMid;
      uniform vec3 uDeep;
      uniform vec3 uGlow;
      uniform vec3 uBelow;
      uniform vec3 uDisc;
      uniform float uGlowPower;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -1.0, 1.0);
        // Horizon colour, a band of the mid colour above it, then the zenith colour.
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.1, h));
        col = mix(col, uTop, pow(smoothstep(0.05, 0.52, h), 0.8));
        // Below the horizon the sky settles into the haze colour, then deepens straight down.
        col = mix(col, uBelow, smoothstep(0.035, -0.045, h));
        col = mix(col, uDeep, smoothstep(-0.12, -0.85, h));
        float a = max(dot(d, normalize(uDisc)), 0.0);
        col += uGlow * (pow(a, 6.0) * 0.38 + pow(a, 48.0) * 0.9) * uGlowPower;
        // A warm band hugging the horizon on the sun's side.
        col += uGlow * pow(a, 2.0) * exp(-abs(h) * 9.0) * 0.22 * uGlowPower;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), domeMat);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  dome.userData.noPick = true;
  group.add(dome);

  // ------------------------------------------------------------ square sun and moon
  const discMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, depthWrite: false });
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), discMat);
  disc.renderOrder = -8;
  disc.userData.noPick = true;
  group.add(disc);

  // The moon's face: an 8 x 8 pattern of pale greys.
  const moonData = new Uint8Array(8 * 8 * 4);
  for (let i = 0; i < 64; i++) {
    const x = i % 8;
    const y = Math.floor(i / 8);
    const crater = (x === 2 && y === 5) || (x === 5 && y === 2) || (x === 5 && y === 5) || (x === 1 && y === 1) || (x === 6 && y === 6 && false);
    const v = crater ? 196 : 232 + Math.floor(rnd() * 20);
    moonData.set([v, v, Math.min(255, v + 8), 255], i * 4);
  }
  const moonTex = new THREE.DataTexture(moonData, 8, 8);
  moonTex.magFilter = THREE.NearestFilter;
  moonTex.minFilter = THREE.NearestFilter;
  moonTex.colorSpace = THREE.SRGBColorSpace;
  moonTex.needsUpdate = true;
  const moonMat = new THREE.MeshBasicMaterial({ map: moonTex, color: 0xffffff, fog: false, depthWrite: false, transparent: true });
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), moonMat);
  moon.renderOrder = -8;
  moon.userData.noPick = true;
  group.add(moon);

  // Soft halo behind the disc.
  const haloSize = 64;
  const haloData = new Uint8Array(haloSize * haloSize * 4);
  for (let y = 0; y < haloSize; y++) {
    for (let x = 0; x < haloSize; x++) {
      const dx = (x + 0.5) / haloSize - 0.5;
      const dy = (y + 0.5) / haloSize - 0.5;
      const r = Math.sqrt(dx * dx + dy * dy) * 2;
      const v = Math.pow(Math.max(0, 1 - r), 2.2);
      haloData.set([255, 255, 255, Math.round(v * 255)], (y * haloSize + x) * 4);
    }
  }
  const haloTex = new THREE.DataTexture(haloData, haloSize, haloSize);
  haloTex.magFilter = THREE.LinearFilter;
  haloTex.minFilter = THREE.LinearFilter;
  haloTex.needsUpdate = true;
  const haloMat = new THREE.SpriteMaterial({ map: haloTex, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true });
  const halo = new THREE.Sprite(haloMat);
  halo.renderOrder = -9;
  halo.userData.noPick = true;
  group.add(halo);

  // ------------------------------------------------------------ stars
  const STAR_COUNT = 1800;
  const starPos = new Float32Array(STAR_COUNT * 3);
  const starSeed = new Float32Array(STAR_COUNT);
  for (let i = 0; i < STAR_COUNT; i++) {
    const u = rnd() * Math.PI * 2;
    const v = 0.03 + rnd() * 0.97;
    const r = Math.sqrt(1 - v * v);
    starPos.set([Math.cos(u) * r * 850, v * 850, Math.sin(u) * r * 850], i * 3);
    starSeed[i] = rnd();
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeed, 1));
  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uScale: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uScale;
      varying float vTw;
      void main() {
        vTw = 0.55 + 0.45 * sin(uTime * (0.8 + aSeed * 2.2) + aSeed * 40.0);
        vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        gl_Position = p.xyww;
        gl_PointSize = (1.4 + aSeed * aSeed * 2.6) * uScale;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uAlpha;
      varying float vTw;
      void main() {
        gl_FragColor = vec4(vec3(1.0, 0.97, 0.9) * 1.6, uAlpha * vTw);
      }
    `,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.renderOrder = -9;
  stars.frustumCulled = false;
  stars.userData.noPick = true;
  group.add(stars);

  // ------------------------------------------------------------ chunky block clouds
  // Every cloud is one cumulus shape built from big cubes: a flat belly, two to four stepped humps.
  // All boxes of a cloud carry the same drift attribute, so a cloud travels and wraps as one piece.
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x000000 });
  const cloudUniforms = { uDrift: { value: 0 } };
  cloudMat.onBeforeCompile = (shader) => {
    shader.uniforms.uDrift = cloudUniforms.uDrift;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uDrift;\nattribute vec2 aCloud;\nvarying float vCloudUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCloudUp = normal.y;')
      .replace(
        '#include <project_vertex>',
        /* glsl */ `
        vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mat4 cloudMatrix = instanceMatrix;
          // aCloud = (centre x of the whole cloud, pace). The wrap is computed from the centre.
          float cx = mod(aCloud.x + uDrift * aCloud.y + 520.0, 1040.0) - 520.0;
          cloudMatrix[3].x += cx - aCloud.x;
          mvPosition = cloudMatrix * mvPosition;
        #endif
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;
        `,
      );
    // Stylised form: tops read brightest, sides a step darker, bellies darkest.
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vCloudUp;')
      .replace('#include <opaque_fragment>', 'outgoingLight *= mix(0.74, 1.12, smoothstep(-0.6, 1.0, vCloudUp));\n#include <opaque_fragment>');
  };
  cloudMat.customProgramCacheKey = () => 'blocky-cloud-3';

  const boxes = []; // [x, y, z, sx, sy, sz, cloudCentreX, pace]
  const placed = []; // { x, y, z, r } of every cloud, for spacing
  let cloudTotal = 0;

  // Columns of one cloud on a w x d grid of cells: each hump is half an ellipsoid; heights are whole cells.
  function cloudCells(w, d, hMax) {
    const humps = [];
    const n = Math.max(2, Math.min(4, Math.round(w / 3.2)));
    for (let i = 0; i < n; i++) {
      const mid = n === 1 ? 0.5 : i / (n - 1);
      const tall = 1 - Math.abs(mid - 0.45 - (rnd() - 0.5) * 0.3) * 0.9;
      humps.push({
        x: (i + 0.5) / n * w - 0.5 + (rnd() - 0.5) * 0.8,
        z: (d - 1) / 2 + (rnd() - 0.5) * d * 0.22,
        rx: (w / n) * (0.72 + rnd() * 0.3),
        rz: d * (0.42 + rnd() * 0.16),
        h: Math.max(1.2, hMax * tall * (0.75 + rnd() * 0.3)),
      });
    }
    const heights = [];
    for (let z = 0; z < d; z++) {
      heights.push([]);
      for (let x = 0; x < w; x++) {
        let h = 0;
        for (const L of humps) {
          const dx = (x - L.x) / L.rx;
          const dz = (z - L.z) / L.rz;
          const q2 = 1 - dx * dx - dz * dz;
          if (q2 > 0) h = Math.max(h, L.h * Math.sqrt(q2));
        }
        heights[z].push(Math.round(h));
      }
    }
    return heights;
  }

  // Adds one cloud centred on (x, y, z); y is the flat underside. unit = cube size in metres.
  function addCloud(x, y, z, w, d, hMax, unit) {
    const heights = cloudCells(w, d, hMax);
    const pace = 0.45 + rnd() * 0.9;
    const x0 = x - (w * unit) / 2;
    const z0 = z - (d * unit) / 2;
    for (let cz = 0; cz < d; cz++) {
      let cx = 0;
      while (cx < w) {
        const h = heights[cz][cx];
        if (h < 1) {
          cx++;
          continue;
        }
        // The belly: cells with a neighbour on all four sides hang one cube lower.
        const inner = (xx) =>
          heights[cz][xx] >= 2 && cz > 0 && cz < d - 1 && xx > 0 && xx < w - 1 && heights[cz - 1][xx] >= 1 && heights[cz + 1][xx] >= 1 && heights[cz][xx - 1] >= 1 && heights[cz][xx + 1] >= 1;
        const low = inner(cx) ? -1 : 0;
        let run = 1;
        while (cx + run < w && heights[cz][cx + run] === h && (inner(cx + run) ? -1 : 0) === low) run++;
        const sy = (h - low) * unit;
        boxes.push([x0 + (cx + run / 2) * unit, y + (low * unit) + sy / 2, z0 + (cz + 0.5) * unit, run * unit, sy, unit, x, pace]);
        cx += run;
      }
    }
    cloudTotal++;
  }

  // Tries to place a cloud with open sky around it; gives up quietly when the spot is taken.
  function tryCloud(x, y, z, w, d, hMax, unit, gap) {
    const r = (Math.max(w, d) * unit) / 2;
    for (const c of placed) {
      if (Math.abs(c.y - y) > 34) continue;
      const dx = c.x - x;
      const dz = c.z - z;
      const reach = c.r + r + gap;
      if (dx * dx + dz * dz < reach * reach) return false;
    }
    placed.push({ x, y, z, r });
    addCloud(x, y, z, w, d, hMax, unit);
    return true;
  }
  const ring = (rMin, rMax) => {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rMin * rMin + rnd() * (rMax * rMax - rMin * rMin));
    return [Math.cos(a) * r, Math.sin(a) * r];
  };

  // One cloud catches the foot of the island's waterfall.
  if (opts.fallAt) tryCloud(opts.fallAt.x + 2, -36, opts.fallAt.z + 3, 7, 5, 2.6, 3.5, 0);

  // Near layer: beside and just under the island, never touching its rock.
  for (let i = 0, made = 0; i < 400 && made < 16; i++) {
    const [x, z] = ring(44, 150);
    if (tryCloud(x, -34 + rnd() * 16, z, 5 + Math.floor(rnd() * 5), 4 + Math.floor(rnd() * 3), 2 + rnd() * 1.6, 3.5, 16)) made++;
  }
  // Middle layer: under everything, wider cubes.
  for (let i = 0, made = 0; i < 500 && made < 26; i++) {
    const [x, z] = ring(0, 290);
    if (tryCloud(x, -78 + rnd() * 22, z, 6 + Math.floor(rnd() * 6), 4 + Math.floor(rnd() * 4), 2.2 + rnd() * 2, 5, 22)) made++;
  }
  // Deep layer: big, far below, softened by the haze.
  for (let i = 0, made = 0; i < 500 && made < 30; i++) {
    const [x, z] = ring(0, 470);
    if (tryCloud(x, -150 + rnd() * 40, z, 7 + Math.floor(rnd() * 6), 5 + Math.floor(rnd() * 4), 2.4 + rnd() * 2.2, 8, 30)) made++;
  }
  // Horizon: tall cumulus at island height and above, far out.
  for (let i = 0, made = 0; i < 500 && made < 22; i++) {
    const [x, z] = ring(190, 450);
    if (tryCloud(x, -8 + rnd() * 96, z, 6 + Math.floor(rnd() * 6), 4 + Math.floor(rnd() * 3), 3 + rnd() * 2.6, 7.5, 34)) made++;
  }
  // Wisps: small two-hump puffs that fill the quiet gaps without closing them.
  for (let i = 0, made = 0; i < 400 && made < 18; i++) {
    const [x, z] = ring(60, 330);
    if (tryCloud(x, -60 + rnd() * 100, z, 3 + Math.floor(rnd() * 2), 2 + Math.floor(rnd() * 2), 1.4, 3.5, 20)) made++;
  }

  const cloudGeo = new THREE.BoxGeometry(1, 1, 1);
  const cloudAttr = new Float32Array(boxes.length * 2);
  const cloudMesh = new THREE.InstancedMesh(cloudGeo, cloudMat, boxes.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  boxes.forEach(([x, y, z, sx, sy, sz, cx, pace], i) => {
    p.set(x, y, z);
    s.set(sx, sy, sz);
    m.compose(p, q, s);
    cloudMesh.setMatrixAt(i, m);
    cloudAttr[i * 2] = cx;
    cloudAttr[i * 2 + 1] = pace;
  });
  cloudGeo.setAttribute('aCloud', new THREE.InstancedBufferAttribute(cloudAttr, 2));
  cloudMesh.instanceMatrix.needsUpdate = true;
  cloudMesh.frustumCulled = false;
  cloudMesh.castShadow = false;
  cloudMesh.receiveShadow = false;
  cloudMesh.userData.noPick = true;
  group.add(cloudMesh);

  // A floor far below the deepest clouds. It carries the deep-sky colour and the fog fades it into the
  // haze with distance, so the view straight down is richer than the view toward the horizon.
  const floorMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1600, 48), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -230;
  floor.userData.noPick = true;
  group.add(floor);

  const _c = new THREE.Color();
  return {
    group,
    cloudCount: boxes.length,
    clouds: cloudTotal,
    apply(env) {
      domeMat.uniforms.uTop.value.copy(env.skyTop);
      domeMat.uniforms.uHorizon.value.copy(env.skyHorizon);
      domeMat.uniforms.uMid.value.copy(env.skyMid);
      domeMat.uniforms.uDeep.value.copy(env.skyDeep);
      domeMat.uniforms.uGlow.value.copy(env.skyGlow);
      domeMat.uniforms.uBelow.value.copy(env.fog);
      domeMat.uniforms.uDisc.value.copy(env.discDir);
      domeMat.uniforms.uGlowPower.value = env.glowPower;
      const far = 760;
      const size = 42;
      disc.position.copy(env.discDir).multiplyScalar(far);
      disc.lookAt(0, 0, 0);
      disc.scale.setScalar(size);
      disc.visible = env.moon < 0.5;
      discMat.color.copy(env.disc).multiplyScalar(env.discPower);
      moon.position.copy(disc.position);
      moon.lookAt(0, 0, 0);
      moon.scale.setScalar(size * 0.8);
      moon.visible = env.moon >= 0.5;
      moonMat.color.copy(env.disc).multiplyScalar(env.discPower);
      halo.position.copy(env.discDir).multiplyScalar(far - 4);
      halo.scale.setScalar(size * 7);
      haloMat.color.copy(env.skyGlow).multiplyScalar(0.55 * env.glowPower);
      starMat.uniforms.uAlpha.value = env.stars;
      cloudMat.color.copy(env.cloud);
      cloudMat.emissive.copy(env.cloudGlow);
      floorMat.color.copy(_c.copy(env.skyDeep));
    },
    update(t, pixelRatio) {
      starMat.uniforms.uTime.value = t;
      starMat.uniforms.uScale.value = pixelRatio;
      cloudUniforms.uDrift.value = t * 0.55;
    },
  };
}
