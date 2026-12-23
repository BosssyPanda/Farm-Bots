/**
 * Which run the stage replays (brief-world-w4, lead note: replays are scoped to their island). The latest
 * reply plays only on the island it belongs to; the map and every other island show an empty start, the
 * replay of `useRunReplay(null, …)`. Pure, so both cases are unit-tested.
 */
import type { IslandId } from "@/components/world/islands/registry";
import type { ReplayRun } from "@/lib/sim/types";

/** The key of the empty start: replies are keyed "reply-<n>", so none can look like it. */
export const EMPTY_STAGE_KEY = "stage:empty";

/** useRunReplay's three arguments. */
export interface StageRun {
  readonly run: ReplayRun | null;
  readonly key: string;
  readonly autoplay: boolean;
}

/** The session's StageReplay as the stage reads it: the reply and the island it belongs to. */
export interface ScopedReplay {
  readonly run: ReplayRun | null;
  readonly key: string;
  readonly autoplay: boolean;
  readonly islandId: IslandId | null;
}

const EMPTY_STAGE_RUN: StageRun = Object.freeze({ run: null, key: EMPTY_STAGE_KEY, autoplay: false });

/**
 * The island whose last run the stage may show: none beside a paper (a plain view: the island stands as it was built), and none while the
 * player's own farm stands on the field, or the last challenge would lay its small field, its number boards and its camera into the farm.
 */
export function runIslandOf(islandId: IslandId | null, plain: string | null, onFarm: boolean): IslandId | null {
  return plain === null && !onFarm ? islandId : null;
}

/** The reply on its own island; the empty start anywhere else, and on the map. */
export function stageRunFor(shown: IslandId | null, replay: ScopedReplay): StageRun {
  if (shown === null || replay.islandId !== shown) return EMPTY_STAGE_RUN;
  return { run: replay.run, key: replay.key, autoplay: replay.autoplay };
}
