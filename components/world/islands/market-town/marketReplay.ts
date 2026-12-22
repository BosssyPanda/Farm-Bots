/**
 * How a run plays on the Sorting Row (Market Town's stage module). Every challenge on this island is a method the tests call
 * with arrays, so the stage shows what the engine really sent and nothing more (rowData.ts decides which array, and what
 * fits the 12 stalls):
 * - A shelf run (tidy-the-stalls, pick-the-best): the shelf's items are the 12 stacks' heights and their number plates;
 *   each real swap frame slides the two stacks past each other in the sample's shallow arcs, each compare frame puts the gold
 *   bracket round the pair; Bossy hovers above the pair; the ledger pennants flip as swaps are counted.
 * - A ledger run (fast-market): the real probe frames, each lifting the probed stack with a gold lid.
 * - Any other array method: the array as the case passed it, then (only when the engine returned an int[] that fits) the
 *   sample's shuffle to the returned array. The engine sends no in-between steps for these, so none are shown.
 * - A case the Row cannot show: the stacks and plates go quiet (empty trays); the results board has the call.
 * The win (bus "run:win"): the golden wave along the row, as the sample's. Reduced motion: no arcs, hops or pops; the same
 * states land at once and a gold lid marks a probe. Look-samples commit 3541bc7, blocky/islands/market/demo.js.
 */
import type { MarketWorld } from "@/components/world/blocky/islands/market/world.mjs";
import { TRAY } from "@/components/world/blocky/islands/market/stageGeometry.mjs";
import { STAGE, slotX } from "@/components/world/blocky/islands/market/stageSpec.mjs";
import type { Cancelable } from "@/components/world/blocky/shared/util.mjs";
import type { IslandReply, IslandStage, IslandStageHost } from "@/components/world/host/islandScene";
import type { ReplayClock } from "@/components/world/host/replayDriver";
import type { Frame } from "@/lib/sim/types";
import { heightsOf, planRow, ROW_SLOTS, type RowPlan } from "./rowData";

/** What the stage reads from the playback store's FarmModel beyond the drone's clock. */
export interface RowClock extends ReplayClock {
  readonly shelf: ReadonlyArray<number> | null;
}

const PI = Math.PI;
const CRATE = 0.5;
const FRONT = 0.9;
const BACK = 0.6;
const HOP_SECONDS = 0.45;
const POP_SECONDS = 0.25;
const WAVE_GAP_SECONDS = 0.09;
const LID_SECONDS = 0.6;
const SHUFFLE_SECONDS = 0.9;
const PENNANTS = 15;
/** One frame at 1x, until the clock's own pace is measured (playbackController.ts). */
const FIRST_STEP_SECONDS = 0.15;
const STEP_SECONDS = Object.freeze({ min: 0.06, max: 0.6 });

const easeInOut = (t: number): number => -(Math.cos(PI * t) - 1) / 2;
const easeOutBack = (t: number): number => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

interface Swap {
  readonly a: number;
  readonly b: number;
  readonly i: number;
  readonly j: number;
  readonly t0: number;
  readonly dur: number;
}

interface Shuffle {
  readonly t0: number;
  readonly to: ReadonlyArray<number>;
  swapped: boolean;
}

export function isMarketWorld(world: unknown): world is MarketWorld {
  return typeof world === "object" && world !== null && "stage" in world && "parts" in world && "living" in world;
}

