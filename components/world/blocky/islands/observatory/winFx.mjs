// The Observatory's win moment, its island half (D14; the brief's section 6, built for the game: the sample has no win). Starts on the host's
// `run:win`, put back by `run:start`:
//   fireworks   7 from the dome roof over 4 s, a little camera shake on each burst, the whole island brighter for a moment
//   the wave    a golden wave over the whole island, from the middle of the field
//   the slit    the dome turns to open its slit to the field (1.2 s), then goes on turning from there
//   windows     the six lit windows of the dome flash
//   owls        the three owls take off, glide a loop and come back to their perches
//   moths       the star moths swarm (faster drift) for 3.4 s
//   the beam    the telescope fires a starlight beam 60 m up for 3 s (the dome file's `beam` part, stretched)
//   the ear     the stars draw a wheat-ear constellation (11 stars, 10 lines, 2.5 s) that holds 4 s; a shooting star crosses it
// Reduced motion: no fireworks, wave, turning, flying, swarming or drawing. The windows glow steadily, the beam and the constellation
// stand still for their time, and then go.

import * as THREE from 'three';
import { ease, mulberry32 } from '../../shared/util.mjs';
import { launchFirework, FIREWORK_PALETTES, srgb } from '../../shared/fx.mjs';

const TAU = Math.PI * 2;
const FIREWORKS = 7;
const FIREWORK_GAP = 0.57;
const TURN_RATE = 1.6;
const BEAM_METRES = 60;
const BEAM_FROM_Z = 3.4;
const BEAM_SECONDS = 3;
const FLIGHT_SECONDS = 3.4;
const SWARM_SECONDS = 3.4;
const DRAW_SECONDS = 2.5;
const HOLD_SECONDS = 4;
const FADE_SECONDS = 0.5;
const SKY_AT = new THREE.Vector3(-3, 35, -74);
// The ear in the sky, 11 stars (x right, y up, in metres) and 10 lines between them: a stem of five, three grains each side.
const EAR_STARS = [[0, -14], [0, -7], [0, 0], [0, 7], [0, 14], [-5, -1], [5, 1], [-5, 8], [5, 10], [-4, -8], [4, -6]];
const EAR_LINES = [[0, 1], [1, 2], [2, 3], [3, 4], [1, 9], [2, 5], [2, 6], [3, 7], [3, 8], [1, 10]];

