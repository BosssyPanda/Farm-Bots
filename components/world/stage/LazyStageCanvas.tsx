"use client";

import dynamic from "next/dynamic";
import type { ReactElement } from "react";
import styles from "@/components/world/scene/scene.module.css";
import { SCENE_THEME } from "@/components/world/scene/sceneTheme";
import type { StageShown } from "./stageView";

/** The sky gradient while the canvas code loads, so the window never flashes the page colour. */
function StageSky(): ReactElement {
  return <div className={styles.stageRoot} style={SCENE_THEME} aria-hidden="true" />;
}

/** The stage's canvas, its three.js and R3F code in a chunk of its own, loaded on /map and /island/* only. */
export const LazyStageCanvas = dynamic<{ readonly view: StageShown }>(
  () => import("./StageCanvas").then((module) => module.StageCanvas),
  { ssr: false, loading: StageSky },
);
