"use client";

import dynamic from "next/dynamic";
import type { ReactElement } from "react";
import styles from "@/components/world/scene/scene.module.css";
import { SCENE_THEME } from "@/components/world/scene/sceneTheme";
import { useMapView } from "@/lib/stores/mapView";
import { islandBackdrop } from "./islandBackdrop";
import type { StageShown } from "./stageView";

/** The sky of the island that will appear, while the canvas code loads, so the window never flashes the page colour or plain blue. */
function StageSky(): ReactElement {
  const at = useMapView((state) => state.at);
  return <div className={styles.stageRoot} style={{ ...SCENE_THEME, ...islandBackdrop(at) }} aria-hidden="true" />;
}

/** The stage's canvas, its three.js and R3F code in a chunk of its own, loaded on /map and /island/* only. */
export const LazyStageCanvas = dynamic<{ readonly view: StageShown }>(
  () => import("./StageCanvas").then((module) => module.StageCanvas),
  { ssr: false, loading: StageSky },
);
