"use client";

import { memo, type ReactElement } from "react";
import { IslandScene } from "@/components/world/islands/IslandScene";
import type { RendererStats } from "@/components/world/scene/canvasProbes";
import type { ToneMappingMode } from "@/components/world/scene/WorldCanvas";
import type { FarmModel } from "@/lib/sim/farmModel";

export interface HomeFarmSceneProps {
  /** The replay the playback store moves; the 3D layers read it each drawn frame. */
  readonly clock: FarmModel;
  /** The same run's second replay, for DOM readouts that follow the page's frame. */
  readonly display: FarmModel;
  readonly toneMapping: ToneMappingMode;
  readonly onRendererStats?: (stats: RendererStats) => void;
}

/** The Home Farm scene: a thin wrapper over the generic island scene, kept for existing callers. */
function HomeFarmSceneImpl(props: HomeFarmSceneProps): ReactElement {
  return <IslandScene islandId="home-farm" {...props} />;
}

export const HomeFarmScene = memo(HomeFarmSceneImpl);
