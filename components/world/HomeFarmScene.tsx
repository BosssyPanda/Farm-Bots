"use client";

import { memo, useEffect, useState, type KeyboardEvent, type ReactElement } from "react";
import { BossyPlaceholder } from "@/components/world/bossy/BossyPlaceholder";
import { CameraRig } from "@/components/world/camera/CameraRig";
import { PickPlane } from "@/components/world/cursor/PickPlane";
import { PinNote, type RefusedPin } from "@/components/world/cursor/PinNote";
import { TileOutline } from "@/components/world/cursor/TileOutline";
import { TileTooltip } from "@/components/world/cursor/TileTooltip";
import { FieldLayer } from "@/components/world/field/FieldLayer";
import { HomeFarm } from "@/components/world/islands/home-farm/HomeFarm";
import { HOME_FIELD, HOME_FIELD_RECT, SOIL_HEIGHT_M } from "@/components/world/islands/home-farm/layout";
import { Atmosphere } from "@/components/world/scene/Atmosphere";
import { ProjectionBridge, type RendererStats } from "@/components/world/scene/canvasProbes";
import styles from "@/components/world/scene/scene.module.css";
import { createSceneActivity, createSceneBridge } from "@/components/world/scene/sceneBridge";
import { handleSceneKey } from "@/components/world/scene/sceneKeys";
import { SCENE_THEME } from "@/components/world/scene/sceneTheme";
import { useReducedMotion } from "@/components/world/scene/useReducedMotion";
import { WorldCanvas, type ToneMappingMode } from "@/components/world/scene/WorldCanvas";
import { WORLD_STRINGS as S } from "@/components/world/worldStrings";
import type { FarmModel } from "@/lib/sim/farmModel";
import { clearSelection, pinTile, type TileRef } from "@/lib/stores/selection";

/** How long the pin-limit note stays up. */
const PIN_NOTE_MS = 3_000;

export interface HomeFarmSceneProps {
  /** The replay the playback store moves; the 3D layers read it each drawn frame. */
  readonly clock: FarmModel;
  /** The same run's second replay, for DOM readouts that follow the page's frame. */
  readonly display: FarmModel;
  readonly toneMapping: ToneMappingMode;
  readonly onRendererStats?: (stats: RendererStats) => void;
}

/**
 * The Home Farm scene, first pass: canvas, island, field, Bossy, camera and tile cursor, plus the DOM
 * around them (tooltip, pin note). The region takes focus for the keyboard (sceneKeys.ts) and is busy
 * until the canvas can place the cursor.
 */
function HomeFarmSceneImpl({ clock, display, toneMapping, onRendererStats }: HomeFarmSceneProps): ReactElement {
  const reducedMotion = useReducedMotion();
  const [activity] = useState(createSceneActivity);
  const [bridge] = useState(createSceneBridge);
  const [ready, setReady] = useState(false);
  const [refused, setRefused] = useState<RefusedPin | null>(null);

  useEffect(() => {
    if (refused === null) return undefined;
    const timer = setTimeout(() => setRefused(null), PIN_NOTE_MS);
    return () => clearTimeout(timer);
  }, [refused]);
  useEffect(() => () => clearSelection(), []);

  const pin = (tile: TileRef): void => {
    if (pinTile(tile) === "limit-reached") setRefused({ id: Date.now() });
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (!ready) return;
    if (handleSceneKey(event.key, { placement: HOME_FIELD, bridge, pin })) event.preventDefault();
  };

  return (
    <div
      className={styles.region}
      style={SCENE_THEME}
      tabIndex={0}
      role="application"
      aria-label={S.sceneLabel}
      aria-busy={!ready}
      onKeyDown={handleKeyDown}
    >
      <WorldCanvas activity={activity} reducedMotion={reducedMotion} toneMapping={toneMapping} onRendererStats={onRendererStats}>
        <Atmosphere />
        <HomeFarm activity={activity} reducedMotion={reducedMotion} />
        <FieldLayer model={clock} placement={HOME_FIELD} />
        <BossyPlaceholder model={clock} placement={HOME_FIELD} activity={activity} reducedMotion={reducedMotion} />
        <PickPlane placement={HOME_FIELD} onPin={pin} />
        <TileOutline placement={HOME_FIELD} />
        <CameraRig
          field={HOME_FIELD_RECT}
          placement={HOME_FIELD}
          model={clock}
          activity={activity}
          bridge={bridge}
          reducedMotion={reducedMotion}
        />
        <ProjectionBridge bridge={bridge} groundY={SOIL_HEIGHT_M} onReady={setReady} />
      </WorldCanvas>
      <TileTooltip display={display} clock={clock} plot={HOME_FIELD.plot} />
      <PinNote refused={refused} />
    </div>
  );
}

/** Memoised: the dev HUD re-renders on playback and renderer stats; the scene only on its own props. */
export const HomeFarmScene = memo(HomeFarmSceneImpl);
