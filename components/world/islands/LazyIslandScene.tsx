"use client";

import dynamic from "next/dynamic";
import type { RendererStats } from "@/components/world/scene/canvasProbes";
import styles from "@/components/world/scene/scene.module.css";
import { SCENE_THEME } from "@/components/world/scene/sceneTheme";
import type { ToneMappingMode } from "@/components/world/scene/WorldCanvas";
import type { RunPhase } from "@/components/world/bossy/prep";
import { WORLD_STRINGS as S } from "@/components/world/worldStrings";
import type { FarmModel } from "@/lib/sim/farmModel";
import type { IslandId } from "./registry";

export interface IslandSceneProps {
  readonly islandId: IslandId;
  readonly clock?: FarmModel;
  readonly display?: FarmModel;
  /** Default "agx" (AgX, founder ruling 2026-12-08); "neutral" only for the /dev/world comparison toggle. */
  readonly toneMapping?: ToneMappingMode;
  readonly onRendererStats?: (stats: RendererStats) => void;
  /** The run's phase (default "idle"): "waiting" is Bossy's prep, "replay" the reply's replay. */
  readonly runPhase?: RunPhase;
  /** /dev/world's `?nowebgl=1` only: draw the 2D board as if WebGL were off. Outside the [ui] contract. */
  readonly forceNoWebGL?: boolean;
}

/** Any island's scene, loaded on the client only: three.js and WebGL never run on the server. */
export const LazyIslandScene = dynamic(() => import("./IslandScene").then((module) => module.IslandScene), {
  ssr: false,
  loading: () => (
    <p className={styles.loading} style={SCENE_THEME}>
      {S.loading}
    </p>
  ),
});
