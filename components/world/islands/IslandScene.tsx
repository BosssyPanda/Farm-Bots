"use client";

import { memo, useEffect, useState, type KeyboardEvent, type ReactElement } from "react";
import { BossyPlaceholder } from "@/components/world/bossy/BossyPlaceholder";
import { CameraRig } from "@/components/world/camera/CameraRig";
import { PickPlane } from "@/components/world/cursor/PickPlane";
import { PinNote, type RefusedPin } from "@/components/world/cursor/PinNote";
import { TileOutline } from "@/components/world/cursor/TileOutline";
import { TileTooltip } from "@/components/world/cursor/TileTooltip";
import { FieldLayer } from "@/components/world/field/FieldLayer";
import { Atmosphere } from "@/components/world/scene/Atmosphere";
import { ProjectionBridge } from "@/components/world/scene/canvasProbes";
import styles from "@/components/world/scene/scene.module.css";
import { createSceneActivity, createSceneBridge, type SceneActivity, type SceneBridge } from "@/components/world/scene/sceneBridge";
import { handleSceneKey } from "@/components/world/scene/sceneKeys";
import { SCENE_THEME } from "@/components/world/scene/sceneTheme";
import { useReducedMotion } from "@/components/world/scene/useReducedMotion";
import { WorldCanvas } from "@/components/world/scene/WorldCanvas";
import { islandSceneLabel } from "@/components/world/worldStrings";
import { clearSelection, pinTile, type TileRef } from "@/lib/stores/selection";
import { ISLAND_FIELD, ISLAND_FIELD_RECT, SOIL_HEIGHT_M } from "./base/layout";
import { IslandBase } from "./base/IslandBase";
import { emptyIslandReplay, pickIslandReplay, type IslandReplay } from "./islandReplay";
import { ISLAND_LANDMARKS, type IslandLandmark } from "./landmarks";
import type { IslandSceneProps } from "./LazyIslandScene";
import { getIsland } from "./registry";

/** How long the pin-limit note stays up. */
const PIN_NOTE_MS = 3_000;

/** Pins a tile, and briefly shows the limit note when the pin limit refuses it. */
function usePinning(): { readonly refused: RefusedPin | null; readonly pin: (tile: TileRef) => void } {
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
  return { refused, pin };
}

interface IslandContentsProps {
  readonly Landmark: IslandLandmark["Landmark"];
  readonly turning: boolean;
  readonly replay: IslandReplay;
  readonly activity: SceneActivity;
  readonly bridge: SceneBridge;
  readonly reducedMotion: boolean;
  readonly pin: (tile: TileRef) => void;
  readonly onReady: (ready: boolean) => void;
}

/** Everything inside the canvas: sky, island and landmark, field, Bossy, tile cursor and camera. */
function IslandContents({ Landmark, turning, replay, activity, bridge, reducedMotion, pin, onReady }: IslandContentsProps): ReactElement {
  return (
    <>
      <Atmosphere />
      <IslandBase />
      <Landmark turning={turning} />
      <FieldLayer model={replay.clock} placement={ISLAND_FIELD} />
      <BossyPlaceholder model={replay.clock} placement={ISLAND_FIELD} activity={activity} reducedMotion={reducedMotion} />
      <PickPlane placement={ISLAND_FIELD} onPin={pin} />
      <TileOutline placement={ISLAND_FIELD} />
      <CameraRig
        field={ISLAND_FIELD_RECT}
        placement={ISLAND_FIELD}
        model={replay.clock}
        activity={activity}
        bridge={bridge}
        reducedMotion={reducedMotion}
      />
      <ProjectionBridge bridge={bridge} groundY={SOIL_HEIGHT_M} onReady={onReady} />
    </>
  );
}

/**
 * Any island by id (brief step 5): sky, light and fog, the plateau with its landmark, the field from the
 * run's FarmModel (an empty plot without a run), Bossy, the camera framing the field plus 1 m at tilt 50°,
 * the tile cursor, tooltip and pins. The region takes focus for the keyboard (sceneKeys.ts) and is busy
 * until the canvas can place the cursor.
 */
function IslandSceneImpl({ islandId, clock, display, toneMapping = "agx", onRendererStats }: IslandSceneProps): ReactElement {
  // getIsland first: an id outside the registry fails with its RangeError, not a destructuring TypeError.
  const { Landmark, ambient } = ISLAND_LANDMARKS[getIsland(islandId).id];
  const reducedMotion = useReducedMotion();
  const [activity] = useState(createSceneActivity);
  const [bridge] = useState(createSceneBridge);
  const [empty] = useState(() => emptyIslandReplay(ISLAND_FIELD.plot));
  const [ready, setReady] = useState(false);
  const { refused, pin } = usePinning();
  const replay = pickIslandReplay(clock, display) ?? empty;
  const turning = ambient && !reducedMotion;

  useEffect(() => {
    activity.setAmbient(turning);
    return () => activity.setAmbient(false);
  }, [activity, turning]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (ready && handleSceneKey(event.key, { placement: ISLAND_FIELD, bridge, pin })) event.preventDefault();
  };

  return (
    <div
      className={styles.region}
      style={SCENE_THEME}
      tabIndex={0}
      role="application"
      aria-label={islandSceneLabel(getIsland(islandId).name)}
      aria-busy={!ready}
      data-island={islandId}
      onKeyDown={handleKeyDown}
    >
      <WorldCanvas activity={activity} reducedMotion={reducedMotion} toneMapping={toneMapping} onRendererStats={onRendererStats}>
        <IslandContents
          Landmark={Landmark}
          turning={turning}
          replay={replay}
          activity={activity}
          bridge={bridge}
          reducedMotion={reducedMotion}
          pin={pin}
          onReady={setReady}
        />
      </WorldCanvas>
      <TileTooltip display={replay.display} clock={replay.clock} plot={ISLAND_FIELD.plot} />
      <PinNote refused={refused} />
    </div>
  );
}

/** Memoised: the dev HUD re-renders on playback and renderer stats; the scene only on its own props. */
export const IslandScene = memo(IslandSceneImpl);
