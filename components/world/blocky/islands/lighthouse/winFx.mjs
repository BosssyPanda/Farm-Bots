// Signal Lighthouse's win moment, its island half (D14; brief section 6, built for the game: the sample has no win). Starts on the host's
// `run:win`, put back by `run:start`. The brief's four, kept:
//   fireworks   7 from the gallery rail over 4 s, a little camera shake on each burst
//   the wave    a golden wave across the whole island, from the Signal Deck
//   the island  joins in: the lamp posts and windows flash, the gulls take off, the foghorn puffs three rings of mist
//   the flourish "ships answer": the 8 lamps count 0 to 255 in 2.2 s, the beam sends a three-flash pattern, the 3 ships blink back in
//               sequence and sail 6 m toward the island. Then the deck goes back to what the run showed.
// (Bossy's victory loop is the host's.) Reduced motion: no fireworks, wave, gull flight, mist, count or sailing; the windows glow steadily,
// the deck shows 255 for the flourish's time, the beam shows three steady flashes' worth of light for its time and the ships light up in turn.

import * as THREE from 'three';
import { ease, mulberry32 } from '../../shared/util.mjs';
import { launchFirework, FIREWORK_PALETTES } from '../../shared/fx.mjs';

const FIREWORKS = 7;
const FIREWORK_GAP = 0.57;
const COUNT_SECONDS = 2.2;
const FLOURISH_AT = 4.2;
const FLASH_GAP = 0.55;
const BLINK_GAP = 0.5;
const SAIL_METRES = 6;
const SAIL_SECONDS = 5;
const MIST_RINGS = 3;
const MIST_GAP = 1.3;

export function createWinFx({ ctx, pools, materials, flock, ships, deck, anchors, control }) {
  const { tweens, timeline } = ctx;
  const rnd = mulberry32(0x5167a1);
  const state = { flash: 1, beamFlash: 0, windows: 1 };
  let epoch = 0;
  // The flourish waits for the stage to finish showing the run on the deck (control.deckBusy), so it never writes over the run's own result.
  let waiting = null;
  const bell = anchors.foghornBell;
  const bellAt = new THREE.Vector3(bell[0] * 0.5, bell[1] * 0.5, bell[2] * 0.5);

  function mistRing() {
    const count = 22;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      pools.soft.spawn({
        x: bellAt.x, y: bellAt.y, z: bellAt.z, vx: Math.cos(a) * 2.2 + 1.4, vy: 0.2 + rnd() * 0.3, vz: Math.sin(a) * 2.2 + 1.4,
        life: 1.7, size: 0.5, endSize: 1.5, color: new THREE.Color(0.86, 0.9, 0.94), drag: 1.2,
      });
    }
  }

  function reset() {
    epoch += 1;
    waiting = null;
    state.flash = 1;
    state.beamFlash = 0;
    state.windows = 1;
    flock.lift = 0;
    control.beamPulse = 0;
    ships.ships.forEach((s) => {
      s.offset = 0;
    });
    materials.shared.uWave.value.w = 0;
  }

  function flourish(mine, saved, reduced) {
    const lampsAt = (n) => Array.from({ length: 8 }, (_, bit) => (((n >> (7 - bit)) & 1) === 1 ? 'on' : 'off'));
    const show = (n) => deck.set({ ...saved, lamps: lampsAt(n), counter: String(n), counterTone: 'on' }, false);
    const restore = () => mine === epoch && deck.set(saved, false);
    ctx.audio?.play?.('bell');
    if (reduced) {
      show(255);
      timeline.at(COUNT_SECONDS, restore);
    } else {
      const o = { n: 0 };
      let shown = -1;
      tweens.to(o, { n: 255 }, {
        duration: COUNT_SECONDS,
        ease: ease.linear,
        onUpdate: () => {
          const n = Math.round(o.n);
          if (mine !== epoch || n === shown) return;
          shown = n;
          show(n);
        },
        onDone: () => timeline.at(0.6, restore),
      });
    }
    // the beam's three-flash pattern, then the ships answer in turn
    for (let k = 0; k < 3; k++) {
      timeline.at(COUNT_SECONDS * 0.4 + k * FLASH_GAP * 2, () => {
        if (mine !== epoch) return;
        control.beamPulse = 1;
        tweens.to(control, { beamPulse: 0 }, { duration: FLASH_GAP, delay: FLASH_GAP * 0.5, ease: ease.linear });
      });
    }
    const answerAt = COUNT_SECONDS * 0.4 + 3 * FLASH_GAP * 2 + 0.2;
    ships.ships.forEach((s, i) => {
      timeline.at(answerAt + i * BLINK_GAP, () => {
        if (mine !== epoch) return;
        s.blink = 1.6;
        if (reduced) return;
        tweens.to(s, { offset: SAIL_METRES }, { duration: SAIL_SECONDS, ease: ease.inOutSine });
      });
    });
  }

  function start() {
    reset();
    const mine = epoch;
    const reduced = !!ctx.reducedMotion;
    const wave = materials.shared.uWave.value;
    const gallery = ctx.points.gallery;
    if (reduced) {
      state.windows = 2;
      timeline.at(COUNT_SECONDS + 0.8, () => mine === epoch && (state.windows = 1));
    } else {
      const f = { v: 1 };
      tweens.to(f, { v: 2.4 }, { duration: 0.25, ease: ease.outCubic, onUpdate: () => (state.flash = f.v) });
      tweens.to(f, { v: 1 }, { duration: 1.6, delay: 0.3, ease: ease.inOutSine, onUpdate: () => (state.flash = f.v) });
      timeline.at(0.2, () => {
        if (mine !== epoch) return;
        wave.set(0, 5, 0, 1);
        tweens.to(wave, { z: 52 }, { duration: 2.6, ease: ease.outCubic });
        tweens.to(wave, { w: 0 }, { duration: 0.9, delay: 1.9, ease: ease.linear });
      });
      for (let i = 0; i < FIREWORKS; i++) {
        const apex = new THREE.Vector3(-8 + rnd() * 34, 19 + rnd() * 9, -26 + rnd() * 18);
        timeline.at(0.3 + i * FIREWORK_GAP, () => {
          if (mine !== epoch) return;
          ctx.audio?.play?.('firework');
          launchFirework({
            glow: pools.glow,
            at: (d, fn) => timeline.at(d, () => mine === epoch && fn()),
            from: gallery,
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
      // the gulls take off and settle again
      const l = { v: 0 };
      tweens.to(l, { v: 1 }, { duration: 0.7, delay: 0.4, ease: ease.outCubic, onUpdate: () => (flock.lift = l.v) });
      tweens.to(l, { v: 0 }, { duration: 1.6, delay: 3.6, ease: ease.inOutSine, onUpdate: () => (flock.lift = l.v) });
      for (let k = 0; k < MIST_RINGS; k++) timeline.at(0.6 + k * MIST_GAP, () => mine === epoch && mistRing());
    }
    timeline.at(reduced ? 0 : FLOURISH_AT - 1.8, () => {
      if (mine === epoch) waiting = { mine, reduced };
    });
  }

  return {
    start,
    reset,
    get flash() {
      return state.flash;
    },
    get windows() {
      return state.windows;
    },
    update() {
      if (waiting === null || control.deckBusy) return;
      const { mine, reduced } = waiting;
      waiting = null;
      flourish(mine, deck.state, reduced);
    },
    dispose() {},
  };
}
