/**
 * How a run plays on the Assembly Floor (Clockwork Workshop's stage module). Every challenge on this island is a method the hidden
 * tests call with whole numbers and arrays of them, and the engine sends one frame, the end, with the visible case's call. So the
 * stage shows what the engine really sent and nothing between (stageData.ts decides what fits):
 * - the run starts with the array the case passed: one machine on each plate of the parking strip, its number on the plate in front;
 * - on the end frame the strip becomes the array the method returned (machines sink, change their number and rise, left to right; a
 *   machine with no partner rises or sinks alone), and a returned whole number 0 to 99 flips onto the wall counter's two digits;
 * - a case the floor cannot show leaves the strip empty or the digits dark; the results board has the call.
 * The win (bus "run:win"): a golden wave along the plates, the machines hopping as it passes. Under reduced motion nothing travels: the
 * start and the end land at once, and the host cuts to its win pose without "run:win" (blockyVictory.ts), so no wave plays.
 * Brief: clockwork-workshop-brief.md sections 2 and 6.
 */
import type { ClockworkWorld } from "@/components/world/blocky/islands/clockwork/world.mjs";
import type { Cancelable } from "@/components/world/blocky/shared/util.mjs";
import type { IslandReply, IslandStage, IslandStageHost } from "@/components/world/host/islandScene";
import type { ReplayClock } from "@/components/world/host/replayDriver";
import { EMPTY_PLAN, planStage, STRIP_SLOTS, stripAfter, type StagePlan } from "./stageData";

const PI = Math.PI;
const RISE_SECONDS = 0.28;
const POP_GAP_SECONDS = 0.05;
const CHANGE_SECONDS = 0.72;
const CHANGE_GAP_SECONDS = 0.06;
const FLAP_SECONDS = 0.26;
const WAVE_GAP_SECONDS = 0.09;
const WAVE_SECONDS = 0.7;
const HOP_SECONDS = 0.45;
const HOP_METRES = 0.28;
const MACHINE_Y = 0.05;

const easeOutBack = (t: number): number => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;
const easeInOut = (t: number): number => -(Math.cos(PI * t) - 1) / 2;
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export function isClockworkWorld(world: unknown): world is ClockworkWorld {
  return typeof world === "object" && world !== null && "stage" in world && "strip" in world && "control" in world;
}

interface SlotChange {
  readonly t0: number;
  readonly toValue: number | null;
  swapped: boolean;
}

interface Flap {
  readonly t0: number;
  readonly to: string | null;
  swapped: boolean;
}

