// The win scene of Harbor Warehouse, taken out of the sample's Run demo so a real run's win plays the same moments (look-samples commit 587a904,
// blocky/islands/harbor/demo.js startWin, startGold, burstGold, unfurl, lampChain, launch, goldWave, burstConfetti). Changes: DH5 (new file: the
// sample's finale cues as one module on the host's timeline; the demo keeps its own copy as written; Bossy's loop is the host's, blockyVictory.ts).
//
// start() plays, at the times the sample's cue list gives (T = the win): at T every boat rings and the kiosk bell, the gulls burst up, the crabs
// wave (living.cheer), the golden wave runs over the island, a gust leans the plants, Bossy goes to his stand; T + 0.3 + i * 0.57 seven fireworks
// from the warehouse roof; T + 1.0 the crane lifts a golden crate; T + 3.5 it bursts into crate-coloured confetti; T + 3.8 + i * 0.3 the bunting
// unfurls along the pier; T + 4.5 + i * 0.35 the lantern glows of the five lamp posts pulse in a chain. reset() puts all of it back (a new run).
// update(dt, now) advances the hoist, the bunting, the lamps and the gust. Reduced motion: no flights, hops or travel; the bunting and the gold
// land at once, the confetti is a quiet few. The host sends no win event while reduced motion is on (blockyVictory.ts: the camera cuts and
// Bossy cheers in place), so these branches play only when reduced motion was on when the island was built and is off by the win.

import * as THREE from 'three';
import { launchFirework, srgb, FIREWORK_PALETTES } from '../../shared/fx.mjs';

