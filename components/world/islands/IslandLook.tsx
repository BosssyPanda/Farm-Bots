"use client";

import type { ReactElement } from "react";
import { IslandBase } from "./base/IslandBase";
import { ISLAND_LANDMARKS } from "./landmarks";
import type { IslandId } from "./registry";

interface IslandLookProps {
  readonly islandId: IslandId;
  /** Ambient motion on (never under reduced motion). */
  readonly turning: boolean;
}

/**
 * An island's geometry and materials behind one seam (brief-world-w4 addendum, look samples (c)): today the
 * shared placeholder plateau and keel plus the island's landmark. The approved look (a block mesher's
 * meshes or realistic models) replaces what this draws without touching playback or the stage.
 */
export function IslandLook({ islandId, turning }: IslandLookProps): ReactElement {
  const { Landmark } = ISLAND_LANDMARKS[islandId];
  return (
    <>
      <IslandBase />
      <Landmark turning={turning} />
    </>
  );
}
