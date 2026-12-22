/**
 * How a run plays on the Observatory's Data Board (the Observatory's stage module). Every challenge on this island is a method the tests
 * call with numbers and arrays, and the engine sends one `end` frame and the visible call (its arguments and what it returned), so the
 * stage shows what the engine really sent and nothing between (boardData.ts decides what fits the board):
 * - The start: a dark screen covers the board's sample points and the call's lists (or grid) pop in on the pegs, one block per number.
 * - The end (the engine's `end` frame, after the start has had a moment to be read): the scan line sweeps the board once; a returned
 *   list or grid replaces the start's blocks in aurora teal. A returned number, or a list that does not fit, leaves the start on the
 *   board: the results board has the number.
 * - A call the board cannot draw (no whole-number list or grid argument, or too big): the board stays as it is, with its sample points.
 * Bossy hovers in front of the board and follows the sweep. The win (bus "run:win") is the world's own (winFx.mjs); Bossy goes to his stand.
 * Reduced motion: no pop, sweep, sink or hover; the same states land at once.
 */
import type { ObservatoryWorld } from "@/components/world/blocky/islands/observatory/world.mjs";
import type { IslandReply, IslandStage, IslandStageHost } from "@/components/world/host/islandScene";
import type { ReplayClock } from "@/components/world/host/replayDriver";
import { planBoard, type BoardPlan } from "./boardData";

/**
 * How long the start stays on show before the sweep (counted from the run's first picture; the blocks need their own pop-in first),
 * the sweep, and the swap. The engine's one `end` frame arrives about 0.15 s after the start, and the host's win moment follows it,
 * so the win's island half waits for the sequence (`control.winDelay`) and the end is on the board before the fireworks.
 */
export const START_HOLD_SECONDS = 0.9;
export const SWEEP_SECONDS = 0.8;
export const SWAP_SECONDS = 0.4;
/** The end's blocks: 0.03 s between blocks and 0.22 s each (stageBoard.mjs). */
const POP_GAP_SECONDS = 0.03;
const SWAP_POP_SECONDS = 0.5;
const HOVER = { z: -1.0, lift: 0, rate: 5 };
const SCAN_X = { from: -6, span: 8 };

export function isObservatoryWorld(world: unknown): world is ObservatoryWorld {
  return typeof world === "object" && world !== null && "board" in world && "control" in world && "stand" in world;
}

type Phase = "rest" | "start" | "sweep" | "swap" | "done";

