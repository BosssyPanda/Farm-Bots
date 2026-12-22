/**
 * How a run plays on the Signal Lighthouse's deck (the island's stage module). Every challenge on this island is a method the tests call, and
 * the engine sends one `end` frame and the visible call (its arguments and what it returned), so the stage shows what the engine really sent
 * and nothing between (deckPlan.ts decides what fits the deck):
 * - The start: the deck takes the call's arguments where it can draw them (the counter, the lamps, the hex boards, the levers); Bossy hovers in
 *   front of the lamp row and the beam stops turning and points south, at the player.
 * - The end (the engine's `end` frame, after the start has had a moment to be read): the deck shows what the method returned; the lamps pop
 *   (0.25 m up and back in 220 ms) as they change. A call that returns codes (encode) lights them one after another and stays on the last.
 *   A returned value that does not fit leaves the start on the deck: the results card has the value.
 * - A call the deck cannot draw at all: a dark deck (nothing from the arrival's picture stays to be mistaken for the run).
 * The win (bus "run:win") is the world's own (winFx.mjs); Bossy goes to his stand. Back to ready, the deck, beam and Bossy return to the arrival.
 * Reduced motion: no pop, no hover; the same states land at once and the codes show as the last one only.
 */
import type { LighthouseWorld } from "@/components/world/blocky/islands/lighthouse/world.mjs";
import type { IslandReply, IslandStage, IslandStageHost } from "@/components/world/host/islandScene";
import type { ReplayClock } from "@/components/world/host/replayDriver";
import { AMBIENT, BLANK, planDeck, type DeckPlan } from "./deckPlan";
import type { LighthouseSite } from "./blockyBuild";

/** How long the start stays on show before the end frame is acted on, and how long each returned code stays. */
export const START_HOLD_SECONDS = 1.2;
export const STEP_SECONDS = 0.9;
const HOVER_LIFT = 0.25;

export function isLighthouseWorld(world: unknown): world is LighthouseWorld {
  return typeof world === "object" && world !== null && "deck" in world && "control" in world && "winFx" in world;
}

function isLighthouseSite(site: unknown): site is LighthouseSite {
  return typeof site === "object" && site !== null && "hover" in site;
}

type Phase = "rest" | "start" | "steps" | "done";

export function createLighthouseStage(host: IslandStageHost): IslandStage {
  const world = host.world;
  if (!isLighthouseWorld(world)) throw new TypeError(`island "${host.payload.islandId}" gave the Signal Lighthouse stage a world without a Signal Deck`);
  if (!isLighthouseSite(host.payload.site)) throw new TypeError(`island "${host.payload.islandId}" sent no Signal Lighthouse site`);
  const { deck, control, bossy } = world;
  const hover = host.payload.site.hover;

  let shownClock: ReplayClock | null = null;
  let reply: IslandReply | null = null;
  let plan: DeckPlan | null = null;
  let phase: Phase = "rest";
  let startedAt = 0;
  let stepAt = 0;
  let stepIndex = 0;
  let endSeen = false;
  let reduced = false;
  let won = false;
  let lastNow = 0;
  let shownIndex = -2;

  const reachedEnd = (clock: ReplayClock): boolean => reply !== null && reply.frames.length > 0 && clock.index >= reply.frames.length - 1;

  function rest(): void {
    plan = null;
    phase = "rest";
    endSeen = false;
    control.bossyBusy = false;
    control.beamHold = 0;
    deck.set(AMBIENT, false);
  }

  function layStart(now: number): void {
    endSeen = false;
    stepIndex = 0;
    if (plan === null || plan.kind !== "deck") {
      // nothing the deck can draw: a dark deck, so nothing of the arrival's picture reads as this run
      phase = "done";
      deck.set(BLANK, !reduced);
      return;
    }
    deck.set(plan.start, !reduced);
    phase = "start";
    startedAt = now;
    stepAt = now;
  }

  /** The run's last picture at once: the end when the engine returned something that fits, else the start (or the last code). */
  function landEnd(): void {
    if (plan === null || plan.kind !== "deck") return;
    deck.set(plan.end ?? plan.steps[plan.steps.length - 1] ?? plan.start, false);
    phase = "done";
  }

  function advance(now: number): void {
    if (plan === null || plan.kind !== "deck") return;
    if (phase === "start" && endSeen) {
      if (reduced) {
        landEnd();
      } else if (now - startedAt >= START_HOLD_SECONDS) {
        phase = "steps";
        stepAt = now - STEP_SECONDS;
        stepIndex = 0;
      }
    }
    if (phase === "steps" && now - stepAt >= STEP_SECONDS) {
      if (stepIndex < plan.steps.length) {
        deck.set(plan.steps[stepIndex], true);
        stepIndex += 1;
        stepAt = now;
      } else {
        if (plan.end !== null) deck.set(plan.end, true);
        phase = "done";
      }
    }
  }

  function driveBossy(dt: number): void {
    if (won || plan === null || plan.kind !== "deck" || reduced) return;
    const st = bossy.state;
    st.x += (hover[0] - st.x) * (1 - Math.exp(-5 * dt));
    st.z += (hover[1] - st.z) * (1 - Math.exp(-6 * dt));
    st.lift += (HOVER_LIFT - st.lift) * (1 - Math.exp(-8 * dt));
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
    plan = planDeck(reply);
    host.bus.emit("run:start", {});
    control.bossyBusy = plan.kind === "deck";
    control.beamHold = 1;
    layStart(now);
    shownIndex = clock.index;
    if (reachedEnd(clock)) {
      endSeen = true;
      if (reduced) landEnd();
    }
  }

  return {
    get busy(): boolean {
      return phase === "start" || phase === "steps";
    },
    sync(clock, replyNow, now, isReduced) {
      const dt = Math.min(0.1, Math.max(0, now - lastNow));
      lastNow = now;
      reduced = isReduced;
      reply = replyNow;
      deck.reduced(isReduced);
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
      control.deckBusy = phase === "start" || phase === "steps";
      driveBossy(dt);
    },
  };
}
