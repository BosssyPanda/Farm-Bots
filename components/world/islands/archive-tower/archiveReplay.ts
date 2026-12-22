/**
 * How a run plays on the Ledger Floor (Archive Tower's stage module). The island's challenge, harvest-log, is a method the tests call with a file
 * name (logHarvest("monday.txt")), and the engine answers a run with ONE visible call (its method, its arguments, what it returned, what the checks
 * expected) and one end frame: no read frames, no write frames, and no copy of the folder's files, before or after. So the stage shows what was
 * really sent and nothing between it:
 * - the run starts: Bossy flies to the stage's south edge and the file's name, as the call named it, shows on a plate over the folder rack's open drawer;
 * - the call returned: the Result Wall clears its painted cells and builds the returned number, column by column, cream when it is the number the
 *   checks expected (the stage does not know the verdict: the log's own check may still fail) and red when it is not; a call that never returned
 *   (a crash) builds a red X; on a pass the world turns the cream digits gold;
 * - a reply with no call (a free plot's run) shows nothing.
 * No line of the file is drawn (the engine does not send them) and no log line is drawn (a pass proves it was written, a failure does not say).
 * The win (bus "run:win", on a pass): the world's half plays (fireworks from the tower's roof, the golden wave, the presses, the owl, every lantern,
 * the Great Filing: the 20 drawers, the swirling pages, the wax seal on the wall). Reduced motion: the plate and the digits show at once, the seal
 * appears, nothing flies.
 * A database task (lib/stores/sqlStage.ts) is drawn on the floor by the world's sqlFloor (blocky/islands/archive/sqlFloor.mjs): showSql() hands it the
 * screen's view and tells the store when the rows have been shown.
 */
import { fileNameOf, wallText } from "@/components/world/blocky/islands/archive/stage.mjs";
import type { ArchiveWorld } from "@/components/world/blocky/islands/archive/world.mjs";
import type { Cancelable } from "@/components/world/blocky/shared/util.mjs";
import type { IslandReply, IslandStage, IslandStageHost } from "@/components/world/host/islandScene";
import type { ReplayClock } from "@/components/world/host/replayDriver";
import { useSqlStage, type SqlStageView } from "@/lib/stores/sqlStage";

/** The seconds from the run's start to the call's return: the plate pops in and Bossy arrives first. */
export const RETURN_DELAY_SECONDS = 0.7;
/** Bossy's flight to his place at the south edge. */
export const SWOOP_SECONDS = 0.6;

export type CallOutcome = "right" | "wrong" | "crashed";

/** What the stage shows of one reply: the file the call named, the text the wall builds, and how the call ended. */
export interface CallView {
  /** The first argument as a file name for the plate (upper case, at most 14 characters), or null when it is no string literal. */
  readonly fileName: string | null;
  /** What the wall builds: the returned value's characters, or "X" when the call never returned. */
  readonly wall: string;
  readonly outcome: CallOutcome;
}

/** The stage's view of a reply, or null when the reply has no visible call (nothing is drawn then). */
export function callViewOf(reply: IslandReply | null): CallView | null {
  const call = reply?.call;
  if (call === undefined || call === null) return null;
  const fileName = call.args.length > 0 ? fileNameOf(call.args[0]) : null;
  const returned = call.returned ?? null;
  if (returned === null) return { fileName, wall: "X", outcome: "crashed" };
  const expected = call.expected ?? null;
  const wall = wallText(returned);
  return { fileName, wall: wall === "" ? "X" : wall, outcome: expected === null || expected === returned ? "right" : "wrong" };
}

export function isArchiveWorld(world: unknown): world is ArchiveWorld {
  return typeof world === "object" && world !== null && "wall" in world && "tag" in world && "seal" in world;
}

export function createArchiveStage(host: IslandStageHost): IslandStage {
  const world = host.world;
  if (!isArchiveWorld(world)) throw new TypeError(`island "${host.payload.islandId}" gave the Archive Tower stage a world without a Result Wall`);
  const { wall, tag, seal, bossy, control, stand } = world;
  let shownClock: ReplayClock | null = null;
  let shownReply: IslandReply | null = null;
  let pending: Cancelable | null = null;

  function clear(): void {
    pending?.cancel();
    pending = null;
    wall.rest();
    tag.rest();
    seal.rest();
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
    if (view.fileName !== null) tag.show(view.fileName, reduced);
    const land = (): void => {
      pending = null;
      wall.show(view.wall, view.outcome === "right" ? "call" : "red", reduced);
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
      return wall.busy || tag.busy || seal.busy || pending !== null || world.sqlFloor.busy;
    },
    showSql(view: SqlStageView | null, reduced: boolean): void {
      if (view === null) {
        world.sqlFloor.rest();
        return;
      }
      world.sqlFloor.show(view, { reduced, onShown: () => useSqlStage.getState().markShown(view.run) });
    },
    sync(clock, reply, _now, reduced) {
      if (clock !== shownClock) begin(clock, reply, reduced);
      else if (reply !== shownReply && reply !== null) shownReply = reply;
    },
  };
}
