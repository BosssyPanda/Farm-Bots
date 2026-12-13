"use client";

import { memo, useState, type ReactElement } from "react";
import { useWebGL } from "@/components/world/fallback/webgl";
import styles from "@/components/world/scene/scene.module.css";
import { createSceneActivity } from "@/components/world/scene/sceneBridge";
import { SCENE_THEME } from "@/components/world/scene/sceneTheme";
import { useReducedMotion } from "@/components/world/scene/useReducedMotion";
import { WorldCanvas } from "@/components/world/scene/WorldCanvas";
import { NO_INSETS } from "@/components/world/stage/insets";
import { WORLD_STRINGS as S } from "@/components/world/worldStrings";
import type { WorldMapSceneProps } from "./LazyWorldMapScene";
import { MapContents } from "./MapContents";
import { MapSky } from "./MapSky";
import { MAP_CAMERA_FAR_M, MAP_CAMERA_NEAR_M } from "./mapCamera";

const MAP_CLIP = Object.freeze({ near: MAP_CAMERA_NEAR_M, far: MAP_CAMERA_FAR_M });

/**
 * The World Map on a canvas of its own (the world stage shares one canvas instead): MapContents, with no
 * shadow pass, drawn only on change by the governor. Without WebGL, or while its context is lost, only the sky
 * gradient shows ([ui]'s labels still work). The root carries data-highlighted; the canvas region is an image;
 * no other DOM chrome.
 */
function WorldMapSceneImpl({ highlighted, suggested, className, onRendererStats, forceNoWebGL = false }: WorldMapSceneProps): ReactElement {
  const reducedMotion = useReducedMotion();
  const webgl = useWebGL(forceNoWebGL);
  const [activity] = useState(createSceneActivity);
  const [placed, setPlaced] = useState(false);
  const rootClass = className === undefined ? styles.mapRoot : `${styles.mapRoot} ${className}`;
  return (
    <div className={rootClass} style={SCENE_THEME} data-highlighted={highlighted ?? ""} aria-busy={webgl !== false && !placed}>
      {webgl === true ? (
        <WorldCanvas
          activity={activity}
          reducedMotion={reducedMotion}
          clip={MAP_CLIP}
          shadows={false}
          label={S.mapLabel}
          onRendererStats={onRendererStats}
          whenLost={<MapSky />}
        >
          <MapContents
            highlighted={highlighted}
            suggested={suggested}
            activity={activity}
            reducedMotion={reducedMotion}
            insets={NO_INSETS}
            onPlaced={setPlaced}
          />
        </WorldCanvas>
      ) : null}
      {webgl === false ? <MapSky /> : null}
    </div>
  );
}

export const WorldMapScene = memo(WorldMapSceneImpl);
