/**
 * How a run plays on the Call Rail (Hedge Maze's stage module). Every challenge on this island is a method the tests call with a number
 * (factorial, sumTo, power, cutCost), and the engine answers a run with ONE visible call (its method, its arguments, what it returned,
 * what the checks expected) and one end frame: no call frames and no return frames. So the stage shows what was really sent and nothing
 * between it:
 * - the run starts: Bossy flies to the first slot of the rail and ONE marble cube drops onto it carrying the real arguments ("4", or "6,4");
 * - the call returned: the cube turns gold and the tag shows the real returned value, or the cube turns red when that value is not the
 *   expected one; a call that never returned (a crash, such as a stack overflow) turns the cube red and shakes it, the tag still the arguments;
 * - a reply with no call (the field run of a free plot) puts nothing on the rail.
 * No stack of cubes is drawn: the engine does not say how deep the calls went (recipeGaps in the report: call and return frames).
 * The win (bus "run:win", on a pass): the gold value rises from the cube to the Topiary Tree's top, the tree lights node by node, fireworks
 * and the golden wave follow (the world's half, blocky/islands/hedge/world.mjs). Reduced motion: the cube and the value land at once, no
 * flight, the tree lights at once.
 */
import type { HedgeWorld } from "@/components/world/blocky/islands/hedge/world.mjs";
import type { Cancelable } from "@/components/world/blocky/shared/util.mjs";
import type { IslandReply, IslandStage, IslandStageHost } from "@/components/world/host/islandScene";
import type { ReplayClock } from "@/components/world/host/replayDriver";

/** The seconds from the cube's landing to its return: the drop (0.38 s) and its squash (0.12 s) are seen first. */
export const RETURN_DELAY_SECONDS = 0.7;
/** Bossy's flight to his place in front of the rail. */
export const SWOOP_SECONDS = 0.6;

export type CallOutcome = "right" | "wrong" | "crashed";

/** What the rail shows of one reply: the call's real words, and how it ended. */
export interface CallView {
  /** The arguments as the engine wrote them, joined by commas: "4", "6,4". */
  readonly args: string;
  /** What the call returned as a literal, or null when it never returned. */
  readonly returned: string | null;
  readonly outcome: CallOutcome;
}

/** The rail's view of a reply, or null when the reply has no visible call (nothing is drawn then). */
export function callViewOf(reply: IslandReply | null): CallView | null {
  const call = reply?.call;
  if (call === undefined || call === null) return null;
  const returned = call.returned ?? null;
  if (returned === null) return { args: call.args.join(","), returned: null, outcome: "crashed" };
  const expected = call.expected ?? null;
  return { args: call.args.join(","), returned, outcome: expected === null || expected === returned ? "right" : "wrong" };
}

export function isHedgeWorld(world: unknown): world is HedgeWorld {
  return typeof world === "object" && world !== null && "rail" in world && "tree" in world && "cast" in world;
}

export function createHedgeStage(host: IslandStageHost): IslandStage {
  const world = host.world;
  if (!isHedgeWorld(world)) throw new TypeError(`island "${host.payload.islandId}" gave the Hedge Maze stage a world without a Call Rail`);
  const { rail, bossy, control, stand } = world;
  let shownClock: ReplayClock | null = null;
  let shownReply: IslandReply | null = null;
  let pending: Cancelable | null = null;

  function clear(): void {
    pending?.cancel();
    pending = null;
    rail.rest();
    control.bossyBusy = false;
  }

  function play(view: CallView, reduced: boolean): void {
    host.bus.emit("run:start", {});
    host.resetVictory();
    control.bossyBusy = true;
    if (reduced) bossy.place(stand[0], stand[1]);
    else {
      bossy.moveTo(stand[0], stand[1], SWOOP_SECONDS);
      bossy.state.lift = 0.5;
    }
    rail.begin(view.args, reduced);
    const land = (): void => {
      pending = null;
      if (view.outcome === "crashed") rail.overflow(reduced);
      else rail.finish(view.returned ?? "", view.outcome === "right" ? "gold" : "red", reduced);
    };
    if (reduced) land();
    else pending = host.timeline.at(RETURN_DELAY_SECONDS, land);
  }

  function begin(clock: ReplayClock, reply: IslandReply | null, reduced: boolean): void {
    const hadRun = shownClock !== null && shownClock.frameCount > 0;
    shownClock = clock;
    shownReply = reply;
    clear();
    const view = clock.frameCount === 0 ? null : callViewOf(reply);
    if (view === null) {
      if (hadRun) host.returnToHero(reduced);
      return;
    }
    play(view, reduced);
  }

  return {
    get busy(): boolean {
      return rail.busy || pending !== null;
    },
    sync(clock, reply, _now, reduced) {
      if (clock !== shownClock) begin(clock, reply, reduced);
      else if (reply !== shownReply && reply !== null) shownReply = reply;
    },
  };
}
