"use client";

import { memo, useMemo, useState, type ReactElement } from "react";
import { PinNote } from "@/components/world/cursor/PinNote";
import { TileTooltip } from "@/components/world/cursor/TileTooltip";
import { FieldBoard } from "@/components/world/fallback/FieldBoard";
import { useWebGL } from "@/components/world/fallback/webgl";
import styles from "@/components/world/scene/scene.module.css";
import { createSceneActivity } from "@/components/world/scene/sceneBridge";
import { SCENE_THEME } from "@/components/world/scene/sceneTheme";
import { useReducedMotion } from "@/components/world/scene/useReducedMotion";
import { WorldCanvas } from "@/components/world/scene/WorldCanvas";
import { NO_INSETS } from "@/components/world/stage/insets";
import { islandSceneLabel } from "@/components/world/worldStrings";
import { ISLAND_FIELD } from "./base/layout";
import { IslandContents } from "./IslandContents";
import { emptyIslandReplay, pickIslandReplay } from "./islandReplay";
import type { IslandSceneProps } from "./LazyIslandScene";
import { getIsland } from "./registry";
import { useIslandView } from "./useIslandView";

/**
 * Any island by id on a canvas of its own (the world stage shares one canvas instead): sky, light and fog, the
 * plateau with its landmark, the field from the run's FarmModel (an empty plot without a run) sized by its
 * start frame, Bossy and his prep while the run waits, the camera framing the field plus 1 m at tilt 50°, the
 * tile cursor, tooltip and pins. Without WebGL, or while its context is lost, the 2D board stands in. The
 * region takes focus for the keyboard (sceneKeys.ts) and is busy until the canvas can place the cursor.
 */
function IslandSceneImpl(props: IslandSceneProps): ReactElement {
  const { islandId, clock, display, toneMapping = "agx", onRendererStats, runPhase = "idle", forceNoWebGL = false } = props;
  // getIsland first: an id outside the registry fails with its RangeError, not a destructuring TypeError.
  const label = islandSceneLabel(getIsland(islandId).name);
  const reducedMotion = useReducedMotion();
  const webgl = useWebGL(forceNoWebGL);
  const [activity] = useState(createSceneActivity);
  const [empty] = useState(() => emptyIslandReplay(ISLAND_FIELD.plot));
  const picked = useMemo(() => pickIslandReplay(clock, display), [clock, display]);
  const replay = picked ?? empty;
  const view = useIslandView(islandId);
  const board = <FieldBoard display={replay.display} clock={replay.clock} label={label} />;
  // The 2D board is a picture (its svg carries the name); only the 3D view takes keys.
  const region = webgl === false ? {} : { tabIndex: 0, role: "application", "aria-label": label };

  return (
    <div
      className={styles.region}
      style={SCENE_THEME}
      {...region}
      aria-busy={webgl !== false && !view.ready}
      data-island={islandId}
      onKeyDown={(event) => view.onKeyDown(event, replay.field)}
    >
      {webgl === true ? (
        <WorldCanvas activity={activity} reducedMotion={reducedMotion} toneMapping={toneMapping} onRendererStats={onRendererStats} whenLost={board}>
          <IslandContents
            key={islandId}
            islandId={islandId}
            replay={replay}
            activity={activity}
            bridge={view.bridge}
            reducedMotion={reducedMotion}
            runPhase={runPhase}
            insets={NO_INSETS}
            pin={view.pin}
            onReady={view.onReady}
          />
        </WorldCanvas>
      ) : null}
      {webgl === false ? board : null}
      <TileTooltip display={replay.display} clock={replay.clock} plot={replay.field.plot} />
      <PinNote refused={view.refused} />
    </div>
  );
}

/** Memoised: the dev HUD re-renders on playback and renderer stats; the scene only on its own props. */
export const IslandScene = memo(IslandSceneImpl);
