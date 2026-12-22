// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/demo.js). Changes: D0, D11, D16 (the town's dress is `world.dress`, since the island itself arrives as arrays). To re-sync: copy the file again and re-apply the named changes.
// Market Town's sorting demo (replaces the stand-in demo of stage 1). It plays the REAL trace of the bubble sort written on
// the clipboard (screen.js) on the 12 stacks of the Sorting Row, on the starting heights 5,2,7,1,8,3,6,4,2,7,5,3:
// every comparison, every swap, every pass, in the order the code would do them (sortTrace.js). Nothing is faked.
//
// This file holds no three.js. It drives plain groups (position, rotation, scale, visible) that index.js, stage.js,
// cast.js and moveParts.js built, plus Bossy, the UI and the sound, so tools/market-demo-check.mjs can run it in node.
//
//   run()      Run: (a quick shuffle back to the starting order if the row is not already there), then intro, sort, win, sheet
//   skip()     jump to the true end state at once (the results sheet is shown)
//   skip(s)    with a number: advance s seconds of scene time (the picture tools use this on Home Farm too)
//   snapshot() what is on the stage right now, read back from the objects: heights by slot, plate numbers, gold trays, pennants
//
// Clipboard lines (1 comment, 2 swapped = true, 3 while, 4 swapped = false, 5 for, 6 if, 7 drone.swap, 8 swapped = true, 9-11 braces).

import { bubbleTrace, planTimes } from './sortTrace.mjs';
import { STAGE, slotX } from './stageSpec.mjs';
import { TRAY } from './stageGeometry.mjs';

export const TIMING = { intro: 0.9, sort: 16.9, settle: 0.3, win: 3.9, shuffle: 0.9, shuffleReduced: 0.2, tail: 9 };
const LINES_OF_CODE = 11;
const XP = 60; // the same XP line as Home Farm
const PI = Math.PI;
const CRATE = 0.5;
const FRONT = 0.9; // metres the tray that goes in front swings toward the camera
const BACK = 0.6; // and the one that goes behind swings away (1.5 m apart at the middle: trays are 1.4 m deep)
const WIN_STAND = [0, STAGE.trayZ + 2.6]; // where Bossy stands for his victory loop

