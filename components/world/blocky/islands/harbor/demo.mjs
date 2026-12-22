// Ported as written from the founder-approved look sample (look-samples commit 587a904, blocky/islands/harbor/demo.js). Changes: D0, DH4 (the card's line count is written here: the card's code is the sample's own screen, not part of the game). To re-sync: copy the file again and re-apply the named changes.
// Harbor Warehouse's Run demo (replaces the stage-1 placeholder). It plays the REAL trace of the program on the card (screen.js):
// the six crates on the Inbound Pallet (values 3, 1, 4, 6, 2, 5) are pushed onto the Stack Well one by one, then popped off again
// top crate first, each onto the front boat of the Dock Queue, and the boats sail off in the order they queued (dockTrace.js
// runs the card on a real Stack and a real Queue; nothing here is a hand-written list of moves).
//
// This file holds almost no three.js. It drives plain groups (position, rotation, scale, visibility) that moveParts.js built, the
// living world (living.js owns the boats' bob and the crane's swing), Bossy, the UI and the sound, so tools/harbor-demo-check.mjs
// can run it in node.
//
//   run()       Run: (a quick reset of the dock if it is not in its starting state), the boats gather, push x 6, pop/dequeue/load x 6, win
//   skip()      jump to the true end state at once (the results sheet is shown)
//   skip(s)     with a number: advance s seconds of scene time (the picture tools use this)
//   snapshot()  what is on the stage right now, read back from the objects
//
// Card lines (screen.js): 1 comment, 2 for, 3 well.push, 4 }, 5 while, 6 well.pop, 7 dock.dequeue, 8 boat.load, 9 }.
// Boats: the line is boats 1..4 (1 = south end = the front); boats 5, 6, 7 wait in the basin, sail to the channel mouth when Run starts
// and join the back of the line one at a time as the dock hands boats out (the card never enqueues: that top-up is staging). A boat
// that has been handed out sails to the berth at the stage's south end, takes its crate, and sails on down the channel to wait in a
// row, the first to leave farthest south. Boat 7 never gets a crate (six crates), it ends at the front of the line.

import * as THREE from 'three';
import { runCard, planTimes, MOTION, PALLET, LINE0, BASIN } from './dockTrace.mjs';
import { launchFirework, srgb, FIREWORK_PALETTES } from '../../shared/fx.mjs';

export const TIMING = { intro: 1.0, reset: 0.9, resetReduced: 0.2, settle: 0.4, win: 7.0, tail: 9 };
const XP = 60; // the same XP line as Home Farm and Market
const PI = Math.PI;
const LINES_OF_CODE = 9; // the sample's card (screen.js HARBOR_SCREEN.code) has 9 lines

// metres: x east, z south, y up
const PALLET_Y = 0.6;
const slotPos = (i) => [-1.5 + i, PALLET_Y, 8];
const WELL = [-4, 6]; // x, z of the stack in the Stack Well; the crate at level k stands on y = k
const HOVER = 1.25; // a popped crate rises this far above the stack
const SLOT_Z = [8.25, 6.75, 5.25, 3.75]; // the four boat slots, front (south) first
const CHANNEL_X = 5;
const BERTH = [5, 9.9];
const SPOT_FIRST = 18.0; // the first boat out waits farthest south, short of the lip at z 18.5
const spotZ = (k) => SPOT_FIRST - ((SPOT_FIRST - BERTH[1]) / 5) * k;
const FEEDER = [[6.9, 1.75], [8.6, 1.75], [10.3, 1.75]]; // the three basin boats, lined up in the link, nearest the channel first
const WEST = -PI / 2; // a boat heading west has its bow to -x
// where the cargo sits on each boat: on the roof of the wheelhouse or on the hatch (the aft deck is hidden behind the wheelhouse
// from the camera); [x, y, z] in the boat's own frame, metres, and the scale of the 0.3 m cargo block (0.45 m)
const CARGO_SIZE = 0.51; // the cargo block on a boat is 0.3 m drawn 1.7 times larger (moveParts.js)
const ROOF_FIRE = [6, 7.3, -11]; // the warehouse ridge: the fireworks leave from here
const HUE_NAMES = ['teal', 'mustard', 'navy', 'oxblood', 'orange', 'cream'];
const HUE_HEX = [0x2e8b8b, 0xd9a23a, 0x35557a, 0x8c3a32, 0xe8742a, 0xf1e3c6];