/** The stacks' order after the swap frames up to `index`: slot to stack. Frames other than swaps move nothing. */
export function slotsAfter(frames: ReadonlyArray<Frame>, count: number, index: number): number[] {
  const slots = Array.from({ length: count }, (_, k) => k);
  for (let at = 0; at <= index && at < frames.length; at += 1) {
    const frame = frames[at];
    if (frame.a !== "swap") continue;
    const { i, j } = frame as Frame & { i: number; j: number };
    if (i < count && j < count) [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  return slots;
}

export function createMarketStage(host: IslandStageHost): IslandStage {
  const world = host.world;
  if (!isMarketWorld(world)) throw new TypeError(`island "${host.payload.islandId}" gave the Market Town stage a world without a Sorting Row`);
  const { stage, parts, bossy, control } = world;
  const slotXs = Array.from({ length: ROW_SLOTS }, (_, k) => slotX(k));
  const heightOf = (stack: number): number => stage.stacks[stack].height;

  let shownClock: RowClock | null = null;
  let reply: IslandReply | null = null;
  let plan: RowPlan | null = null;
  let shownIndex = -2;
  let slotStack: number[] = [];
  let startValues: ReadonlyArray<number> = [];
  let swaps: Swap[] = [];
  let shuffle: Shuffle | null = null;
  let reduced = false;
  let won = false;
  let lastNow = 0;
  let advancedAt = 0;
  let stepSeconds = FIRST_STEP_SECONDS;
  let waves: Cancelable[] = [];
  const hopAt = new Array<number>(ROW_SLOTS).fill(-1);
  const popAt = new Array<number>(ROW_SLOTS).fill(-1);
  const lidUntil = new Array<number>(ROW_SLOTS).fill(-1);
  let hover = { x: slotXs[0], top: TRAY.top + CRATE * 2 };

  const stackOfSlot = (slot: number): number => slotStack[slot];
  const place = (stack: number, slot: number, y = 0, z: number = STAGE.trayZ): void => {
    stage.stacks[stack].group.position.set(slotXs[slot], y, z);
  };

  /** Every stack, plate, tray, lid and pennant back to what a stage at rest shows (the sample's resting order). */
  function rest(): void {
    for (let k = 0; k < ROW_SLOTS; k += 1) {
      const s = stage.stacks[k];
      s.setHeight(STAGE.start[k]);
      s.group.visible = true;
      s.crates.visible = true;
      s.crates.scale.y = 1;
      s.tray.visible = true;
      place(k, k);
      parts.goldTrays[k].visible = false;
      parts.lids[k].visible = false;
      stage.plates[k].set(STAGE.start[k]);
      stage.plates[k].group.scale.setScalar(1);
    }
    slotStack = Array.from({ length: ROW_SLOTS }, (_, k) => k);
    clearMarks();
  }

  function clearMarks(): void {
    parts.bracket.visible = false;
    parts.pennants.forEach((g) => (g.rotation.y = 0));
    hopAt.fill(-1);
    popAt.fill(-1);
    lidUntil.fill(-1);
    swaps = [];
    shuffle = null;
    for (const wave of waves) wave.cancel();
    waves = [];
    for (let k = 0; k < ROW_SLOTS; k += 1) {
      parts.goldTrays[k].visible = false;
      parts.lids[k].visible = false;
    }
  }

  /** A stall with no stack: the tray stays, the crates and the plate's digits go. */
  function quietSlot(slot: number): void {
    const s = stage.stacks[slot];
    s.crates.visible = false;
    s.tray.visible = true;
    s.group.visible = true;
    s.group.position.set(slotXs[slot], 0, STAGE.trayZ);
    const digits = stage.plates[slot].digits;
    if (digits !== null) digits.visible = false;
  }

  function showSlot(slot: number, stack: number, value: number, height: number): void {
    const s = stage.stacks[stack];
    if (s.height !== height) s.setHeight(height);
    s.crates.visible = true;
    s.crates.scale.y = 1;
    s.tray.visible = true;
    s.group.visible = true;
    place(stack, slot);
    stage.plates[slot].set(value);
  }

  /** The run's first picture: the array as the case passed it, in its stacks; quiet where the Row has nothing. */
  function layStart(): void {
    clearMarks();
    if (plan === null || plan.kind === "none") {
      for (let k = 0; k < ROW_SLOTS; k += 1) quietSlot(k);
      slotStack = Array.from({ length: ROW_SLOTS }, (_, k) => k);
      startValues = [];
      return;
    }
    startValues = plan.start;
    const heights = heightsOf(plan.start);
    slotStack = Array.from({ length: ROW_SLOTS }, (_, k) => k);
    for (let k = 0; k < ROW_SLOTS; k += 1) {
      if (k < plan.start.length) showSlot(k, k, plan.start[k], heights[k]);
      else quietSlot(k);
    }
  }

  /** The stacks in the order the swap frames up to `index` leave them, at once (a jump, or reduced motion). */
  function landAt(index: number): void {
    if (plan === null || plan.kind === "none" || reply === null) return;
    swaps = [];
    shuffle = null;
    const count = plan.start.length;
    const heights = heightsOf(plan.start);
    slotStack = slotsAfter(reply.frames, count, index);
    for (let slot = 0; slot < count; slot += 1) {
      const stack = slotStack[slot];
      showSlot(slot, stack, plan.start[stack], heights[stack]);
    }
    for (let slot = count; slot < ROW_SLOTS; slot += 1) quietSlot(slot);
    applyFrameMarks(index);
    const last = reply.frames.length - 1;
    if (plan.end !== null && plan.source === "argument" && index >= last) landEnd(plan.end);
  }

  /** The returned array's stacks (an argument-array method that returned an int[]), at once. */
  function landEnd(end: ReadonlyArray<number>): void {
    const heights = heightsOf(end);
    for (let slot = 0; slot < ROW_SLOTS; slot += 1) {
      if (slot < end.length) showSlot(slot, slot, end[slot], heights[slot]);
      else quietSlot(slot);
    }
    slotStack = Array.from({ length: ROW_SLOTS }, (_, k) => k);
  }

  function swapsSoFar(index: number): number {
    if (reply === null) return 0;
    let count = 0;
    for (let at = 0; at <= index && at < reply.frames.length; at += 1) if (reply.frames[at].a === "swap") count += 1;
    return count;
  }

  /** The marks a frame leaves: the compare bracket round its pair, the ledger tally, a probed stack's gold lid. */
  function applyFrameMarks(index: number): void {
    const frame = index >= 0 && reply !== null ? reply.frames[index] : undefined;
    const pair = frame !== undefined && (frame.a === "compare" || frame.a === "swap") ? (frame as Frame & { i: number; j: number }) : null;
    if (pair !== null && pair.i < ROW_SLOTS && pair.j < ROW_SLOTS) {
      const gap = Math.abs(pair.i - pair.j);
      parts.bracket.visible = true;
      parts.bracket.position.set((slotXs[pair.i] + slotXs[pair.j]) / 2, 0, STAGE.trayZ);
      parts.bracket.scale.x = (gap * STAGE.pitch + TRAY.w + 0.16) / (STAGE.pitch + TRAY.w + 0.16);
      hover = { x: (slotXs[pair.i] + slotXs[pair.j]) / 2, top: TRAY.top + CRATE * Math.max(heightOf(stackOfSlot(pair.i)), heightOf(stackOfSlot(pair.j))) };
    } else {
      parts.bracket.visible = false;
    }
    if (frame !== undefined && frame.a === "probe") {
      const slot = (frame as Frame & { i: number }).i;
      if (slot < ROW_SLOTS) {
        lidUntil.fill(-1);
        parts.lids.forEach((lid) => (lid.visible = false));
        parts.lids[slot].visible = true;
        lidUntil[slot] = Number.POSITIVE_INFINITY;
        hover = { x: slotXs[slot], top: TRAY.top + CRATE * heightOf(stackOfSlot(slot)) };
        if (!reduced) {
          hopAt[slot] = lastNow;
          popAt[slot] = lastNow;
        }
      }
    }
    const flipped = Math.min(PENNANTS, swapsSoFar(index));
    parts.pennants.forEach((g, k) => (g.rotation.y = k < flipped ? PI : 0));
  }

  function startSwap(frame: Frame & { i: number; j: number }, now: number): void {
    const { i, j } = frame;
    const a = slotStack[i];
    const b = slotStack[j];
    slotStack[i] = b;
    slotStack[j] = a;
    swaps.push({ a, b, i, j, t0: now, dur: Math.max(0.12, stepSeconds * 0.85) });
  }

  function finishSwap(s: Swap): void {
    place(s.a, s.j);
    place(s.b, s.i);
    stage.stacks[s.a].group.visible = true;
    stage.stacks[s.b].group.visible = true;
    stage.plates[s.i].set(startValues[s.b]);
    stage.plates[s.j].set(startValues[s.a]);
    popAt[s.i] = popAt[s.j] = lastNow;
  }

  function updateSwaps(now: number): void {
    while (swaps.length > 0 && now - swaps[0].t0 >= swaps[0].dur) finishSwap(swaps.shift() as Swap);
    for (const s of swaps) {
      const u = (now - s.t0) / s.dur;
      if (u < 0) continue;
      const e = easeInOut(clamp01(u));
      const arc = Math.sin(PI * e);
      // the taller stack goes behind, so the shorter one is never hidden while it hops across
      const aBehind = heightOf(s.a) >= heightOf(s.b);
      stage.stacks[s.a].group.position.set(slotXs[s.i] + (slotXs[s.j] - slotXs[s.i]) * e, arc * (aBehind ? 0.12 : 0.34), STAGE.trayZ + (aBehind ? -BACK : FRONT) * arc);
      stage.stacks[s.b].group.position.set(slotXs[s.j] + (slotXs[s.i] - slotXs[s.j]) * e, arc * (aBehind ? 0.34 : 0.12), STAGE.trayZ + (aBehind ? FRONT : -BACK) * arc);
    }
  }

  function updateFx(now: number): void {
    for (let k = 0; k < ROW_SLOTS; k += 1) {
      const hopping = hopAt[k] >= 0 && now - hopAt[k] < HOP_SECONDS;
      const hopY = hopping ? 0.28 * Math.sin((PI * (now - hopAt[k])) / HOP_SECONDS) : 0;
      if (hopAt[k] >= 0 && !hopping) hopAt[k] = -1;
      const swapping = swaps.some((s) => s.i === k || s.j === k);
      if (!swapping && !shuffle && slotStack[k] !== undefined && plan !== null && plan.kind === "row") {
        const g = stage.stacks[slotStack[k]].group;
        if (hopping || g.position.y !== 0) g.position.y = hopY;
      }
      const popping = popAt[k] >= 0 && now - popAt[k] < POP_SECONDS;
      stage.plates[k].group.scale.setScalar(popping ? 1 + 0.25 * Math.sin((PI * (now - popAt[k])) / POP_SECONDS) : 1);
      if (!popping) popAt[k] = -1;
      if (lidUntil[k] >= 0 && now > lidUntil[k]) {
        parts.lids[k].visible = false;
        lidUntil[k] = -1;
      }
    }
  }

  /** The sample's shuffle (sink, change, rise) from the array as passed to the array the method returned. */
  function startShuffle(to: ReadonlyArray<number>, now: number): void {
    if (reduced) {
      landEnd(to);
      return;
    }
    shuffle = { t0: now, to, swapped: false };
  }

  function updateShuffle(now: number): void {
    if (shuffle === null) return;
    const u = (now - shuffle.t0) / SHUFFLE_SECONDS;
    const count = Math.max(startValues.length, shuffle.to.length);
    if (u >= 1) {
      landEnd(shuffle.to);
      shuffle = null;
      return;
    }
    const heights = heightsOf(shuffle.to);
    for (let slot = 0; slot < count; slot += 1) {
      const delay = (slot / Math.max(1, count - 1)) * 0.34;
      const v = (u - delay) / 0.33;
      if (v <= 0) continue;
      const stack = stage.stacks[slot];
      if (v < 1) stack.crates.scale.y = 1 - 0.98 * easeInOut(v);
      else {
        if (slot < shuffle.to.length && stack.height !== heights[slot]) {
          stack.setHeight(heights[slot]);
          stage.plates[slot].set(shuffle.to[slot]);
        } else if (slot >= shuffle.to.length) quietSlot(slot);
        if (slot < shuffle.to.length) {
          stack.crates.visible = true;
          stack.crates.scale.y = 0.02 + 0.98 * easeOutBack(clamp01(v - 1));
          const digits = stage.plates[slot].digits;
          if (digits !== null) digits.visible = true;
        }
      }
    }
  }

  function driveBossy(dt: number): void {
    if (won || plan === null || plan.kind === "none") return;
    const st = bossy.state;
    const rate = Math.min(45, Math.max(6, 2.6 / Math.max(0.05, stepSeconds)));
    st.x += (hover.x - st.x) * (1 - Math.exp(-rate * dt));
    st.z += (STAGE.trayZ - st.z) * (1 - Math.exp(-6 * dt));
    st.lift += (Math.max(0, hover.top + 0.4 - 0.54) - st.lift) * (1 - Math.exp(-8 * dt));
  }

  /** The golden wave along the stacks the Row shows, left to right (the sample's startWin). */
  function winWave(): void {
    if (plan === null || plan.kind === "none") return;
    const count = Math.min(ROW_SLOTS, shuffle === null && plan.end !== null && plan.source === "argument" ? plan.end.length : plan.start.length);
    parts.bracket.visible = false;
    for (let slot = 0; slot < count; slot += 1) {
      const gold = (): void => {
        const stack = slotStack[slot];
        stage.stacks[stack].tray.visible = false;
        parts.goldTrays[stack].visible = true;
        if (!reduced) {
          parts.lids[stack].visible = true;
          lidUntil[stack] = lastNow + LID_SECONDS;
          hopAt[slot] = lastNow;
        }
      };
      if (reduced) gold();
      else waves.push(host.timeline.at(slot * WAVE_GAP_SECONDS, gold));
    }
  }

  host.bus.on("run:win", () => {
    won = true;
    winWave();
  });
  host.bus.on("run:start", () => {
    won = false;
  });

  function begin(clock: RowClock, now: number): void {
    const hadRun = shownClock !== null && shownClock.frameCount > 0;
    shownClock = clock;
    won = false;
    host.resetVictory();
    control.bossyBusy = false;
    if (clock.frameCount === 0 || reply === null) {
      plan = null;
      clearMarks();
      rest();
      if (hadRun) host.returnToHero(reduced);
      shownIndex = clock.index;
      return;
    }
    plan = planRow(reply);
    host.bus.emit("run:start", {});
    layStart();
    control.bossyBusy = plan.kind === "row";
    advancedAt = now;
    stepSeconds = FIRST_STEP_SECONDS;
    shownIndex = -1;
    if (clock.index >= 0) landAt(clock.index);
    shownIndex = clock.index;
  }

  function advance(clock: RowClock, now: number): void {
    const frames = clock.index - shownIndex;
    const measured = shownIndex === -1 ? FIRST_STEP_SECONDS : (now - advancedAt) / frames;
    stepSeconds = Math.min(STEP_SECONDS.max, Math.max(STEP_SECONDS.min, measured));
    advancedAt = now;
    const frame = reply?.frames[clock.index];
    if (plan === null || plan.kind === "none" || reply === null || frame === undefined) {
      shownIndex = clock.index;
      return;
    }
    if (frames === 1 && !reduced && frame.a === "swap") {
      startSwap(frame as Frame & { i: number; j: number }, now);
      applyFrameMarks(clock.index);
    } else if (frames === 1 && frame.a === "end" && plan.source === "argument" && plan.end !== null) {
      startShuffle(plan.end, now);
    } else {
      landAt(clock.index);
    }
    shownIndex = clock.index;
  }

  return {
    get busy(): boolean {
      return swaps.length > 0 || shuffle !== null || waves.some((w) => !(w as Cancelable & { dead?: boolean }).dead) || hopAt.some((t) => t >= 0) || popAt.some((t) => t >= 0);
    },
    sync(clock, replyNow, now, isReduced) {
      const dt = Math.min(0.1, Math.max(0, now - lastNow));
      lastNow = now;
      reduced = isReduced;
      const rowClock = clock as RowClock;
      reply = replyNow;
      if (rowClock !== shownClock) begin(rowClock, now);
      else if (rowClock.index !== shownIndex && plan !== null) {
        if (rowClock.index < shownIndex) {
          layStart();
          landAt(rowClock.index);
          shownIndex = rowClock.index;
        } else advance(rowClock, now);
      }
      updateSwaps(now);
      updateShuffle(now);
      updateFx(now);
      driveBossy(dt);
    },
  };
}
