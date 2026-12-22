/**
 * The world-only dev page's replay of a captured engine run (fixtures/engine/market-town): the same FarmModel and
 * PlaybackController the stage uses, advanced by the page's frame loop. Dev pages only; the runs are real engine output
 * labelled FIXTURE, never made up. Frames are the unit (150 ms each at 1x), as in the game.
 */
import { FarmModel } from "@/lib/sim/farmModel";
import { PlaybackController } from "@/lib/sim/playbackController";
import type { ReplayRun } from "@/lib/sim/types";

/** One captured run as the dev page receives it (server-read JSON, parsed). */
export interface DevRunFixture {
  readonly id: string;
  readonly passed: boolean;
  readonly run: ReplayRun;
}

export interface DevRunPlayer {
  readonly fixture: DevRunFixture;
  readonly clock: FarmModel;
  readonly controller: PlaybackController;
}

export function createDevRunPlayer(fixture: DevRunFixture): DevRunPlayer {
  const clock = new FarmModel(fixture.run.frames, fixture.run.start);
  return { fixture, clock, controller: new PlaybackController(clock) };
}

/** Whether the player stands on its last frame (the win moment is due when the reply passed). */
export function atEnd(player: DevRunPlayer): boolean {
  return player.clock.frameCount > 0 && player.clock.index === player.clock.frameCount - 1;
}