const lin = (v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const DUST = { r: lin(205), g: lin(196), b: lin(178) };
const SPARK = srgb(0xffd054, 3.2);
const SPLASH = srgb(0xdfeef7);
const CONFETTI = HUE_HEX.map((h) => srgb(h, 1.15));
const easeInOut = (t) => -(Math.cos(PI * t) - 1) / 2;
const easeOutQuad = (t) => 1 - (1 - t) * (1 - t);
const easeOutBack = (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const wrap = (a) => a - 2 * PI * Math.floor((a + PI) / (2 * PI));

export function createHarborDemo(ctx) {
  const world = ctx.world;
  const { stage, bossy, living, parts, pools, fx, life } = world;
  const ui = ctx.ui;
  const audio = ctx.audio;
  const bus = ctx.bus;
  const reduced = !!ctx.reducedMotion;
  const crates = stage.crates;
  const boats = living.boats; // control records: x, z, yaw, owner, show, bellAmp ...
  const crane = parts.crane;
  const trace = runCard(PALLET, LINE0, BASIN);
  const wave = world.materials.shared.uWave.value;
  const rnd = (() => {
    let s = 0x2f6e2b2;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();
  const WIN_STAND = [-1.0, 3.3];
  const tmpV = new THREE.Vector3();

  // ---- state -----------------------------------------------------------------------------------------------------------------
  let now = 0; // scene seconds, always counting
  let running = false;
  let base = 0;
  let cues = [];
  let ci = 0;
  let dirty = false; // the dock is not in its starting state
  let done = false;
  let sheetOpenSeen = false;
  let sheetSeconds = 0;
  const stack = []; // crate indices, bottom first: the real contents of the well
  let line = LINE0.slice(); // boat numbers in the channel, front first (the real queue as the stage shows it)
  let feeder = []; // basin boats waiting in the link, nearest the channel first
  const departed = []; // boat numbers that have sailed on, in the order they left
  const loaded = []; // { boat, value }
  const executed = []; // the events as they were fired
  const flights = [];
  const moves = [];
  const squashes = [];
  const buntingAt = [];
  let reset = null;
  let bossyFree = false;
  let bossyHandles = [];
  let winTimer = null;
  let waveHandles = [];
  let windUntil = -1;
  let lastKnock = -1;
  let lastTick = -1;
  let lineNow = null;
  let sizeNow = 0;
  let gold = { t0: -1, kind: 0, extra: 0 };
  const lampPulse = [];
  const lampGlows = [];
  const bursts = [];

  // where each boat's cargo block sits, in the boat's own frame (read back from the real parts, once)
  const cargoLocal = {};
  for (const c of boats) {
    c.b.setCargo('teal');
    c.b.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(c.b.parts.cargo);
    const mid = box.getCenter(new THREE.Vector3());
    c.b.group.worldToLocal(mid);
    cargoLocal[c.n] = { x: mid.x, y: mid.y, z: mid.z };
    c.b.setCargo(null);
  }

  const crateOf = (idx) => crates[idx];
  const boatCtl = (n) => boats[n - 1];
  const setLine = (l) => {
    lineNow = l;
    ui?.setLine(l);
  };

  // ---- small effects ---------------------------------------------------------------------------------------------------------
  function dust(x, y, z) {
    if (reduced || !pools) return;
    for (let k = 0; k < 6; k++) {
      pools.solid.spawn({
        x: x + (rnd() - 0.5) * 0.9, y: y + 0.05, z: z + (rnd() - 0.5) * 0.9,
        vx: (rnd() - 0.5) * 1.6, vy: 0.7 + rnd() * 0.9, vz: (rnd() - 0.5) * 1.6,
        life: 0.5, size: 0.09, endSize: 0.02, color: DUST, gravity: 2.6, drag: 1.2,
      });
    }
  }
  function sparkle(x, y, z, n = 10) {
    if (reduced || !pools) return;
    for (let k = 0; k < n; k++) {
      pools.glow.spawn({
        x: x + (rnd() - 0.5) * 0.9, y, z: z + (rnd() - 0.5) * 0.9,
        vx: (rnd() - 0.5) * 1.2, vy: 0.9 + rnd() * 1.4, vz: (rnd() - 0.5) * 1.2,
        life: 0.8, size: 0.13, endSize: 0.02, color: SPARK, gravity: 1.2, drag: 0.5,
      });
    }
  }
  function splash(x, z) {
    if (reduced || !pools) return;
    for (let k = 0; k < 8; k++) {
      pools.soft.spawn({
        x: x + (rnd() - 0.5) * 0.7, y: -0.05, z: z + (rnd() - 0.5) * 0.9,
        vx: (rnd() - 0.5) * 1.0, vy: 0.8 + rnd() * 0.8, vz: (rnd() - 0.5) * 1.0,
        life: 0.7, size: 0.16, endSize: 0.05, color: SPLASH, gravity: 3.5, drag: 0.4,
      });
    }
  }
  function knock(step) {
    if (now - lastKnock < 0.09) return;
    lastKnock = now;
    audio?.play('cratethud', { step });
  }

  // ---- the crates ------------------------------------------------------------------------------------------------------------
  function placeCrate(idx, x, y, z) {
    const g = crateOf(idx).group;
    g.position.set(x, y, z);
    g.visible = true;
    g.scale.set(1, 1, 1);
  }
  function homeCrate(idx) {
    const p = slotPos(idx);
    placeCrate(idx, p[0], p[1], p[2]);
  }

  // One crate flight: a parabola from `from` to `to`. Under reduced motion there is no flight: the crate disappears from the old
  // place and appears in the new one with a 0.15 s gap (the same story, without anything flying).
  function flyCrate(idx, from, to, t0, dur, apex, scaleTo, onLand, instant) {
    const g = crateOf(idx).group;
    if (instant) {
      g.position.set(to[0], to[1], to[2]);
      g.scale.setScalar(scaleTo);
      g.visible = true;
      onLand?.(true);
      return;
    }
    flights.push({ idx, from, to, t0, dur, apex, scaleTo, onLand });
  }
  // Everything still moving arrives at once (skip() from the middle): crates land, boats reach their places.
  function finishInFlight() {
    for (const f of flights.splice(0)) {
      const g = crateOf(f.idx).group;
      g.position.set(f.to[0], f.to[1], f.to[2]);
      g.scale.setScalar(f.scaleTo);
      g.visible = true;
      f.onLand?.(true);
    }
    for (const m of moves.splice(0)) {
      m.c.x = m.tx;
      m.c.z = m.tz;
      m.c.yaw = m.tyaw;
      m.c.speed = 0;
      m.c.show = 1;
    }
    for (const sq of squashes.splice(0)) crateOf(sq.idx).group.scale.set(1, 1, 1);
  }

  function updateFlights() {
    for (let i = flights.length - 1; i >= 0; i--) {
      const f = flights[i];
      const u = (now - f.t0) / f.dur;
      const g = crateOf(f.idx).group;
      if (u < 0) continue;
      if (u >= 1) {
        g.position.set(f.to[0], f.to[1], f.to[2]);
        g.scale.setScalar(f.scaleTo);
        g.visible = true;
        flights.splice(i, 1);
        f.onLand?.(false);
        continue;
      }
      if (reduced) {
        const hide = u > 0.3 && u < 0.7;
        const at = u < 0.5 ? f.from : f.to;
        g.visible = !hide;
        g.position.set(at[0], at[1], at[2]);
        g.scale.setScalar(u < 0.5 ? 1 : f.scaleTo);
        continue;
      }
      const e = easeInOut(u * 0.5 + 0.5 * u); // eases a little at both ends, a hair of ease so the crate does not look thrown
      g.visible = true;
      g.position.set(
        f.from[0] + (f.to[0] - f.from[0]) * e,
        f.from[1] + (f.to[1] - f.from[1]) * e + f.apex * 4 * u * (1 - u),
        f.from[2] + (f.to[2] - f.from[2]) * e,
      );
      const sc = 1 + (f.scaleTo - 1) * clamp01((u - 0.3) / 0.65);
      g.scale.setScalar(sc);
    }
    for (let i = squashes.length - 1; i >= 0; i--) {
      const s = squashes[i];
      const u = (now - s.t0) / 0.14;
      const g = crateOf(s.idx).group;
      if (u < 0) continue;
      if (u >= 1) {
        g.scale.set(1, 1, 1);
        squashes.splice(i, 1);
        continue;
      }
      const k = Math.sin(PI * u);
      g.scale.set(1 + 0.07 * k, 1 - 0.16 * k, 1 + 0.07 * k);
    }
  }

  // ---- the boats ---------------------------------------------------------------------------------------------------------------
  // A boat move along a curve that leaves in the direction it is heading and arrives in the direction it should end up heading.
  function moveBoat(c, tx, tz, tyaw, t0, dur, instant, ease = easeInOut, k1 = 1.4, k2 = 1.4) {
    c.owner = 'demo';
    if (instant) {
      c.x = tx;
      c.z = tz;
      c.yaw = tyaw;
      c.speed = 0;
      for (let i = moves.length - 1; i >= 0; i--) if (moves[i].c === c) moves.splice(i, 1);
      return;
    }
    // a move replaces any move the same boat is still making: it carries on from where it is
    for (let i = moves.length - 1; i >= 0; i--) if (moves[i].c === c) moves.splice(i, 1);
    moves.push({ c, t0, dur, ease, k1, k2, tx, tz, tyaw, started: false, sx: 0, sz: 0, syaw: 0 });
  }
  function updateMoves(dt) {
    for (let i = moves.length - 1; i >= 0; i--) {
      const m = moves[i];
      const c = m.c;
      let u = (now - m.t0) / m.dur;
      if (u < 0) continue;
      if (!m.started) {
        m.started = true;
        m.sx = c.x;
        m.sz = c.z;
        m.syaw = c.yaw;
      }
      if (u >= 1) {
        c.x = m.tx;
        c.z = m.tz;
        c.yaw = m.tyaw;
        c.speed = 0;
        c.show = 1;
        moves.splice(i, 1);
        continue;
      }
      if (reduced) {
        const hide = u > 0.3 && u < 0.7;
        c.show = hide ? 0 : 1;
        const at = u < 0.5;
        c.x = at ? m.sx : m.tx;
        c.z = at ? m.sz : m.tz;
        c.yaw = at ? m.syaw : m.tyaw;
        c.speed = 0;
        continue;
      }
      const e = m.ease(u);
      // cubic bezier: P0 = start, P1 = start + heading * k1, P2 = end - heading * k2, P3 = end
      const d1x = Math.sin(m.syaw) * m.k1;
      const d1z = Math.cos(m.syaw) * m.k1;
      const d2x = Math.sin(m.tyaw) * m.k2;
      const d2z = Math.cos(m.tyaw) * m.k2;
      const p0x = m.sx;
      const p0z = m.sz;
      const p1x = p0x + d1x;
      const p1z = p0z + d1z;
      const p3x = m.tx;
      const p3z = m.tz;
      const p2x = p3x - d2x;
      const p2z = p3z - d2z;
      const v = 1 - e;
      c.x = v * v * v * p0x + 3 * v * v * e * p1x + 3 * v * e * e * p2x + e * e * e * p3x;
      c.z = v * v * v * p0z + 3 * v * v * e * p1z + 3 * v * e * e * p2z + e * e * e * p3z;
      // heading: the curve's tangent, blended into the start and end headings at the ends
      const tx = 3 * v * v * (p1x - p0x) + 6 * v * e * (p2x - p1x) + 3 * e * e * (p3x - p2x);
      const tz = 3 * v * v * (p1z - p0z) + 6 * v * e * (p2z - p1z) + 3 * e * e * (p3z - p2z);
      if (tx * tx + tz * tz > 1e-5) {
        const want = Math.atan2(tx, tz);
        const sMove = Math.min(1, e * 8, (1 - e) * 8);
        const ends = e < 0.5 ? m.syaw : m.tyaw;
        c.yaw = wrap(ends + wrap(want - ends) * Math.min(1, sMove * 1.2));
      }
      c.speed = Math.hypot(tx, tz) / m.dur * (m.ease === easeOutQuad ? 1 : 1);
      void dt;
    }
  }
  function setCargo(c, value) {
    c.b.setCargo(HUE_NAMES[value - 1]);
  }
  function clearCargo(c) {
    c.b.setCargo(null);
  }
  function ringBoat(c, delay = 0) {
    living.ringBoat(c);
    audio?.play('shipbell', { delay, pitch: 0.9 + c.n * 0.05 });
  }

  // ---- stage resets and the starting state --------------------------------------------------------------------------------------
  function setStart() {
    stack.length = 0;
    line = LINE0.slice();
    feeder = BASIN.slice();
    departed.length = 0;
    loaded.length = 0;
    flights.length = 0;
    moves.length = 0;
    squashes.length = 0;
    for (let i = 0; i < crates.length; i++) homeCrate(i);
    for (let i = 0; i < 6; i++) stage.rulers[i].setLit(false);
    sizeNow = 0;
    for (const c of boats) {
      clearCargo(c);
      c.bellAmp = 0;
      c.show = 1;
      c.owner = 'ambient';
      c.mode = 0;
      c.hx = c.b.home.position.x;
      c.hz = c.b.home.position.z;
      c.hyaw = c.b.home.yaw;
      c.x = c.hx;
      c.z = c.hz;
      c.yaw = c.hyaw;
      c.speed = 0;
    }
    for (const c of boats) if (c.n <= 4) c.owner = 'ambient';
    for (const s of parts.bunting.spans) {
      s.visible = false;
      s.scale.x = 0.001;
    }
    buntingAt.length = 0;
    crane.showGold(false);
    gold = { t0: -1, kind: 0, extra: 0 };
    crane.crate.position.y = crane.crate.userData.rest.position.y;
    living.setGoldLift(0);
    for (const l of lampPulse) l.t0 = -1;
    for (const g of lampGlows) life.setGlowPower(g, 1);
    wave.w = 0;
    dirty = false;
  }

  // ---- Bossy hovers beside the working zone ------------------------------------------------------------------------------------
  function driveBossy(dt) {
    if (bossyFree) return;
    const st = bossy.state;
    if (reduced) {
      st.x += (-5.75 - st.x) * (1 - Math.exp(-4 * dt));
      st.z += (2.6 - st.z) * (1 - Math.exp(-4 * dt));
      return;
    }
    let fx = WELL[0];
    for (const f of flights) if (f.t0 <= now) fx = f.from[0] + (f.to[0] - f.from[0]) * clamp01((now - f.t0) / f.dur);
    const tx = -5.75 + Math.max(-0.7, Math.min(0.9, (fx - WELL[0]) * 0.2));
    st.x += (tx - st.x) * (1 - Math.exp(-3 * dt));
    st.z += (2.6 - st.z) * (1 - Math.exp(-4 * dt));
    st.lift += (0.35 + 0.3 * sizeNow - st.lift) * (1 - Math.exp(-5 * dt));
  }

  // ---- phases of the run -------------------------------------------------------------------------------------------------------
  function status(text) {
    ui?.setStatus(text, 'running');
  }
  function phaseText() {
    if (loaded.length === 0 && departed.length === 0 && stack.length < 6 && !loadingStarted) return `Stacking · ${stack.length} of 6`;
    return `Loading · ${loaded.length} of 6`;
  }
  let loadingStarted = false;

  // ---- the events, one cue each ---------------------------------------------------------------------------------------------------
  function doPush(e, t, instant) {
    const idx = PALLET.indexOf(e.value) >= 0 ? e.i : e.i; // crate i is the one on pallet slot i
    const level = e.size - 1;
    stack.push(idx);
    sizeNow = e.size;
    const from = slotPos(idx);
    const to = [WELL[0], level, WELL[1]];
    flyCrate(idx, from, to, t, MOTION.push.dur, 2.1 + 0.15 * level, 1, (inst) => {
      stage.rulers[level].setLit(true);
      if (inst) return;
      squashes.push({ idx, t0: now });
      knock(e.size);
      dust(WELL[0], level, WELL[1]);
      bossy.dip();
    }, instant);
    if (!instant) {
      ui?.setPhase(`Stacking · ${e.size} of 6`);
      audio?.play('chain', { delay: 0 });
    }
  }
  function doPop(e, t, instant) {
    const idx = stack.pop();
    const level = stack.length; // the level it came off
    stage.rulers[level].setLit(false);
    sizeNow = e.size;
    const from = [WELL[0], level, WELL[1]];
    const to = [WELL[0], level + HOVER, WELL[1]];
    flyCrate(idx, from, to, t, MOTION.pop.dur, 0.25, 1, null, instant);
    if (!instant) {
      audio?.play('chain');
      loadingStarted = true;
      ui?.setPhase(`Loading · ${loaded.length} of 6`);
    }
    popped = idx;
  }
  let popped = -1;
  let handedOut = null; // the control record of the boat the dock has just handed out
  function lineSlots(instant, t) {
    // every boat in `line` goes to its slot
    for (let i = 0; i < line.length; i++) {
      const c = boatCtl(line[i]);
      if (c === handedOut) continue;
      moveBoat(c, CHANNEL_X, SLOT_Z[i], 0, t, MOTION.dequeue.dur, instant);
    }
  }
  function doDequeue(e, t, instant) {
    handedOut = boatCtl(e.boat);
    line = e.line_after.slice();
    // the front boat comes forward to the berth and rings
    moveBoat(handedOut, BERTH[0], BERTH[1], 0, t, 0.8, instant, easeInOut, 1.2, 1.2);
    handedOut.b.group.visible = true;
    if (!instant) ringBoat(handedOut, 0.25);
    // the rest of the line moves up; the basin boat that joins comes round the corner into the last slot
    const joined = e.joined;
    for (let i = 0; i < line.length; i++) {
      const n = line[i];
      if (n === joined) continue;
      moveBoat(boatCtl(n), CHANNEL_X, SLOT_Z[i], 0, t, MOTION.dequeue.dur, instant);
    }
    if (joined !== null) {
      const c = boatCtl(joined);
      const slot = line.indexOf(joined);
      moveBoat(c, CHANNEL_X, SLOT_Z[slot], 0, t, MOTION.dequeue.dur + 0.15, instant, easeInOut, 1.6, 1.4);
      feeder.shift();
      // the boats behind it in the link move up one place
      feeder.forEach((n, k) => moveBoat(boatCtl(n), FEEDER[k][0], FEEDER[k][1], WEST, t, MOTION.dequeue.dur, instant, easeInOut, 0.8, 0.8));
      if (!instant) {
        living.ringKiosk(1);
        audio?.play('bell', { delay: 0.4 });
      }
    }
    handedOutPending = handedOut;
  }
  let handedOutPending = null;
  function doLoad(e, t, instant) {
    const c = boatCtl(e.boat);
    const idx = popped;
    const from = [WELL[0], stack.length + HOVER, WELL[1]];
    const lc = cargoLocal[c.n];
    // lands on the boat's cargo spot while the boat is at the berth (yaw 0, floating at the water line)
    const to = [BERTH[0] + lc.x, -0.1 + lc.y - CARGO_SIZE / 2, BERTH[1] + lc.z];
    loaded.push({ boat: e.boat, value: e.value });
    flyCrate(idx, from, to, t, MOTION.load.dur, 3.4, CARGO_SIZE, (inst) => {
      crateOf(idx).group.visible = false;
      setCargo(c, e.value);
      if (inst) return;
      knock(Math.max(1, Math.min(6, e.value)));
      sparkle(to[0], to[1] + 0.2, to[2], 6);
      living.ringBoat(c, 0.35);
      ui?.setPhase(`Loading · ${loaded.length} of 6`);
    }, instant);
    if (!instant) audio?.play('whoosh', { delay: 0 });
    if (instant) {
      crateOf(idx).group.visible = false;
      setCargo(c, e.value);
    }
    handedOut = null;
    popped = -1;
  }
  function doDepart(n, k, t, instant) {
    const c = boatCtl(n);
    departed.push(n);
    const z = spotZ(k);
    const dist = z - c.z;
    moveBoat(c, CHANNEL_X, z, 0, t, dist < 0.1 ? 0.3 : 1.1 + dist / 2.4, instant, easeOutQuad, 1.0, 1.0);
  }

  // ---- the finale ----------------------------------------------------------------------------------------------------------------
  function launch(i) {
    const apex = new THREE.Vector3(-18 + rnd() * 34, 13 + rnd() * 8, -22 + rnd() * 22);
    audio?.play('firework');
    launchFirework({
      glow: pools.glow,
      at: (d, fn) => ctx.timeline.at(d, fn),
      from: new THREE.Vector3(ROOF_FIRE[0], ROOF_FIRE[1], ROOF_FIRE[2]),
      apex,
      palette: FIREWORK_PALETTES[i % FIREWORK_PALETTES.length],
      rnd,
      onBurst: () => {
        if (reduced) return;
        ctx.rig?.addTrauma?.(0.22);
      },
    });
  }
  function goldWave() {
    wave.set(0, 5, 0, 1);
    waveHandles.push(ctx.tweens.to(wave, { z: 52 }, { duration: 2.6, ease: (u) => 1 - Math.pow(1 - u, 3) }));
    waveHandles.push(ctx.tweens.to(wave, { w: 0 }, { duration: 0.9, delay: 1.9 }));
  }
  function burstConfetti() {
    if (!pools) return;
    crane.crate.getWorldPosition(tmpV);
    const n = reduced ? 30 : 110;
    for (let i = 0; i < n; i++) {
      const hue = i % 6;
      const a = rnd() * PI * 2;
      const sp = reduced ? 0.6 + rnd() * 0.8 : 2.2 + rnd() * 4.6;
      const up = reduced ? 0.3 : 2 + rnd() * 5.5;
      pools.solid.spawn({
        x: tmpV.x + (rnd() - 0.5) * 0.5, y: tmpV.y + 0.6 + rnd() * 0.6, z: tmpV.z + (rnd() - 0.5) * 0.5,
        vx: Math.cos(a) * sp, vy: up, vz: Math.sin(a) * sp,
        life: reduced ? 2.4 : 3.2, size: 0.13, endSize: 0.1, color: CONFETTI[hue], gravity: reduced ? 0.8 : 4.2, drag: 0.35, spin: 6,
      });
    }
    if (!reduced) {
      for (let i = 0; i < 40; i++) {
        pools.glow.spawn({
          x: tmpV.x + (rnd() - 0.5) * 0.6, y: tmpV.y + 0.6, z: tmpV.z + (rnd() - 0.5) * 0.6,
          vx: (rnd() - 0.5) * 7, vy: 1 + rnd() * 6, vz: (rnd() - 0.5) * 7,
          life: 0.9 + rnd() * 0.6, size: 0.22, endSize: 0.03, color: SPARK, gravity: 3, drag: 0.8,
        });
      }
    }
  }
  function updateGold() {
    if (gold.t0 < 0) return;
    const u = clamp01((now - gold.t0) / 2.4);
    living.setGoldLift(reduced ? (u > 0 ? 1 : 0) : easeInOut(u));
  }
  function startWin(instant) {
    if (instant) {
      living.cheer(true);
      for (const s of parts.bunting.spans) {
        s.visible = true;
        s.scale.x = 1;
      }
      ctx.rig?.pullBackWin();
      bossyFree = true;
      bossy.state.x = WIN_STAND[0];
      bossy.state.z = WIN_STAND[1];
      bossy.state.lift = 0;
      bossy.cheer(true);
      return;
    }
    setLine(null);
    status('Loaded');
    ui?.setPhase(`Loaded · ${loaded.length} crates`);
    ctx.rig?.pullBackWin();
    audio?.play('fanfare', { delay: 0.15 });
    living.cheer(true);
    // every boat in the harbour rings, the kiosk bell too
    for (let k = 0; k < 3; k++) {
      ctx.timeline.at(0.6 + k * 0.8, () => {
        for (const c of boats) if (c.show > 0) ringBoat(c, (c.n % 3) * 0.05);
        living.ringKiosk(2, 0.35);
      });
    }
    living.burstGulls(ctx.time?.t ?? now);
    windUntil = now + 3.4;
    goldWave();
    bossyFree = true;
    bossyHandles.push(bossy.moveTo(WIN_STAND[0], WIN_STAND[1], 0.6));
    bossyHandles.push(ctx.tweens.to(bossy.state, { lift: 0.3 }, { duration: 0.5 }));
    if (!reduced) winTimer = ctx.timeline.at(0.75, () => bossy.victoryLoop(1.6, 2.6, () => bossy.cheer(true)));
    else bossy.cheer(true);
  }
  function startGold(instant) {
    crane.showGold(true);
    if (instant) {
      living.setGoldLift(1);
      return;
    }
    gold.t0 = now;
    audio?.play('chain', { delay: 0 });
    audio?.play('chain', { delay: 0.45 });
    audio?.play('chain', { delay: 0.9 });
  }
  function burstGold(instant) {
    crane.showGold(false);
    living.setGoldLift(0);
    gold.t0 = -1;
    if (instant) return;
    burstConfetti();
    audio?.play('firework');
  }
  function unfurl(i, instant) {
    const s = parts.bunting.spans[i];
    s.visible = true;
    if (instant || reduced) {
      s.scale.x = 1;
      return;
    }
    buntingAt.push({ i, t0: now, dur: 0.55 });
  }
  function updateBunting() {
    for (let k = buntingAt.length - 1; k >= 0; k--) {
      const b = buntingAt[k];
      const u = (now - b.t0) / b.dur;
      const s = parts.bunting.spans[b.i];
      if (u >= 1) {
        s.scale.x = 1;
        buntingAt.splice(k, 1);
      } else if (u >= 0) s.scale.x = Math.max(0.001, easeOutBack(clamp01(u)) * 0.999);
    }
  }
  function lampChain(i, instant) {
    if (instant) return;
    lampPulse[i] = { t0: now };
  }
  function updateLamps() {
    for (let i = 0; i < lampPulse.length; i++) {
      const l = lampPulse[i];
      if (!l || l.t0 < 0) continue;
      const u = (now - l.t0) / 1.0;
      const k = u >= 1 ? 0 : u < 0 ? 0 : Math.sin(PI * u);
      for (const g of lampGroups[i]) life.setGlowPower(g, 1 + 1.4 * k);
      if (u >= 1) l.t0 = -1;
    }
  }
  const lampGroups = parts.bunting.posts.map((p) => life.glowsNear(p[0], p[1], p[2], 1.3));
  for (const group of lampGroups) lampGlows.push(...group);

  function updateFx(dt) {
    const gust = windUntil > now ? 1 : 0;
    fx.windBoost += ((gust ? (reduced ? 0.25 : 0.85) : 0) - fx.windBoost) * Math.min(1, dt * 3);
    // streamers: the finale's bunting flaps with the wind (the baked flags cannot): nothing extra to draw
  }

  function showSheet(seconds) {
    ui?.setStatus('Passed', 'pass');
    ui?.setPhase('');
    ui?.showResults({
      title: 'Challenge passed',
      lines: [
        { label: 'Crates loaded', value: trace.loads },
        { label: 'Boats sailed', value: trace.boatsSailed },
        { label: 'Tallest stack', value: `${trace.peak} crates` },
        { label: 'Time', value: `${seconds.toFixed(1)} s` },
        { label: 'Lines of code', value: LINES_OF_CODE },
      ],
      xp: XP,
    });
    sheetOpenSeen = false;
  }

  // ---- the cue list: the whole run laid out in time once, then played in order ---------------------------------------------------------
  let plan = null;
  function buildCues(offset) {
    plan = planTimes(trace, offset);
    const list = [];
    const add = (t, kind, a = 0) => list.push({ t, kind, a });
    let departs = 0;
    for (const ev of plan.events) {
      switch (ev.kind) {
        case 'for':
          if (!ev.go) add(ev.t0, 'forExit', ev.n);
          break;
        case 'push':
          add(ev.t0, 'line', 2);
          add(ev.t0 + 0.14, 'line', 3);
          add(ev.t0 + MOTION.push.start, 'push', ev.n);
          break;
        case 'while':
          add(ev.t0, 'line', 5);
          add(ev.t0, 'while', ev.n);
          break;
        case 'pop':
          add(ev.t0, 'line', 6);
          add(ev.t0, 'pop', ev.n);
          break;
        case 'dequeue':
          add(ev.t0, 'line', 7);
          add(ev.t0, 'dequeue', ev.n);
          break;
        case 'load':
          add(ev.t0, 'line', 8);
          add(ev.t0, 'load', ev.n);
          add(ev.t0 + 0.85, 'depart', ev.n);
          departs += 1;
          break;
        default:
      }
    }
    const runEnd = plan.end + TIMING.settle;
    const winT = runEnd;
    add(winT, 'win');
    for (let i = 0; i < 7; i++) add(winT + 0.3 + i * 0.57, 'firework', i);
    add(winT + 1.0, 'goldStart');
    add(winT + 3.5, 'goldBurst');
    for (let i = 0; i < 4; i++) add(winT + 3.8 + i * 0.3, 'bunting', i);
    for (let i = 0; i < 5; i++) add(winT + 4.5 + i * 0.35, 'lamp', i);
    for (let k = 0; k < 3; k++) add(winT + 1.0 + k * 1.9, 'horn', k);
    add(winT + TIMING.win, 'sheet');
    list.sort((x, y) => x.t - y.t || (x.kind === 'line') - (y.kind === 'line'));
    return { list, winT, sheetT: winT + TIMING.win, runEnd };
  }

  function fire(c, instant) {
    switch (c.kind) {
      case 'line':
        if (!instant) setLine(c.a);
        break;
      case 'forExit':
        if (!instant) {
          setLine(2);
          status('Loading');
        }
        break;
      case 'while':
        break;
      case 'push': {
        const ev = plan.events[c.a];
        executed.push({ kind: 'push', value: ev.value, size: ev.size });
        doPush(ev, c.t, instant);
        break;
      }
      case 'pop': {
        const ev = plan.events[c.a];
        executed.push({ kind: 'pop', value: ev.value, size: ev.size });
        doPop(ev, c.t, instant);
        break;
      }
      case 'dequeue': {
        const ev = plan.events[c.a];
        executed.push({ kind: 'dequeue', boat: ev.boat, joined: ev.joined });
        doDequeue(ev, c.t, instant);
        break;
      }
      case 'load': {
        const ev = plan.events[c.a];
        executed.push({ kind: 'load', boat: ev.boat, value: ev.value });
        doLoad(ev, c.t, instant);
        break;
      }
      case 'depart': {
        const ev = plan.events[c.a];
        doDepart(ev.boat, departed.length, c.t, instant);
        break;
      }
      case 'win':
        startWin(instant);
        break;
      case 'firework':
        if (!instant) launch(c.a);
        break;
      case 'goldStart':
        startGold(instant);
        break;
      case 'goldBurst':
        burstGold(instant);
        break;
      case 'bunting':
        unfurl(c.a, instant);
        break;
      case 'lamp':
        lampChain(c.a, instant);
        break;
      case 'horn':
        if (!instant) audio?.play('shiphorn');
        break;
      case 'sheet':
        finishSheet();
        break;
      default:
    }
  }

  function finishSheet() {
    running = false;
    done = true;
    living.cheer(false);
    bossyFree = false;
    setLine(null);
    showSheet(sheetSeconds);
  }

  // ---- public ----------------------------------------------------------------------------------------------------------------------------
  function run() {
    if (running) return;
    running = true;
    done = false;
    for (const h of bossyHandles) h.cancel?.();
    bossyHandles = [];
    winTimer?.cancel();
    winTimer = null;
    for (const h of waveHandles) h.cancel?.();
    waveHandles = [];
    bossyFree = false;
    executed.length = 0;
    loadingStarted = false;
    popped = -1;
    handedOut = null;
    living.cheer(false);
    bus?.emit('run:start', {});
    bossy.cheer(false);
    setLine(null);
    ui?.setPhase('');
    base = now;
    let offset = TIMING.intro;
    if (dirty) {
      beginReset();
      offset += reduced ? TIMING.resetReduced : TIMING.reset;
    } else {
      gatherBoats(base, false);
    }
    const built = buildCues(base + offset);
    cues = built.list;
    ci = 0;
    sheetSeconds = TIMING.intro + plan.length + TIMING.settle;
    demo.duration = built.sheetT - base;
    demo.length = TIMING.intro + plan.length + TIMING.settle + TIMING.tail;
    status('Stacking');
    dirty = true;
  }

  // The three basin boats sail to the link, nearest the channel first. They set off at Run and have until the first dequeue.
  function gatherBoats(t0, instant) {
    // boat 5 sails first, boat 6 follows in its wake, boat 7 waits until boat 6 has passed it (their paths cross near x 14)
    const delay = [0.2, 0.5, 3.4];
    BASIN.forEach((n, k) => {
      const c = boatCtl(n);
      c.owner = 'demo';
      const d = Math.hypot(c.x - FEEDER[k][0], c.z - FEEDER[k][1]);
      const dur = Math.max(2.4, d / 1.9);
      moveBoat(c, FEEDER[k][0], FEEDER[k][1], WEST, t0 + delay[k], dur, instant, easeInOut, 2.4, 1.6);
    });
  }

  // A quick reset to the starting dock when Run is pressed again: everything pops back in its place.
  function beginReset() {
    const dur = reduced ? TIMING.resetReduced : TIMING.reset;
    reset = { t0: now, dur };
    for (const c of crates) c.group.visible = false;
    flights.length = 0;
    moves.length = 0;
    setStart();
    for (const c of crates) c.group.visible = false;
    for (const c of boats) c.show = 0;
    for (const b of parts.bunting.spans) b.visible = false;
    ui?.hideResults?.();
  }
  function updateReset() {
    if (!reset) return;
    const u = (now - reset.t0) / reset.dur;
    if (u >= 1) {
      for (const c of crates) {
        c.group.visible = true;
        c.group.scale.set(1, 1, 1);
      }
      for (const c of boats) c.show = 1;
      reset = null;
      gatherBoats(now, false);
      return;
    }
    crates.forEach((c, i) => {
      const v = clamp01((u - i * 0.07) / 0.5);
      c.group.visible = reduced ? v > 0.5 : v > 0;
      const sc = reduced ? 1 : easeOutBack(v);
      c.group.scale.setScalar(Math.max(0.001, sc));
    });
    boats.forEach((c, i) => {
      const v = clamp01((u - 0.1 - (i % 4) * 0.06) / 0.5);
      c.show = reduced ? (v > 0.5 ? 1 : 0) : Math.max(0, easeOutBack(v));
    });
  }

  // Jump to the true end state at once. With a number, advance that many seconds of scene time instead.
  function skip(seconds) {
    if (typeof seconds === 'number') {
      const step = 1 / 30;
      for (let s = 0; s < seconds; s += step) ctx.stepOnce?.(step);
      return;
    }
    if (!running) run();
    if (reset) {
      reset = null;
      for (const c of crates) {
        c.group.visible = true;
        c.group.scale.setScalar(1);
      }
      for (const c of boats) c.show = 1;
    }
    finishInFlight();
    bossyHandles.forEach((h) => h.cancel?.());
    bossyHandles = [];
    winTimer?.cancel();
    winTimer = null;
    feeder.forEach((n, k) => moveBoat(boatCtl(n), FEEDER[k][0], FEEDER[k][1], WEST, now, 0, true));
    while (ci < cues.length) fire(cues[ci++], true);
    flights.length = 0;
    moves.length = 0;
    squashes.length = 0;
    buntingAt.length = 0;
    for (const s of parts.bunting.spans) s.scale.x = 1;
    for (const c of crates) c.group.scale.setScalar(1);
    windUntil = -1;
    ui?.setPhase(`Loaded · ${loaded.length} crates`);
  }

  function update(dt) {
    now += dt;
    pollSheet();
    if (running) {
      while (ci < cues.length && cues[ci].t <= now) {
        const c = cues[ci++];
        c.t = c.t; // eslint-disable-line no-self-assign
        fire(c, false);
      }
      driveBossy(dt);
    }
    updateReset();
    updateMoves(dt);
    updateFlights();
    updateGold();
    updateBunting();
    updateLamps();
    updateFx(dt);
  }

  // "Close" on the results sheet (or Escape) returns the screen to Ready.
  function pollSheet() {
    if (!done || typeof document === 'undefined') return;
    const open = document.getElementById('results')?.classList.contains('is-in');
    if (open) sheetOpenSeen = true;
    else if (sheetOpenSeen) {
      sheetOpenSeen = false;
      done = false;
      ui?.setStatus('Ready', 'idle');
    }
  }

  function snapshot() {
    const wellStack = crates
      .map((c, i) => ({ i, p: c.group.position, v: c.group.visible }))
      .filter((o) => o.v && Math.abs(o.p.x - WELL[0]) < 0.02 && Math.abs(o.p.z - WELL[1]) < 0.02 && o.p.y > -0.01)
      .sort((a, b) => a.p.y - b.p.y)
      .map((o) => ({ value: crates[o.i].value, y: o.p.y }));
    const cargo = boats.map((c) => ({ n: c.n, hue: c.b.cargoHue, x: c.x, z: c.z, show: c.show }));
    const lit = stage.rulers.filter((r) => r.userData.lit).length;
    const onPallet = crates.filter((c) => c.group.visible && Math.abs(c.group.position.z - 8) < 0.02 && Math.abs(c.group.position.y - PALLET_Y) < 0.02).length;
    return { wellStack, cargo, lit, onPallet, queue: line.slice(), departed: departed.slice(), feeder: feeder.slice() };
  }

  const demo = {
    run,
    update,
    skip,
    snapshot,
    trace,
    get plan() {
      return plan;
    },
    executed,
    timing: TIMING,
    duration: TIMING.intro + 20 + TIMING.settle + TIMING.win,
    length: 40,
    get running() {
      return running;
    },
    get busy() {
      return running || reset !== null || flights.length > 0 || moves.length > 0;
    },
    get now() {
      return now;
    },
    get line() {
      return lineNow;
    },
    reset() {
      setStart();
    },
  };
  void bursts;
  void clamp01;
  void wrap;
  return demo;
}