const lin = (v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const rgb = (r, g, b, k = 1) => ({ r: lin(r) * k, g: lin(g) * k, b: lin(b) * k });
const DUST = rgb(205, 196, 178);
const SPARK = rgb(255, 208, 84, 3.2);
const FLAGS = [rgb(47, 143, 139), rgb(240, 169, 58), rgb(122, 59, 94), rgb(247, 244, 238)];
const easeInOut = (t) => -(Math.cos(PI * t) - 1) / 2;
const easeOutBack = (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function createMarketDemo(ctx) {
  const world = ctx.world;
  const { stage, bossy, living, parts, pools, fx } = world;
  const ui = ctx.ui;
  const audio = ctx.audio;
  const bus = ctx.bus;
  const reduced = !!ctx.reducedMotion;
  const n = STAGE.slots;
  const start = STAGE.start;
  const trace = bubbleTrace(start);
  const plan = planTimes(trace, TIMING.sort);
  const stacks = stage.stacks;
  const slotXs = Array.from({ length: n }, (_, i) => slotX(i));
  const rnd = (() => {
    let s = 0x2f6e2b1;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();

  // ---- state -------------------------------------------------------------------------------------------------------
  let now = 0; // scene seconds, always counting
  let running = false;
  let base = 0; // `now` at the moment Run was pressed
  let cues = [];
  let ci = 0;
  let dirty = false; // the row is not in its starting state
  let sheetOpenSeen = false;
  let done = false; // a run has finished and its sheet is up (or was up)
  const order = stacks.map((_, i) => i); // order[slot] = index of the stack standing in that slot
  const settled = new Array(n).fill(false); // by stack index
  const executed = { compares: [], swaps: [], passes: 0 };
  let swapsSoFar = 0;
  let curStep = null;
  let curDur = 0.5;
  let bossyFree = false; // true while the victory loop owns Bossy
  let bossyHandles = [];
  let winTimer = null;
  let shuffle = null;
  const swapQueue = []; // swaps in flight, oldest first (a stack bubbling along is in two of them at the frame a swap ends)
  const penState = parts.pennants.map(() => ({ from: 0, to: 0, t0: 0, dur: 0.35 }));
  let penTarget = 0;
  const popAt = new Float64Array(n).fill(-1);
  const hopAt = new Float64Array(n).fill(-1);
  const lidUntil = new Float64Array(n).fill(-1);
  let streamUntil = -1;
  let windUntil = -1;
  let lastTick = -1;
  let lastKnock = -1;

  const heightOf = (stackIdx) => stacks[stackIdx].height;
  const place = (idx, slot, y = 0, z = STAGE.trayZ) => stacks[idx].group.position.set(slotXs[slot], y, z);

  function setBoardStart() {
    for (let i = 0; i < n; i++) {
      order[i] = i;
      settled[i] = false;
      place(i, i);
      stacks[i].tray.visible = true;
      parts.goldTrays[i].visible = false;
      parts.lids[i].visible = false;
      stacks[i].group.visible = true;
      stacks[i].crates.scale.y = 1;
      stage.plates[i].set(start[i]);
      stage.plates[i].group.scale.setScalar(1);
    }
    parts.pennants.forEach((g, k) => {
      g.rotation.y = 0;
      penState[k].from = penState[k].to = 0;
    });
    penTarget = 0;
    swapsSoFar = 0;
    dirty = false;
  }

  // ---- small effects ---------------------------------------------------------------------------------------------------
  function dust(x, z) {
    if (reduced || !pools) return;
    for (let k = 0; k < 6; k++) {
      pools.solid.spawn({
        x: x + (rnd() - 0.5) * 1.2, y: 0.06, z: z + (rnd() - 0.5) * 1.2,
        vx: (rnd() - 0.5) * 1.6, vy: 0.7 + rnd() * 0.9, vz: (rnd() - 0.5) * 1.6,
        life: 0.5, size: 0.09, endSize: 0.02, color: DUST, gravity: 2.6, drag: 1.2,
      });
    }
  }
  function sparkle(x, y, z) {
    if (reduced || !pools) return;
    for (let k = 0; k < 12; k++) {
      pools.glow.spawn({
        x: x + (rnd() - 0.5) * 1.2, y, z: z + (rnd() - 0.5) * 1.2,
        vx: (rnd() - 0.5) * 1.2, vy: 0.9 + rnd() * 1.4, vz: (rnd() - 0.5) * 1.2,
        life: 0.8, size: 0.13, endSize: 0.02, color: SPARK, gravity: 1.2, drag: 0.5,
      });
    }
  }
  function tick() {
    if (now - lastTick < 0.07) return;
    lastTick = now;
    audio?.play('tick');
  }
  function knock() {
    if (now - lastKnock < 0.09) return;
    lastKnock = now;
    audio?.play('knock');
  }
  function pop(slot) {
    if (!reduced) popAt[slot] = now;
  }

  function setLine(l) {
    ui?.setLine(l);
  }
  function setPhase(text) {
    ui?.setPhase(text);
  }
  function tag() {
    const plural = swapsSoFar === 1 ? 'swap' : 'swaps';
    const word = curStep && curStep.pass === 1 ? `Pass 1 of ${trace.passes}` : 'Sorting';
    return `${word} · ${swapsSoFar} ${plural}`;
  }

  // ---- gold trays (a settled stack) --------------------------------------------------------------------------------------
  function settleStack(idx, instant) {
    if (settled[idx]) return;
    settled[idx] = true;
    stacks[idx].tray.visible = false;
    parts.goldTrays[idx].visible = true;
    if (!instant) {
      const p = stacks[idx].group.position;
      sparkle(p.x, TRAY.top + 0.1, p.z);
    }
  }

  // ---- Bossy hovers above the pair being compared -----------------------------------------------------------------------
  function driveBossy(dt) {
    if (bossyFree) return;
    const st = bossy.state;
    let tx = (slotXs[0] + slotXs[1]) / 2;
    let top = TRAY.top + CRATE * 2;
    if (curStep) {
      tx = (slotXs[curStep.i] + slotXs[curStep.i + 1]) / 2;
      const hl = heightOf(order[curStep.i]);
      const hr = heightOf(order[curStep.i + 1]);
      top = TRAY.top + CRATE * Math.max(hl, hr);
    }
    const rate = curStep ? Math.min(45, Math.max(6, 2.6 / curDur)) : 4;
    const k = 1 - Math.exp(-rate * dt);
    st.x += (tx - st.x) * k;
    st.z += (STAGE.trayZ - st.z) * (1 - Math.exp(-6 * dt));
    st.lift += (Math.max(0, top + 0.4 - 0.54) - st.lift) * (1 - Math.exp(-8 * dt));
  }

  // ---- the compare mark and the line on the clipboard --------------------------------------------------------------------
  function showBracket(i) {
    parts.bracket.visible = true;
    parts.bracket.position.set((slotXs[i] + slotXs[i + 1]) / 2, 0, STAGE.trayZ);
  }

  // ---- one swap: the two trays slide past each other in two shallow arcs --------------------------------------------------
  function startSwap(step, t0, dur, instant) {
    const i = step.i;
    const a = order[i];
    const b = order[i + 1];
    order[i] = b;
    order[i + 1] = a;
    if (instant) {
      place(a, i + 1);
      place(b, i);
      stage.plates[i].set(heightOf(b));
      stage.plates[i + 1].set(heightOf(a));
      return;
    }
    swapQueue.push({ a, b, i, t0, dur, landed: false });
  }
  function finishSwap(s) {
    place(s.a, s.i + 1);
    place(s.b, s.i);
    stacks[s.a].group.visible = true;
    stacks[s.b].group.visible = true;
    stage.plates[s.i].set(heightOf(s.b));
    stage.plates[s.i + 1].set(heightOf(s.a));
    pop(s.i);
    pop(s.i + 1);
    if (!s.landed) {
      s.landed = true;
      knock();
      dust(slotXs[s.i], STAGE.trayZ);
      dust(slotXs[s.i + 1], STAGE.trayZ);
    }
  }
  function updateSwaps() {
    while (swapQueue.length && (now - swapQueue[0].t0) / swapQueue[0].dur >= 1) finishSwap(swapQueue.shift());
    for (const s of swapQueue) {
      const u = (now - s.t0) / s.dur;
      if (u < 0) continue;
      const A = stacks[s.a].group; // was in slot i, goes to slot i + 1
      const B = stacks[s.b].group; // was in slot i + 1, goes to slot i
      if (reduced) {
        // a 0.15 s fade between the two positions: both stacks leave the old place, and arrive in the new one
        const hide = u > 0.3 && u < 0.7;
        A.visible = B.visible = !hide;
        const arrived = u >= 0.5;
        A.position.set(slotXs[arrived ? s.i + 1 : s.i], 0, STAGE.trayZ);
        B.position.set(slotXs[arrived ? s.i : s.i + 1], 0, STAGE.trayZ);
        continue;
      }
      const e = easeInOut(u);
      const arc = Math.sin(PI * e);
      // the taller stack goes behind, so the shorter one is never hidden while it hops across
      const aBehind = heightOf(s.a) >= heightOf(s.b);
      A.position.set(slotXs[s.i] + (slotXs[s.i + 1] - slotXs[s.i]) * e, arc * (aBehind ? 0.12 : 0.34), STAGE.trayZ + (aBehind ? -BACK : FRONT) * arc);
      B.position.set(slotXs[s.i + 1] + (slotXs[s.i] - slotXs[s.i + 1]) * e, arc * (aBehind ? 0.34 : 0.12), STAGE.trayZ + (aBehind ? FRONT : -BACK) * arc);
    }
  }

  // ---- the ledger pennants flip over one by one as a tally -------------------------------------------------------------------
  function setPennants(count) {
    for (let k = penTarget; k < Math.min(count, penState.length); k++) {
      const p = penState[k];
      p.from = parts.pennants[k].rotation.y;
      p.to = PI;
      p.t0 = now + (k - penTarget) * 0.04;
      p.dur = reduced ? 1e-3 : 0.38;
    }
    penTarget = Math.max(penTarget, Math.min(count, penState.length));
  }
  function updatePennants() {
    for (let k = 0; k < penState.length; k++) {
      const p = penState[k];
      if (p.from === p.to) continue;
      const u = clamp01((now - p.t0) / p.dur);
      const g = parts.pennants[k];
      g.rotation.y = p.from + (p.to - p.from) * (u < 0 ? 0 : easeInOut(u));
      if (u >= 1) {
        g.rotation.y = p.to;
        p.from = p.to;
      }
    }
  }

  // ---- the quick shuffle back to the starting order (Run again) --------------------------------------------------------------
  function beginShuffle() {
    const dur = reduced ? TIMING.shuffleReduced : TIMING.shuffle;
    shuffle = { t0: now, dur, moved: new Array(n).fill(false), slotAt: order.slice() };
    // stacks[k] is standing in slot j: remember j so the shuffle sweeps from left to right
    shuffle.rank = new Array(n);
    for (let j = 0; j < n; j++) shuffle.rank[order[j]] = j;
    for (let k = 0; k < penState.length; k++) {
      const p = penState[k];
      p.from = parts.pennants[k].rotation.y;
      p.to = 0;
      p.t0 = now + k * 0.02;
      p.dur = reduced ? 1e-3 : 0.3;
    }
    penTarget = 0;
    parts.bracket.visible = false;
  }
  function finishShuffle() {
    setBoardStart();
    shuffle = null;
  }
  function updateShuffle() {
    if (!shuffle) return;
    const dur = shuffle.dur;
    const u = (now - shuffle.t0) / dur;
    if (u >= 1) {
      finishShuffle();
      return;
    }
    for (let k = 0; k < n; k++) {
      const g = stacks[k].group;
      if (reduced) {
        const hide = u > 0.25 && u < 0.75;
        g.visible = !hide;
        if (u >= 0.5 && !shuffle.moved[k]) moveToStart(k);
        continue;
      }
      const delay = (shuffle.rank[k] / (n - 1)) * 0.34;
      const v = (u - delay) / 0.33; // 0..1 sinking, 1..2 rising
      const crates = stacks[k].crates;
      if (v <= 0) continue;
      if (v < 1) {
        crates.scale.y = 1 - 0.98 * easeInOut(v);
      } else {
        if (!shuffle.moved[k]) moveToStart(k);
        crates.scale.y = 0.02 + 0.98 * easeOutBack(clamp01(v - 1));
      }
    }
  }
  function moveToStart(k) {
    shuffle.moved[k] = true;
    place(k, k);
    order[k] = k;
    stacks[k].tray.visible = true;
    parts.goldTrays[k].visible = false;
    parts.lids[k].visible = false;
    settled[k] = false;
    stacks[k].group.visible = true;
    stage.plates[k].set(start[k]);
    if (reduced) stacks[k].crates.scale.y = 1;
  }

  // ---- the golden wave, the bunting and the win ---------------------------------------------------------------------------------
  function waveSlot(j, instant) {
    const idx = order[j];
    settleStack(idx, true);
    if (instant) return;
    parts.lids[idx].visible = true;
    lidUntil[idx] = now + 0.6;
    if (!reduced) hopAt[idx] = now;
    sparkle(slotXs[j], TRAY.top + CRATE * heightOf(idx) + 0.1, STAGE.trayZ);
  }
  function updateFx(dt) {
    for (let k = 0; k < n; k++) {
      if (lidUntil[k] >= 0 && now > lidUntil[k]) {
        parts.lids[k].visible = false;
        lidUntil[k] = -1;
      }
      if (hopAt[k] >= 0) {
        const u = (now - hopAt[k]) / 0.45;
        const g = stacks[k].group;
        if (u >= 1) {
          g.position.y = 0;
          hopAt[k] = -1;
        } else if (u >= 0) {
          g.position.y = 0.24 * Math.sin(PI * u);
        }
      }
      if (popAt[k] >= 0) {
        const u = (now - popAt[k]) / 0.25;
        const sc = stage.plates[k].group.scale;
        if (u >= 1) {
          sc.setScalar(1);
          popAt[k] = -1;
        } else if (u >= 0) {
          sc.setScalar(1 + 0.16 * Math.sin(PI * u));
        }
      }
    }
    // bunting: the baked flags cannot flap, so the wind blows harder over the island's plants and flag-coloured streamers
    // fly off the four lines for about three seconds
    const gust = windUntil > now ? 1 : 0;
    fx.windBoost += ((gust ? (reduced ? 0.25 : 0.85) : 0) - fx.windBoost) * Math.min(1, dt * 3);
    if (streamUntil > now && !reduced && pools && world.dress?.lines) {
      const lines = world.dress.lines;
      let want = dt * 36;
      while (want > 0) {
        if (want < 1 && rnd() > want) break;
        want -= 1;
        const L = lines[(rnd() * lines.length) | 0];
        const s = rnd();
        pools.solid.spawn({
          x: (L.a[0] + (L.b[0] - L.a[0]) * s) * 0.5, y: (L.a[1] + (L.b[1] - L.a[1]) * s) * 0.5 - 0.5, z: (L.a[2] + (L.b[2] - L.a[2]) * s) * 0.5,
          vx: 2.2 + rnd() * 2.6, vy: 0.3 + rnd() * 1.1, vz: (rnd() - 0.5) * 1.6,
          life: 1.8, size: 0.14, endSize: 0.1, color: FLAGS[(rnd() * 4) | 0], gravity: 0.25, drag: 0.35, spin: 5,
        });
      }
    }
  }

  function startWin(instant) {
    if (instant) {
      for (let j = 0; j < n; j++) settleStack(order[j], true);
      setPennants(penState.length);
      for (const p of penState) p.dur = 1e-3;
      for (let k = 0; k < penState.length; k++) {
        parts.pennants[k].rotation.y = PI;
        penState[k].from = penState[k].to = PI;
      }
      ctx.rig?.pullBackWin();
      living.cheer(true);
      bossyFree = true;
      bossy.state.x = WIN_STAND[0];
      bossy.state.z = WIN_STAND[1];
      bossy.state.lift = 0;
      bossy.cheer(true);
      return;
    }
    setLine(null);
    ui?.setStatus('Sorted', 'running');
    setPhase(`Sorted · ${swapsSoFar} swaps`);
    parts.bracket.visible = false;
    ctx.rig?.pullBackWin();
    audio?.play('fanfare', { delay: 0.15 });
    for (let k = 0; k < 3; k++) audio?.play('bell', { delay: k * 0.95 });
    living.ringBell(3, 0.95);
    living.burst(ctx.time?.t ?? now);
    living.cheer(true);
    windUntil = now + 3.2;
    streamUntil = now + 2.6;
    bossyFree = true;
    bossyHandles.push(bossy.moveTo(WIN_STAND[0], WIN_STAND[1], 0.6));
    bossyHandles.push(ctx.tweens.to(bossy.state, { lift: 0.3 }, { duration: 0.5 }));
    if (!reduced) {
      winTimer = ctx.timeline.at(0.75, () => bossy.victoryLoop(1.6, 2.6, () => bossy.cheer(true)));
    } else {
      bossy.cheer(true);
    }
  }

  function showSheet(seconds) {
    ui?.setStatus('Passed', 'pass');
    setPhase('');
    ui?.showResults({
      title: 'Challenge passed',
      lines: [
        { label: 'Stacks sorted', value: n },
        { label: 'Swaps', value: trace.swaps },
        { label: 'Passes', value: trace.passes },
        { label: 'Time', value: `${seconds.toFixed(1)} s` },
        { label: 'Lines of code', value: LINES_OF_CODE },
      ],
      xp: XP,
    });
    sheetOpenSeen = false;
  }

  // ---- the cue list: the whole run laid out in time once, then played in order ------------------------------------------------
  function buildCues(offset) {
    const list = [];
    const add = (t, kind, a = 0) => list.push({ t, kind, a });
    for (const st of plan.steps) {
      const t = offset + st.t0;
      add(t, 'step', st.n);
      if (st.swap) {
        add(t + st.dur * 0.35, 'swap', st.n);
        if (st.dur >= 0.25) add(t + st.dur * 0.78, 'line8', st.n);
      } else if (st.dur >= 0.25) {
        add(t + st.dur * 0.3, 'tick', st.n);
      }
      if (st.pass === 1 && st.i === 0) {
        add(t + 0.02, 'line4', st.n);
        add(t + st.dur * 0.14, 'line5', st.n);
        add(t + st.dur * 0.27, 'line6', st.n);
      }
    }
    for (const pe of plan.passEnds) add(offset + pe.t, 'pass', pe.pass);
    const winT = offset + plan.length + TIMING.settle;
    add(winT, 'win');
    for (let j = 0; j < n; j++) add(winT + 0.1 + j * 0.11, 'wave', j);
    add(winT + TIMING.win, 'sheet');
    list.sort((x, y) => x.t - y.t);
    return { list, winT, sheetT: winT + TIMING.win };
  }

  function fire(c, instant) {
    switch (c.kind) {
      case 'step': {
        const st = plan.steps[c.a];
        curStep = st;
        curDur = st.dur;
        executed.compares.push({ pass: st.pass, i: st.i, swap: st.swap });
        if (st.i === 0) {
          executed.passes = st.pass;
          if (!instant) {
            ui?.setStatus(st.pass === 1 ? `Pass 1 of ${trace.passes}` : 'Sorting', 'running');
            setPhase(tag());
          }
        }
        if (instant) break;
        showBracket(st.i);
        if (!(st.pass === 1 && st.i === 0)) setLine(6);
        if (!st.swap && st.dur < 0.25) tick();
        break;
      }
      case 'tick':
        tick();
        break;
      case 'line4':
        setLine(4);
        break;
      case 'line5':
        setLine(5);
        break;
      case 'line6':
        setLine(6);
        break;
      case 'line8':
        setLine(8);
        break;
      case 'swap': {
        const st = plan.steps[c.a];
        executed.swaps.push({ pass: st.pass, i: st.i });
        swapsSoFar += 1;
        dirty = true;
        startSwap(st, c.t, st.dur * 0.65, instant);
        if (!instant) {
          setLine(7);
          setPhase(tag());
          tick();
        }
        setPennants(Math.floor(((st.n + 1) / plan.steps.length) * penState.length));
        break;
      }
      case 'pass': {
        dirty = true;
        const slot = n - c.a;
        if (slot >= 0 && slot < n) settleStack(order[slot], instant);
        setPennants(Math.floor((plan.steps.filter((s) => s.pass <= c.a).length / plan.steps.length) * penState.length));
        break;
      }
      case 'win':
        startWin(instant);
        break;
      case 'wave':
        waveSlot(c.a, instant);
        break;
      case 'sheet':
        finishSheet(instant);
        break;
      default:
    }
  }

  let sheetSeconds = 0;
  function finishSheet() {
    running = false;
    done = true;
    living.cheer(false);
    bossyFree = false;
    parts.bracket.visible = false;
    ui?.setLine(null);
    showSheet(sheetSeconds);
  }

  // ---- public ------------------------------------------------------------------------------------------------------------------
  function run() {
    if (running) return;
    running = true;
    done = false;
    for (const h of bossyHandles) h.cancel?.();
    bossyHandles = [];
    winTimer?.cancel();
    winTimer = null;
    bossyFree = false;
    curStep = null;
    curDur = 0.5;
    executed.compares = [];
    executed.swaps = [];
    executed.passes = 0;
    swapsSoFar = 0;
    while (swapQueue.length) finishSwap(swapQueue.shift());
    living.cheer(false);
    bus?.emit('run:start', {});
    bossy.cheer(false);
    ui?.setLine(null);
    setPhase('');
    base = now;
    let offset = TIMING.intro;
    if (dirty) {
      beginShuffle();
      offset += reduced ? TIMING.shuffleReduced : TIMING.shuffle;
    } else {
      parts.bracket.visible = false;
    }
    const built = buildCues(base + offset);
    cues = built.list;
    ci = 0;
    sheetSeconds = TIMING.intro + plan.length + TIMING.settle; // sorting time, without the shuffle
    demo.duration = built.sheetT - base;
    demo.length = TIMING.intro + plan.length + TIMING.settle + TIMING.tail;
  }

  // Jump to the true end state at once. With a number, advance that many seconds of scene time instead.
  function skip(seconds) {
    if (typeof seconds === 'number') {
      const step = 1 / 30;
      for (let s = 0; s < seconds; s += step) ctx.stepOnce?.(step);
      return;
    }
    if (!running) run();
    if (shuffle) finishShuffle();
    while (swapQueue.length) finishSwap(swapQueue.shift());
    bossyHandles.forEach((h) => h.cancel?.());
    bossyHandles = [];
    winTimer?.cancel();
    winTimer = null;
    while (ci < cues.length) {
      const c = cues[ci++];
      fire(c, true);
    }
    while (swapQueue.length) finishSwap(swapQueue.shift());
    for (let k = 0; k < n; k++) {
      lidUntil[k] = -1;
      hopAt[k] = -1;
      popAt[k] = -1;
      stacks[k].group.position.y = 0; // a stack caught mid-hop must not stay raised
      parts.lids[k].visible = false;
      stage.plates[k].group.scale.setScalar(1);
    }
    parts.bracket.visible = false;
    windUntil = streamUntil = -1;
  }

  function update(dt) {
    now += dt;
    pollSheet();
    if (running) {
      if (shuffle) updateShuffle();
      while (ci < cues.length && cues[ci].t <= now) fire(cues[ci++], false);
      driveBossy(dt);
    }
    updateSwaps();
    updatePennants();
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
    const heights = [];
    const plates = [];
    const gold = [];
    for (let i = 0; i < n; i++) {
      const idx = stacks.findIndex((s) => Math.abs(s.group.position.x - slotXs[i]) < 0.02);
      heights.push(idx < 0 ? -1 : stacks[idx].height);
      gold.push(idx >= 0 && parts.goldTrays[idx].visible && !stacks[idx].tray.visible);
      plates.push(stage.plates[i].value);
    }
    const flipped = parts.pennants.filter((g) => Math.abs(g.rotation.y - PI) < 1e-6).length;
    return { heights, plates, gold, flipped };
  }

  const demo = {
    run,
    update,
    skip,
    snapshot,
    trace,
    plan,
    executed,
    timing: TIMING,
    duration: TIMING.intro + plan.length + TIMING.settle + TIMING.win,
    length: TIMING.intro + plan.length + TIMING.settle + TIMING.tail,
    get running() {
      return running;
    },
    get busy() {
      return running || shuffle !== null || swapQueue.length > 0;
    },
    // for the check tool
    get now() {
      return now;
    },
    reset() {
      setBoardStart();
    },
  };
  return demo;
}