export function createWinFx({ ctx, pools, life, materials, parts, owls, windows, bossy, anchors, stand }) {
  const { scene, tweens, timeline } = ctx;
  const rnd = mulberry32(0x0b5e7a);
  const dome = parts.landmark.parts;
  const state = { flash: 1, turn: null, angle: 0, glow: 1, swarm: 1 };
  let epoch = 0;

  // the constellation: 11 square points and 10 lines, drawn by their draw ranges
  const starPositions = new Float32Array(EAR_STARS.length * 3);
  EAR_STARS.forEach(([x, y], i) => starPositions.set([x, y, 0], i * 3));
  const linePositions = new Float32Array(EAR_LINES.length * 6);
  EAR_LINES.forEach(([a, b], i) => linePositions.set([...EAR_STARS[a], 0, ...EAR_STARS[b], 0], i * 6));
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  const lightColour = new THREE.Color(0xcfe0ff).multiplyScalar(3);
  const starMat = new THREE.PointsMaterial({ color: lightColour, size: 9, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const lineMat = new THREE.LineBasicMaterial({ color: new THREE.Color(0x9db7ff).multiplyScalar(2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const ear = new THREE.Group();
  ear.name = 'wheat-ear-constellation';
  ear.position.copy(SKY_AT);
  ear.scale.setScalar(1.3);
  const earStars = new THREE.Points(starGeo, starMat);
  const earLines = new THREE.LineSegments(lineGeo, lineMat);
  for (const m of [earStars, earLines]) {
    m.frustumCulled = false;
    m.userData.noPick = true;
    m.renderOrder = 6;
    ear.add(m);
  }
  ear.visible = false;
  scene.add(ear);

  function setEar(progress, opacity) {
    starGeo.setDrawRange(0, Math.ceil(progress * EAR_STARS.length));
    lineGeo.setDrawRange(0, Math.floor(progress * EAR_LINES.length) * 2);
    starMat.opacity = opacity;
    lineMat.opacity = opacity * 0.8;
  }

  function shootingStar(from) {
    // a short trail of glow cubes across the ear, from the upper left to the lower right, over 0.5 s
    const a = new THREE.Vector3(from.x - 16, from.y + 14, from.z);
    const b = new THREE.Vector3(from.x + 16, from.y - 12, from.z);
    for (let i = 0; i < 26; i++) {
      const k = i / 25;
      pools.glow.spawn({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z, life: 0.5, size: 0.9 - 0.5 * k, endSize: 0.05, delay: k * 0.5, color: srgb(0xcfe0ff, 3.4) });
    }
  }

  function startEar(reduced, mine) {
    ear.visible = true;
    if (reduced) {
      setEar(1, 1);
      timeline.at(HOLD_SECONDS, () => mine === epoch && (ear.visible = false));
      return;
    }
    const o = { p: 0, a: 1 };
    setEar(0, 1);
    tweens.to(o, { p: 1 }, { duration: DRAW_SECONDS, ease: ease.linear, onUpdate: () => setEar(o.p, 1) });
    timeline.at(DRAW_SECONDS + HOLD_SECONDS - 0.9, () => mine === epoch && shootingStar(ear.position));
    tweens.to(o, { a: 0 }, {
      duration: FADE_SECONDS,
      delay: DRAW_SECONDS + HOLD_SECONDS,
      ease: ease.linear,
      onUpdate: () => setEar(1, o.a),
      onDone: () => mine === epoch && (ear.visible = false),
    });
  }

  function startBeam(reduced, mine) {
    const beam = dome.beam;
    if (!beam) return;
    beam.visible = true;
    const set = (length, width) => {
      beam.scale.set(width, width, length);
      beam.position.z = BEAM_FROM_Z * (1 - length);
    };
    if (reduced) {
      set(BEAM_METRES, 1);
      timeline.at(BEAM_SECONDS, () => mine === epoch && (beam.visible = false));
      return;
    }
    const o = { len: 1, w: 1 };
    set(1, 1);
    tweens.to(o, { len: BEAM_METRES }, { duration: 0.45, ease: ease.outCubic, onUpdate: () => set(o.len, o.w) });
    tweens.to(o, { w: 0.05 }, { duration: 0.45, delay: BEAM_SECONDS - 0.45, ease: ease.linear, onUpdate: () => set(o.len, o.w), onDone: () => mine === epoch && (beam.visible = false) });
  }

  function startOwls(mine) {
    owls.forEach((owl, i) => {
      timeline.at(0.25 + i * 0.35, () => {
        if (mine === epoch) owl.flight = { t0: null, dur: FLIGHT_SECONDS, dir: i % 2 ? -1 : 1, reach: 3.5 + i * 0.8 };
      });
    });
  }

  function fly(owl, t) {
    const f = owl.flight;
    if (f.t0 === null) f.t0 = t;
    const u = (t - f.t0) / f.dur;
    const root = owl.m.root;
    const P = owl.m.parts;
    if (u >= 1) {
      owl.flight = null;
      root.position.set(owl.perch[0], owl.perch[1], owl.perch[2]);
      root.rotation.set(0, owl.yaw, 0);
      P.wingL.rotation.z = P.wingR.rotation.z = 0;
      return;
    }
    const at = (v) => [owl.perch[0] + Math.sin(v * TAU * f.dir) * f.reach, owl.perch[1] + Math.sin(Math.PI * v) * 3.6, owl.perch[2] + (1 - Math.cos(v * TAU * f.dir)) * f.reach * 0.5];
    const p = at(u);
    const q = at(Math.min(1, u + 0.02));
    root.position.set(p[0], p[1], p[2]);
    root.rotation.set(0, Math.atan2(q[0] - p[0], q[2] - p[2]) || owl.yaw, 0);
    const flap = Math.sin(t * 15) * 0.9 * Math.min(1, Math.sin(Math.PI * u) * 3);
    P.wingL.rotation.z = flap;
    P.wingR.rotation.z = -flap;
  }

  function reset() {
    epoch += 1;
    state.turn = null;
    state.flash = 1;
    state.glow = 1;
    state.swarm = 1;
    life.swarm(1);
    windows.forEach((w) => w && life.setGlowPower(w, 1));
    if (dome.beam) dome.beam.visible = false;
    ear.visible = false;
    materials.shared.uWave.value.w = 0;
    for (const owl of owls) {
      if (!owl.flight) continue;
      owl.flight = null;
      owl.m.root.position.set(owl.perch[0], owl.perch[1], owl.perch[2]);
      owl.m.root.rotation.set(0, owl.yaw, 0);
      owl.m.parts.wingL.rotation.z = owl.m.parts.wingR.rotation.z = 0;
    }
  }

  function start() {
    reset();
    const mine = epoch;
    const reduced = !!ctx.reducedMotion;
    const roof = ctx.points.roof;
    const wave = materials.shared.uWave.value;
    const setGlow = (v) => {
      state.glow = v;
      windows.forEach((w) => w && life.setGlowPower(w, v));
    };
    if (reduced) {
      setGlow(2);
      timeline.at(BEAM_SECONDS + 0.4, () => mine === epoch && setGlow(1));
    } else {
      const o = { v: 1 };
      tweens.to(o, { v: 3.2 }, { duration: 0.25, ease: ease.outCubic, onUpdate: () => setGlow(o.v) });
      tweens.to(o, { v: 1 }, { duration: 1.6, delay: 0.3, ease: ease.inOutSine, onUpdate: () => setGlow(o.v) });
      const f = { v: 1 };
      tweens.to(f, { v: 2.2 }, { duration: 0.25, ease: ease.outCubic, onUpdate: () => (state.flash = f.v) });
      tweens.to(f, { v: 1 }, { duration: 1.6, delay: 0.3, ease: ease.inOutSine, onUpdate: () => (state.flash = f.v) });
      // the golden wave over the whole island, from the middle of the field
      timeline.at(0.2, () => {
        if (mine !== epoch) return;
        wave.set(0, 4, 0, 1);
        tweens.to(wave, { z: 52 }, { duration: 2.6, ease: ease.outCubic });
        tweens.to(wave, { w: 0 }, { duration: 0.9, delay: 1.9, ease: ease.linear });
      });
      // fireworks from the dome roof
      for (let i = 0; i < FIREWORKS; i++) {
        const apex = new THREE.Vector3(-18 + rnd() * 34, 17 + rnd() * 9, -30 + rnd() * 20);
        timeline.at(0.3 + i * FIREWORK_GAP, () => {
          if (mine !== epoch) return;
          launchFirework({
            glow: pools.glow,
            at: (d, fn) => timeline.at(d, () => mine === epoch && fn()),
            from: roof,
            apex,
            palette: FIREWORK_PALETTES[i % FIREWORK_PALETTES.length],
            rnd,
            onBurst: () => {
              ctx.rig?.addTrauma(0.18);
              state.flash = Math.max(state.flash, 1.4);
            },
          });
        });
      }
      // the slit turns to the field, the moths swarm, the owls fly
      const dir = Math.round(state.angle / TAU) * TAU;
      state.turn = dir;
      timeline.at(1.4, () => mine === epoch && (state.turn = null));
      const s = { v: 1 };
      tweens.to(s, { v: 3.4 }, { duration: 0.5, ease: ease.outCubic, onUpdate: () => life.swarm(s.v) });
      tweens.to(s, { v: 1 }, { duration: 0.9, delay: SWARM_SECONDS - 0.9, ease: ease.inOutSine, onUpdate: () => life.swarm(s.v) });
      startOwls(mine);
    }
    bossy.moveTo(stand[0], stand[1], 0.6);
    tweens.to(bossy.state, { lift: 0.3 }, { duration: 0.5 });
    timeline.at(reduced ? 0 : 0.8, () => {
      if (mine !== epoch) return;
      startBeam(reduced, mine);
      startEar(reduced, mine);
    });
  }

  return {
    start,
    reset,
    get flash() {
      return state.flash;
    },
    /** The dome's angle this frame: it turns 1 per 60 s (`k` 0 under reduced motion), and the win turns it to face the field first. */
    domeAngle(dt, k) {
      if (state.turn !== null) state.angle += (state.turn - state.angle) * (1 - Math.exp(-TURN_RATE * 3 * dt));
      else state.angle += k * (TAU / 60) * dt;
      return state.angle;
    },
    update(dt, t) {
      for (const owl of owls) if (owl.flight) fly(owl, t);
    },
    dispose() {
      ear.removeFromParent();
      starGeo.dispose();
      lineGeo.dispose();
    },
  };
}
