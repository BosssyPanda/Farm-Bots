/**
 * How a run plays on the Mill Floor (Windmill Works' stage module). Every challenge on this island is a method the hidden tests call,
 * and the engine answers each run with ONE frame, the call and what it returned. So the floor shows exactly that and no step between
 * (millData.ts decides what fits, and says why when it does not):
 * - compress / expand: the plain text as tape sacks and the packed text as count plates, one of them before the end frame and the other after.
 * - fcfsWait / roundRobinFinish / priorityOrder: the job sacks as the call passed them; the waits or finish times as brass tags after the end frame.
 * - lock / unlock: the cipher wheel's inner ring turns by the key.
 * - injection / script / weakPassword / validName / strongPassword / escape: a slip at the order hatch, marked with the verdict the call returned.
 * - correction / govern: the Control Post opens; the gauge needle goes to the first reading and then through the returned speeds in order.
 * - mode / simulate: the post opens; the thermometer column goes through the temperatures the call gave and returned in order.
 * - a call the floor cannot show: the parts go quiet; the results board has the call.
 * The sails speed up with the number of jobs in the lane. The win (bus "run:win") is the world's own (windmill/world.mjs, celebrate);
 * under reduced motion the host emits no event, so this stage sees Bossy's cheer and asks the world for the still version.
 */
import type { WindmillWorld } from "@/components/world/blocky/islands/windmill/world.mjs";
import type { IslandReply, IslandStage, IslandStageHost } from "@/components/world/host/islandScene";
import type { ReplayClock } from "@/components/world/host/replayDriver";
import { columnBlocks, gaugePosition, planMill, type MillPlan } from "./millData";

const TURN_SECONDS = 1.4;
const OPEN_SECONDS = 0.8;
const SWEEP_SECONDS = 0.7;
const TAG_SECONDS = 0.5;
const MODE_AT = Object.freeze([0.5, 0.14, 0.86]);

const ease = (t: number): number => -(Math.cos(Math.PI * t) - 1) / 2;
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

interface Step {
  readonly at: number;
  readonly dur: number;
  readonly apply: (u: number) => void;
}

export function isWindmillWorld(world: unknown): world is WindmillWorld {
  return typeof world === "object" && world !== null && "stage" in world && "landmark" in world && "critters" in world;
}

