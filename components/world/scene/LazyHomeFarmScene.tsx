"use client";

import dynamic from "next/dynamic";
import { WORLD_STRINGS as S } from "@/components/world/worldStrings";
import styles from "./scene.module.css";
import { SCENE_THEME } from "./sceneTheme";

/** The Home Farm scene, loaded on the client only: three.js and WebGL never run on the server. */
export const LazyHomeFarmScene = dynamic(
  () => import("@/components/world/HomeFarmScene").then((module) => module.HomeFarmScene),
  {
    ssr: false,
    loading: () => (
      <p className={styles.loading} style={SCENE_THEME}>
        {S.loading}
      </p>
    ),
  },
);