const PI = Math.PI;
const ROOF_FIRE = [6, 7.3, -11]; // the warehouse ridge: the fireworks leave from here
/** Where Bossy stands for the win (the sample's WIN_STAND): in the open between the well and the crane. */
export const WIN_STAND = [-1.0, 3.3];
/** The scene ends this long after the win: the camera may come home. */
export const FINALE_SECONDS = 9.0;
const HUE_HEX = [0x2e8b8b, 0xd9a23a, 0x35557a, 0x8c3a32, 0xe8742a, 0xf1e3c6];
const CONFETTI = HUE_HEX.map((h) => srgb(h, 1.15));
const SPARK = srgb(0xffd054, 3.2);
const easeInOut = (t) => -(Math.cos(PI * t) - 1) / 2;
const easeOutBack = (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function createHarborFinale({ ctx, world }) {
  const { parts, living, life, pools, bossy, fx } = world;
  const reduced = !!ctx.reducedMotion;
  const crane = parts.crane;
  const wave = world.materials.shared.uWave.value;
  const boats = living.boats;
  const tmpV = new THREE.Vector3();
  const rnd = (() => {
    let s = 0x2f6e2b2;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();
  const lampGroups = parts.bunting.posts.map((p) => life.glowsNear(p[0], p[1], p[2], 1.3));
  const handles = [];
  const buntingAt = [];
  const lampPulse = [];
  let now = 0;
  let windUntil = -1;
  let gold = -1;
  let active = false;

  const at = (seconds, fn) => {
    handles.push(ctx.timeline.at(seconds, fn));
  };

  function launch(i) {
    const apex = new THREE.Vector3(-18 + rnd() * 34, 13 + rnd() * 8, -22 + rnd() * 22);
    ctx.audio?.play('firework');
    launchFirework({
      glow: pools.glow,
      at: (d, fn) => ctx.timeline.at(d, fn),
      from: new THREE.Vector3(ROOF_FIRE[0], ROOF_FIRE[1], ROOF_FIRE[2]),
      apex,
      palette: FIREWORK_PALETTES[i % FIREWORK_PALETTES.length],
      rnd,
      onBurst: () => {
        if (!reduced) ctx.rig?.addTrauma?.(0.22);
      },
    });
  }
  function goldWave() {
    wave.set(0, 5, 0, 1);
    handles.push(ctx.tweens.to(wave, { z: 52 }, { duration: 2.6, ease: (u) => 1 - Math.pow(1 - u, 3) }));
    handles.push(ctx.tweens.to(wave, { w: 0 }, { duration: 0.9, delay: 1.9 }));
  }
  function burstConfetti() {
    crane.crate.getWorldPosition(tmpV);
    const n = reduced ? 30 : 110;
    for (let i = 0; i < n; i++) {
      const a = rnd() * PI * 2;
      const sp = reduced ? 0.6 + rnd() * 0.8 : 2.2 + rnd() * 4.6;
      const up = reduced ? 0.3 : 2 + rnd() * 5.5;
      pools.solid.spawn({
        x: tmpV.x + (rnd() - 0.5) * 0.5, y: tmpV.y + 0.6 + rnd() * 0.6, z: tmpV.z + (rnd() - 0.5) * 0.5,
        vx: Math.cos(a) * sp, vy: up, vz: Math.sin(a) * sp,
        life: reduced ? 2.4 : 3.2, size: 0.13, endSize: 0.1, color: CONFETTI[i % 6], gravity: reduced ? 0.8 : 4.2, drag: 0.35, spin: 6,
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
  function startGold() {
    crane.showGold(true);
    if (reduced) {
      living.setGoldLift(1);
      return;
    }
    gold = now;
    for (const d of [0, 0.45, 0.9]) ctx.audio?.play('chain', { delay: d });
  }
  function burstGold() {
    crane.showGold(false);
    living.setGoldLift(0);
    gold = -1;
    burstConfetti();
    ctx.audio?.play('firework');
  }
  function unfurl(i) {
    const s = parts.bunting.spans[i];
    s.visible = true;
    if (reduced) {
      s.scale.x = 1;
      return;
    }
    buntingAt.push({ i, t0: now, dur: 0.55 });
  }
  function lampChain(i) {
    if (!reduced) lampPulse[i] = { t0: now };
  }

  function ringAll() {
    for (const c of boats) {
      if (c.show <= 0) continue;
      living.ringBoat(c);
      ctx.audio?.play('shipbell', { delay: (c.n % 3) * 0.05, pitch: 0.9 + c.n * 0.05 });
    }
    living.ringKiosk(2, 0.35);
  }

  function start() {
    reset();
    active = true;
    ctx.audio?.play('fanfare', { delay: 0.15 });
    living.cheer(true);
    for (let k = 0; k < 3; k++) at(0.6 + k * 0.8, ringAll);
    living.burstGulls(now);
    windUntil = now + 3.4;
    goldWave();
    bossy.moveTo(WIN_STAND[0], WIN_STAND[1], 0.6);
    handles.push(ctx.tweens.to(bossy.state, { lift: 0.3 }, { duration: 0.5 }));
    for (let i = 0; i < 7; i++) at(0.3 + i * 0.57, () => launch(i));
    at(1.0, startGold);
    at(3.5, burstGold);
    for (let i = 0; i < 4; i++) at(3.8 + i * 0.3, () => unfurl(i));
    for (let i = 0; i < 5; i++) at(4.5 + i * 0.35, () => lampChain(i));
    at(FINALE_SECONDS, () => {
      active = false;
    });
  }

  /** Everything the scene changed goes back to the island at rest. */
  function reset() {
    for (const h of handles.splice(0)) h.cancel?.();
    buntingAt.length = 0;
    lampPulse.length = 0;
    for (const s of parts.bunting.spans) {
      s.visible = false;
      s.scale.x = 0.001;
    }
    crane.showGold(false);
    living.setGoldLift(0);
    gold = -1;
    for (const group of lampGroups) for (const g of group) life.setGlowPower(g, 1);
    wave.w = 0;
    windUntil = -1;
    living.cheer(false);
    active = false;
  }

  function update(dt, t) {
    now = t;
    if (gold >= 0) living.setGoldLift(easeInOut(clamp01((now - gold) / 2.4)));
    for (let k = buntingAt.length - 1; k >= 0; k--) {
      const b = buntingAt[k];
      const u = (now - b.t0) / b.dur;
      const s = parts.bunting.spans[b.i];
      if (u >= 1) {
        s.scale.x = 1;
        buntingAt.splice(k, 1);
      } else if (u >= 0) s.scale.x = Math.max(0.001, easeOutBack(clamp01(u)) * 0.999);
    }
    for (let i = 0; i < lampPulse.length; i++) {
      const l = lampPulse[i];
      if (!l || l.t0 < 0) continue;
      const u = (now - l.t0) / 1.0;
      const k = u >= 1 || u < 0 ? 0 : Math.sin(PI * u);
      for (const g of lampGroups[i]) life.setGlowPower(g, 1 + 1.4 * k);
      if (u >= 1) l.t0 = -1;
    }
    const gust = windUntil > now ? 1 : 0;
    fx.windBoost += ((gust ? (reduced ? 0.25 : 0.85) : 0) - fx.windBoost) * Math.min(1, dt * 3);
  }

  return {
    start,
    reset,
    update,
    get busy() {
      return active || buntingAt.length > 0 || gold >= 0 || windUntil > now;
    },
  };
}