export function createMillStage(host: IslandStageHost): IslandStage {
  const world = host.world;
  if (!isWindmillWorld(world)) throw new TypeError(`island "${host.payload.islandId}" gave the Windmill Works stage a world without a Mill Floor`);
  const { stage, bossy, control } = world;

  let shownClock: ReplayClock | null = null;
  let plan: MillPlan | null = null;
  let reply: IslandReply | null = null;
  let steps: Step[] = [];
  let stepsStart = 0;
  let stepsEnd = 0;
  let ended = false;
  let won = false;
  let reducedWin = false;
  let lastNow = 0;
  let hover = { x: 0, z: 5 };

  const quietAll = (): void => {
    for (let i = 0; i < stage.tape.count; i += 1) {
      stage.tape.set(i, null);
      stage.tape.notch(i, false);
    }
    for (let i = 0; i < stage.plates.count; i += 1) stage.plates.set(i, null, null);
    for (let i = 0; i < stage.lane.count; i += 1) {
      stage.lane.set(i, null);
      stage.lane.tag(i, 0);
    }
    stage.ring.turn(0);
    stage.slip.group.visible = false;
    stage.slip.mark(null);
    stage.post.setOpen(0);
    stage.post.setTarget(null);
    stage.post.setColumn(null);
  };

  /** The sample's resting floor (no run on show). */
  function restFloor(): void {
    quietAll();
    stage.rest();
    control.sailLoad = 0;
    steps = [];
    ended = false;
  }

  function layTape(p: Extract<MillPlan, { kind: "tape" }>, side: "start" | "end"): void {
    const isCompress = reply?.call?.method === "compress";
    const tapeNow = isCompress ? side === "start" : side === "end";
    if (tapeNow && p.letters !== null) {
      p.letters.forEach((letter, i) => {
        stage.tape.set(i, p.colours[letter]);
        stage.tape.notch(i, i > 0 && p.letters![i - 1] !== letter);
      });
    }
    if (!tapeNow && p.runs !== null) p.runs.forEach((r, i) => stage.plates.set(i, r.n, p.colours[r.letter]));
  }

  function showStart(p: MillPlan): void {
    quietAll();
    switch (p.kind) {
      case "tape":
        layTape(p, "start");
        hover = { x: stage.tape.at(Math.min(6, Math.max(0, (p.letters?.length ?? 14) - 1) / 2)).x, z: 0.5 };
        break;
      case "lane":
        p.jobs.forEach((n, i) => stage.lane.set(i, { height: n, stripe: null, dots: 0 }));
        hover = { x: stage.lane.at(Math.floor(p.jobs.length / 2)).x, z: 2.9 };
        control.sailLoad = p.jobs.length / 8;
        break;
      case "ring":
        stage.ring.turn(0);
        hover = { x: stage.ring.at().x, z: stage.ring.at().z - 2.0 };
        break;
      case "hatch":
        stage.slip.group.visible = true;
        hover = { x: stage.slip.at().x, z: stage.slip.at().z - 1.6 };
        break;
      case "post": {
        stage.post.setOpen(0);
        const at = stage.post.at();
        hover = { x: at.x + 2.2, z: at.z - 0.8 };
        break;
      }
      case "none":
        break;
    }
  }

  /** Builds the steps that play when the end frame arrives; `at` is relative to that moment. */
  function endSteps(p: MillPlan): Step[] {
    const out: Step[] = [];
    switch (p.kind) {
      case "tape":
        out.push({ at: 0, dur: 0.01, apply: (u) => u >= 1 && layTape(p, "end") });
        break;
      case "lane": {
        const tags = p.tags;
        if (tags !== null) out.push({ at: 0, dur: TAG_SECONDS, apply: (u) => tags.forEach((w, i) => stage.lane.tag(i, w * ease(clamp01(u)))) });
        break;
      }
      case "ring": {
        const steps = p.steps;
        out.push({ at: 0, dur: TURN_SECONDS, apply: (u) => stage.ring.turn(steps * ease(clamp01(u))) });
        break;
      }
      case "hatch":
        out.push({ at: 0.1, dur: 0.01, apply: (u) => u >= 1 && stage.slip.mark(p.verdict) });
        break;
      case "post": {
        const withGovernor = p.mode === "governor";
        out.push({ at: 0, dur: OPEN_SECONDS, apply: (u) => stage.post.setOpen(ease(clamp01(u)), withGovernor) });
        let at = OPEN_SECONDS;
        if (p.mode === "governor") {
          const { readings, target } = p;
          stage.post.setTarget(target === null ? null : gaugePosition(target, readings, target));
          const at0 = gaugePosition(readings[0], readings, target);
          stage.post.setNeedle(at0);
          stage.post.setSpeed(at0);
          for (let i = 1; i < readings.length; i += 1) {
            const from = gaugePosition(readings[i - 1], readings, target);
            const to = gaugePosition(readings[i], readings, target);
            out.push({
              at,
              dur: SWEEP_SECONDS,
              apply: (u) => {
                const k = from + (to - from) * ease(clamp01(u));
                stage.post.setNeedle(k);
                stage.post.setSpeed(k);
              },
            });
            at += SWEEP_SECONDS;
          }
        } else {
          const { degrees, modeResult } = p;
          if (degrees.length > 0) stage.post.setColumn(columnBlocks(degrees[0]));
          for (let i = 1; i < degrees.length; i += 1) {
            const from = columnBlocks(degrees[i - 1]);
            const to = columnBlocks(degrees[i]);
            out.push({ at, dur: SWEEP_SECONDS, apply: (u) => stage.post.setColumn(from + (to - from) * ease(clamp01(u))) });
            at += SWEEP_SECONDS;
          }
          if (modeResult !== null) out.push({ at, dur: SWEEP_SECONDS, apply: (u) => stage.post.setNeedle(0.5 + (MODE_AT[modeResult] - 0.5) * ease(clamp01(u))) });
        }
        break;
      }
      case "none":
        break;
    }
    return out;
  }

  function begin(clock: ReplayClock, now: number, reduced: boolean): void {
    const hadRun = shownClock !== null && shownClock.frameCount > 0;
    shownClock = clock;
    won = false;
    reducedWin = false;
    host.resetVictory();
    control.bossyBusy = false;
    if (clock.frameCount === 0 || reply === null) {
      plan = null;
      restFloor();
      if (hadRun) host.returnToHero(reduced);
      return;
    }
    plan = planMill(reply);
    host.bus.emit("run:start", {});
    ended = false;
    steps = [];
    showStart(plan);
    // The Control Post stands east of the field's frame: its two challenges take the camera to it (the scene's 'post' pose).
    if (plan.kind === "post") host.rig.pose("post", { instant: reduced });
    control.bossyBusy = plan.kind !== "none";
    stepsStart = now;
    stepsEnd = now;
    if (clock.index >= 0) finish(now, reduced);
  }

  function finish(now: number, reduced: boolean): void {
    if (plan === null || ended) return;
    ended = true;
    steps = endSteps(plan);
    stepsStart = now;
    stepsEnd = now + steps.reduce((m, s) => Math.max(m, s.at + s.dur), 0);
    if (reduced) {
      for (const s of steps) s.apply(1);
      steps = [];
      stepsEnd = now;
    }
  }

  function play(now: number): void {
    for (const s of steps) {
      const u = (now - stepsStart - s.at) / s.dur;
      if (u < 0) continue;
      s.apply(clamp01(u));
    }
    if (now >= stepsEnd) steps = [];
  }

  function driveBossy(dt: number): void {
    if (won || plan === null || plan.kind === "none") return;
    const st = bossy.state;
    st.x += (hover.x - st.x) * (1 - Math.exp(-6 * dt));
    st.z += (hover.z - st.z) * (1 - Math.exp(-6 * dt));
    st.lift += (0.5 - st.lift) * (1 - Math.exp(-8 * dt));
  }

  host.bus.on("run:win", () => {
    won = true;
  });
  host.bus.on("run:start", () => {
    won = false;
  });

  return {
    get busy(): boolean {
      return steps.length > 0;
    },
    sync(clock, replyNow, now, reduced) {
      const dt = Math.min(0.1, Math.max(0, now - lastNow));
      lastNow = now;
      reply = replyNow;
      if (clock !== shownClock) begin(clock, now, reduced);
      else if (plan !== null && !ended && clock.index >= 0) finish(now, reduced);
      else if (plan !== null && ended && clock.index < 0) {
        // the replay went back to its start: lay the call's first picture again
        ended = false;
        steps = [];
        showStart(plan);
      }
      play(now);
      // Reduced motion: the host emits no run:win. Bossy's cheer on a finished run is the pass; the world shows the still version.
      if (reduced && ended && !reducedWin && !won && bossy.state.cheer > 0.5) {
        reducedWin = true;
        won = true;
        world.celebrate(true);
      }
      driveBossy(dt);
    },
  };
}


