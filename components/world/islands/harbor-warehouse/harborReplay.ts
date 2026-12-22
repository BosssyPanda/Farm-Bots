/**
 * How a run plays on the Loading Dock (Harbor Warehouse's stage module). Every challenge on this island is a method the
 * tests call with arrays, and the engine sends one `end` frame for it and no push, pop, enqueue, link or drop steps. So the
 * stage shows what the engine really sent and nothing more (manifestData.ts decides which array, and what fits the 12 crates):
 * - The first array argument of the visible call, as the case passed it, stands on the manifest row as numbered crates.
 * - When the method returned an int[] that fits, the crates sink, relabel and rise to it (the sample's shuffle). The engine sends
 *   no in-between steps, so none are shown. A number, a boolean or a String is no array: the row stays and the results board has it.
 * - A case the row cannot show: no crates; the dock's six sample crates and their brass plates also go (they carry demo numbers),
 *   and the results board has the call.
 * The island at rest keeps the sample's six crates and plates. Bossy stays where he hovers.
 * The win (bus "run:win", sent by the host's victory): the island's finale (finale.mjs), then the host's camera.
 * Reduced motion: no sink and rise; the same states land at once. Look-samples commit 587a904, blocky/islands/harbor/demo.js.
 */
import type { HarborWorld, ManifestCrate } from "@/components/world/blocky/islands/harbor/world.mjs";
import type { Cancelable } from "@/components/world/blocky/shared/util.mjs";
import type { IslandReply, IslandStage, IslandStageHost } from "@/components/world/host/islandScene";
import type { ReplayClock } from "@/components/world/host/replayDriver";
import { MANIFEST_SLOTS, planManifest, type ManifestPlan } from "./manifestData";

const PI = Math.PI;
const SHUFFLE_SECONDS = 0.9;
const BOSSY_BACK_SECONDS = 0.6;

const easeInOut = (t: number): number => -(Math.cos(PI * t) - 1) / 2;
const easeOutBack = (t: number): number => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

interface Shuffle {
  readonly t0: number;
  readonly to: ReadonlyArray<number>;
  /** Slots already relabelled. */
  readonly changed: boolean[];
}

export function isHarborWorld(world: unknown): world is HarborWorld {
  return typeof world === "object" && world !== null && "stage" in world && "finale" in world && "bossyRest" in world;
}

export function createHarborStage(host: IslandStageHost): IslandStage {
  const world = host.world;
  if (!isHarborWorld(world)) throw new TypeError(`island "${host.payload.islandId}" gave the Harbor Warehouse stage a world without a Loading Dock`);
  const { stage, finale, bossy, control, bossyRest } = world;
  const row = stage.manifest;
  const crates: ReadonlyArray<ManifestCrate> = row.crates;
  if (crates.length !== MANIFEST_SLOTS) throw new RangeError(`the manifest row has ${crates.length} crates, the stage plans for ${MANIFEST_SLOTS}`);

  let shownClock: ReplayClock | null = null;
  let reply: IslandReply | null = null;
  let plan: ManifestPlan | null = null;
  let shownIndex = -2;
  let shuffle: Shuffle | null = null;
  let reduced = false;
  const bossyBack: Cancelable[] = [];

  /** The sample's six crates and brass plates: shown at rest, hidden while a run's own numbers are on the dock. */
  function showSample(on: boolean): void {
    for (const c of stage.crates) c.group.visible = on;
    for (const p of stage.plates) p.group.visible = on;
  }

  function clearRow(): void {
    shuffle = null;
    for (const c of crates) c.set(null);
  }

  /** Every crate, plate and mark back to what the island at rest shows. */
  function rest(): void {
    clearRow();
    showSample(true);
    finale.reset();
  }

  function bossyHome(): void {
    for (const h of bossyBack.splice(0)) h.cancel();
    const [x, z] = bossyRest;
    bossyBack.push(bossy.moveTo(x, z, BOSSY_BACK_SECONDS));
    bossyBack.push(host.tweens.to(bossy.state, { lift: 0 }, { duration: BOSSY_BACK_SECONDS }));
  }

  /** The run's first picture: the array as the case passed it, on the row; quiet where the row has nothing. */
  function layStart(): void {
    clearRow();
    showSample(false);
    if (plan === null || plan.kind === "none") return;
    plan.start.forEach((value, slot) => crates[slot].set(value));
  }

  /** The returned array's crates, at once. */
  function landEnd(end: ReadonlyArray<number>): void {
    for (let slot = 0; slot < MANIFEST_SLOTS; slot += 1) {
      const crate = crates[slot];
      crate.mesh.scale.setScalar(row.size);
      crate.set(slot < end.length ? end[slot] : null);
    }
  }

  /** The sample's shuffle (sink, change, rise) from the array as passed to the array the method returned. */
  function startShuffle(to: ReadonlyArray<number>, now: number): void {
    if (reduced) {
      landEnd(to);
      return;
    }
    shuffle = { t0: now, to, changed: new Array<boolean>(MANIFEST_SLOTS).fill(false) };
  }

  function updateShuffle(now: number): void {
    if (shuffle === null) return;
    const u = (now - shuffle.t0) / SHUFFLE_SECONDS;
    if (u >= 1) {
      landEnd(shuffle.to);
      shuffle = null;
      return;
    }
    const count = Math.max(plan !== null && plan.kind === "row" ? plan.start.length : 0, shuffle.to.length);
    for (let slot = 0; slot < count; slot += 1) {
      const delay = (slot / Math.max(1, count - 1)) * 0.34;
      const v = (u - delay) / 0.33;
      if (v <= 0) continue;
      const crate = crates[slot];
      if (v < 1) {
        crate.mesh.scale.y = row.size * (1 - 0.98 * easeInOut(v));
        continue;
      }
      if (!shuffle.changed[slot]) {
        crate.set(slot < shuffle.to.length ? shuffle.to[slot] : null);
        shuffle.changed[slot] = true;
      }
      if (slot < shuffle.to.length) crate.mesh.scale.y = row.size * (0.02 + 0.98 * easeOutBack(clamp01(v - 1)));
    }
  }

  function begin(clock: ReplayClock, now: number): void {
    const hadRun = shownClock !== null && shownClock.frameCount > 0;
    shownClock = clock;
    host.resetVictory();
    control.bossyBusy = false;
    if (clock.frameCount === 0 || reply === null) {
      plan = null;
      rest();
      if (hadRun) {
        bossyHome();
        host.returnToHero(reduced);
      }
      shownIndex = clock.index;
      return;
    }
    plan = planManifest(reply);
    host.bus.emit("run:start", {});
    bossyHome();
    layStart();
    shownIndex = -1;
    if (clock.index >= 0) advance(clock, now);
  }

  function advance(clock: ReplayClock, now: number): void {
    const frame = reply?.frames[clock.index];
    if (plan !== null && plan.kind === "row" && frame !== undefined && frame.a === "end" && plan.end !== null) startShuffle(plan.end, now);
    shownIndex = clock.index;
  }

  return {
    get busy(): boolean {
      return shuffle !== null || finale.busy;
    },
    sync(clock, replyNow, now, isReduced) {
      reduced = isReduced;
      reply = replyNow;
      if (clock !== shownClock) begin(clock, now);
      else if (clock.index !== shownIndex && plan !== null) {
        if (clock.index < shownIndex) {
          layStart();
          shownIndex = clock.index;
        } else advance(clock, now);
      }
      updateShuffle(now);
    },
  };
}
