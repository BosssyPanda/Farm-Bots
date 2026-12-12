"use client";

import dynamic from "next/dynamic";
import type { IslandId } from "@/components/world/islands/registry";
import type { RendererStats } from "@/components/world/scene/canvasProbes";
import styles from "@/components/world/scene/scene.module.css";
import { SCENE_THEME } from "@/components/world/scene/sceneTheme";

export interface WorldMapSceneProps {
  readonly highlighted: IslandId | null;
  readonly suggested: IslandId | null;
  readonly className?: string;
  /** /dev/world's renderer readout only (draw calls, triangles); outside the [ui] contract, which never sets it. */
  readonly onRendererStats?: (stats: RendererStats) => void;
}

/** The World Map scene, loaded on the client only. While it loads, an empty busy box holds its place. */
export const LazyWorldMapScene = dynamic(() => import("./WorldMapScene").then((module) => module.WorldMapScene), {
  ssr: false,
  loading: () => <div className={styles.mapRoot} style={SCENE_THEME} aria-busy="true" />,
});