export function createObservatoryStage(host: IslandStageHost): IslandStage {
  const world = host.world;
  if (!isObservatoryWorld(world)) throw new TypeError(`island "${host.payload.islandId}" gave the Observatory stage a world without a Data Board`);
  const { board, control, bossy } = world;

  let shownClock: ReplayClock | null = null;
  let reply: IslandReply | null = null;
  let plan: BoardPlan | null = null;
  let phase: Phase = "rest";
  let phaseAt = 0;
  let startedAt = 0;
  let endSeen = false;
  let reduced = false;
  let won = false;
  let lastNow = 0;
  let shownIndex = -2;

  /** The clock is on the engine's last frame (the `end` frame: a method challenge's run has no other). */
  const reachedEnd = (clock: ReplayClock): boolean => reply !== null && reply.frames.length > 0 && clock.index >= reply.frames.length - 1;
  const drawable = (): boolean => plan !== null && plan.kind === "board";

  function rest(): void {
    control.winDelay = 0;
    plan = null;
    phase = "rest";
    endSeen = false;
    control.scan = null;
    control.bossyBusy = false;
    board.show(false);
  }

  function layStart(now: number): void {
    endSeen = false;
    control.scan = null;
    if (plan === null || plan.kind !== "board") {
      phase = "rest";
      board.show(false);
      return;
    }
    board.show(true);
    board.set(plan.start, !reduced);
    phase = "start";
    startedAt = now;
    phaseAt = now;
  }

  /** The run's last picture at once: the start, or the end when the engine returned a list or grid that fits. */
  function landEnd(): void {
    control.scan = null;
    if (plan === null || plan.kind !== "board") return;
    board.show(true);
    board.set(plan.end ?? plan.start, false);
    phase = "done";
  }

  /** Seconds the sequence still needs from `now`, for the win's island half to wait for (0 when nothing is playing or under reduced motion). */
  function remaining(now: number): number {
    if (reduced || plan === null || plan.kind !== "board" || phase === "done" || phase === "rest") return 0;
    const ends = plan.end === null ? 0 : plan.end.length * POP_GAP_SECONDS + SWAP_POP_SECONDS + SWAP_SECONDS + 0.35;
    if (phase === "start") return Math.max(0, startedAt + START_HOLD_SECONDS - now) + SWEEP_SECONDS + ends;
    if (phase === "sweep") return Math.max(0, phaseAt + SWEEP_SECONDS - now) + ends;
    return Math.max(0, phaseAt + SWAP_SECONDS + SWAP_POP_SECONDS - now);
  }

  function advance(now: number): void {
    if (plan === null || plan.kind !== "board") return;
    if (phase === "start" && endSeen) {
      if (reduced) {
        landEnd();
      } else if (now - startedAt >= START_HOLD_SECONDS && !board.busy) {
        phase = "sweep";
        phaseAt = now;
      }
    }
    if (phase === "sweep") {
      const u = (now - phaseAt) / SWEEP_SECONDS;
      control.scan = Math.min(1, Math.max(0, u));
      if (u >= 1) {
        control.scan = null;
        if (plan.end !== null) {
          board.sink(true);
          phase = "swap";
          phaseAt = now;
        } else phase = "done";
      }
    }
    if (phase === "swap" && now - phaseAt >= SWAP_SECONDS && plan.end !== null) {
      board.set(plan.end, true);
      phase = "done";
    }
  }

  function driveBossy(dt: number): void {
    if (won || !drawable() || reduced) return;
    const st = bossy.state;
    const target = control.scan !== null ? SCAN_X.from + SCAN_X.span * control.scan : SCAN_X.from + SCAN_X.span * 0.5;
    st.x += (target - st.x) * (1 - Math.exp(-HOVER.rate * dt));
    st.z += (HOVER.z - st.z) * (1 - Math.exp(-6 * dt));
    st.lift += (HOVER.lift - st.lift) * (1 - Math.exp(-8 * dt));
  }

  host.bus.on("run:win", () => {
    won = true;
    control.bossyBusy = false;
  });
  host.bus.on("run:start", () => {
    won = false;
  });

  function begin(clock: ReplayClock, now: number): void {
    const hadRun = shownClock !== null && shownClock.frameCount > 0;
    shownClock = clock;
    won = false;
    host.resetVictory();
    control.bossyBusy = false;
    if (clock.frameCount === 0 || reply === null) {
      rest();
      if (hadRun) host.returnToHero(reduced);
      shownIndex = clock.index;
      return;
    }
    plan = planBoard(reply);
    host.bus.emit("run:start", {});
    control.bossyBusy = drawable();
    layStart(now);
    shownIndex = clock.index;
    if (reachedEnd(clock)) {
      endSeen = true;
      if (reduced) landEnd();
    }
  }

  return {
    get busy(): boolean {
      return board.busy || phase === "start" || phase === "sweep" || phase === "swap";
    },
    sync(clock, replyNow, now, isReduced) {
      const dt = Math.min(0.1, Math.max(0, now - lastNow));
      lastNow = now;
      reduced = isReduced;
      reply = replyNow;
      if (clock !== shownClock) begin(clock, now);
      else if (clock.index !== shownIndex && plan !== null) {
        if (clock.index < shownIndex) {
          // rewound: the start again
          layStart(now);
          endSeen = reachedEnd(clock);
        } else endSeen = reachedEnd(clock);
        shownIndex = clock.index;
        if (endSeen && reduced) landEnd();
      }
      advance(now);
      control.winDelay = endSeen ? remaining(now) : 0;
      driveBossy(dt);
    },
  };
}