export function createClockworkStage(host: IslandStageHost): IslandStage {
  const world = host.world;
  if (!isClockworkWorld(world)) throw new TypeError(`island "${host.payload.islandId}" gave the Clockwork Workshop stage a world without an Assembly Floor`);
  const { stage } = world;
  const { machines, counter, goldPlates } = stage;

  let shownClock: ReplayClock | null = null;
  let reply: IslandReply | null = null;
  let plan: StagePlan = EMPTY_PLAN;
  let shownIndex = -2;
  let reduced = false;
  let lastNow = 0;
  const pops: number[] = new Array<number>(STRIP_SLOTS).fill(-1);
  const changes: Array<SlotChange | null> = new Array<SlotChange | null>(STRIP_SLOTS).fill(null);
  const flaps: Array<Flap | null> = [null, null];
  const hopAt: number[] = new Array<number>(STRIP_SLOTS).fill(-1);
  let waves: Cancelable[] = [];

  function setMachine(slot: number, value: number | null): void {
    const m = machines[slot];
    m.group.visible = value !== null;
    m.group.scale.setScalar(1);
    m.group.position.y = MACHINE_Y;
    m.setValue(value);
  }

  function clearMarks(): void {
    pops.fill(-1);
    changes.fill(null);
    flaps[0] = flaps[1] = null;
    hopAt.fill(-1);
    for (const wave of waves) wave.cancel();
    waves = [];
    for (const plate of goldPlates) plate.visible = false;
    for (const d of counter.digits) d.pivot.scale.y = 1;
  }

  /** The floor at rest: no machines, the counter's "00". */
  function rest(): void {
    clearMarks();
    for (let k = 0; k < STRIP_SLOTS; k += 1) setMachine(k, null);
    counter.setBlank(false);
    counter.show(null);
  }

  /** The run's first picture: the array as the case passed it (rising one by one), the counter at "00". */
  function layStart(now: number, animate: boolean): void {
    clearMarks();
    counter.setBlank(false);
    counter.show(null);
    const start = plan.start ?? [];
    for (let k = 0; k < STRIP_SLOTS; k += 1) {
      if (k < start.length) {
        setMachine(k, start[k]);
        if (animate) {
          machines[k].group.scale.setScalar(0.001);
          pops[k] = now + k * POP_GAP_SECONDS;
        }
      } else setMachine(k, null);
    }
  }

  /** The end at once (reduced motion, or a jump): the returned array on the strip, the returned number on the counter. */
  function landEnd(): void {
    clearMarks();
    const end = stripAfter(plan);
    for (let k = 0; k < STRIP_SLOTS; k += 1) setMachine(k, k < end.length ? end[k] : null);
    if (plan.counter.kind === "number") {
      counter.setBlank(false);
      counter.show(plan.counter.value);
    } else if (plan.counter.kind === "dark") counter.setBlank(true);
    else {
      counter.setBlank(false);
      counter.show(null);
    }
  }

  /** The method returned: strip slots change one after another, the counter's digits flap. */
  function startEnd(now: number): void {
    const end = stripAfter(plan);
    for (let k = 0; k < STRIP_SLOTS; k += 1) {
      const to = k < end.length ? end[k] : null;
      if (to === machines[k].value) continue;
      changes[k] = { t0: now + k * CHANGE_GAP_SECONDS, toValue: to, swapped: false };
    }
    if (plan.counter.kind === "number") {
      const text = counter.textOf(plan.counter.value);
      counter.digits.forEach((d, i) => {
        if (d.shown !== text[i] || !d.mesh.visible) flaps[i] = { t0: now + i * CHANGE_GAP_SECONDS, to: text[i], swapped: false };
      });
    } else if (plan.counter.kind === "dark") {
      counter.digits.forEach((d, i) => {
        if (d.mesh.visible) flaps[i] = { t0: now + i * CHANGE_GAP_SECONDS, to: null, swapped: false };
      });
    }
  }

  function updatePops(now: number): void {
    for (let k = 0; k < STRIP_SLOTS; k += 1) {
      if (pops[k] < 0) continue;
      const u = (now - pops[k]) / RISE_SECONDS;
      if (u < 0) {
        machines[k].group.scale.setScalar(0.001);
        continue;
      }
      machines[k].group.scale.setScalar(u >= 1 ? 1 : Math.max(0.001, easeOutBack(clamp01(u))));
      if (u >= 1) pops[k] = -1;
    }
  }

  function updateChanges(now: number): void {
    for (let k = 0; k < STRIP_SLOTS; k += 1) {
      const change = changes[k];
      if (change === null) continue;
      const u = (now - change.t0) / CHANGE_SECONDS;
      if (u < 0) continue;
      const m = machines[k];
      const sinking = m.value !== null && !change.swapped;
      if (u < 0.4 && sinking) {
        m.group.scale.y = 1 - 0.98 * easeInOut(u / 0.4);
      } else {
        if (!change.swapped) {
          change.swapped = true;
          m.setValue(change.toValue);
          m.group.visible = change.toValue !== null;
          m.group.scale.set(1, 0.02, 1);
        }
        if (change.toValue !== null) m.group.scale.y = 0.02 + 0.98 * easeOutBack(clamp01((u - 0.4) / 0.6));
      }
      if (u >= 1) {
        m.group.scale.set(1, 1, 1);
        changes[k] = null;
      }
    }
  }

  function updateFlaps(now: number): void {
    flaps.forEach((flap, i) => {
      if (flap === null) return;
      const u = (now - flap.t0) / FLAP_SECONDS;
      if (u < 0) return;
      const d = counter.digits[i];
      if (u < 0.5) d.pivot.scale.y = 1 - 0.95 * (u / 0.5);
      else {
        if (!flap.swapped) {
          flap.swapped = true;
          if (flap.to === null) d.mesh.visible = false;
          else {
            d.mesh.visible = true;
            d.mesh.geometry = stage.digitGeometry(flap.to);
            d.shown = flap.to;
          }
        }
        d.pivot.scale.y = 0.05 + 0.95 * clamp01((u - 0.5) / 0.5);
      }
      if (u >= 1) {
        d.pivot.scale.y = 1;
        flaps[i] = null;
      }
    });
  }

  function updateHops(now: number): void {
    for (let k = 0; k < STRIP_SLOTS; k += 1) {
      if (hopAt[k] < 0) continue;
      const u = (now - hopAt[k]) / HOP_SECONDS;
      machines[k].group.position.y = MACHINE_Y + (u >= 0 && u < 1 ? HOP_METRES * Math.sin(PI * u) : 0);
      if (u >= 1) hopAt[k] = -1;
    }
  }

  /** The golden wave along the plates, left to right, the machines hopping as it passes. */
  function winWave(): void {
    for (let slot = 0; slot < STRIP_SLOTS; slot += 1) {
      waves.push(
        host.timeline.at(slot * WAVE_GAP_SECONDS, () => {
          goldPlates[slot].visible = true;
          if (machines[slot].group.visible) hopAt[slot] = lastNow;
        }),
        host.timeline.at(slot * WAVE_GAP_SECONDS + WAVE_SECONDS, () => {
          goldPlates[slot].visible = false;
        }),
      );
    }
  }

  host.bus.on("run:win", () => {
    if (!reduced) winWave();
  });

  function begin(clock: ReplayClock, now: number): void {
    const hadRun = shownClock !== null && shownClock.frameCount > 0;
    shownClock = clock;
    host.resetVictory();
    if (clock.frameCount === 0 || reply === null) {
      plan = EMPTY_PLAN;
      rest();
      if (hadRun) host.returnToHero(reduced);
      shownIndex = clock.index;
      return;
    }
    plan = planStage(reply);
    host.bus.emit("run:start", {});
    layStart(now, !reduced);
    shownIndex = -1;
    if (clock.index >= 0) landEnd();
    shownIndex = clock.index;
  }

  function advance(clock: ReplayClock, now: number): void {
    const frame = reply?.frames[clock.index];
    if (frame === undefined || reply === null) {
      shownIndex = clock.index;
      return;
    }
    if (frame.a === "end") {
      if (reduced || clock.index - shownIndex !== 1) landEnd();
      else startEnd(now);
    }
    shownIndex = clock.index;
  }

  return {
    get busy(): boolean {
      return pops.some((t) => t >= 0) || changes.some((c) => c !== null) || flaps.some((f) => f !== null) || hopAt.some((t) => t >= 0) || goldPlates.some((p) => p.visible);
    },
    sync(clock, replyNow, now, isReduced) {
      lastNow = now;
      reduced = isReduced;
      reply = replyNow;
      if (clock !== shownClock) begin(clock, now);
      else if (clock.index !== shownIndex) {
        if (clock.index < shownIndex) {
          layStart(now, false);
          if (clock.index >= 0) landEnd();
          shownIndex = clock.index;
        } else advance(clock, now);
      }
      updatePops(now);
      updateChanges(now);
      updateFlaps(now);
      updateHops(now);
    },
  };
}
