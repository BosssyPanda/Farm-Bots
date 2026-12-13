"use client";

import { useEffect, useMemo, type ReactElement } from "react";
import { BossyPlaceholder } from "@/components/world/bossy/BossyPlaceholder";
import type { RunPhase } from "@/components/world/bossy/prep";
import { CameraRig } from "@/components/world/camera/CameraRig";
import { PickPlane } from "@/components/world/cursor/PickPlane";
import { placementRect } from "@/components/world/cursor/pick";
import { TileOutline } from "@/components/world/cursor/TileOutline";
import { FieldLayer } from "@/components/world/field/FieldLayer";
import { Atmosphere } from "@/components/world/scene/Atmosphere";
import { ProjectionBridge } from "@/components/world/scene/canvasProbes";
import { InsetLens } from "@/components/world/scene/InsetLens";
import type { SceneActivity, SceneBridge } from "@/components/world/scene/sceneBridge";
import { SceneReveal } from "@/components/world/scene/SceneReveal";
import { ISLAND_CLIP } from "@/components/world/scene/WorldCanvas";
import type { WorldInsets } from "@/components/world/stage/insets";
import type { TileRef } from "@/lib/stores/selection";
import { SOIL_HEIGHT_M } from "./base/layout";
import type { IslandReplay } from "./islandReplay";
import { IslandLook } from "./IslandLook";
import { ISLAND_LANDMARKS } from "./landmarks";
import { getIsland, type IslandId } from "./registry";

export interface IslandContentsProps {
  readonly islandId: IslandId;
  readonly replay: IslandReplay;
  readonly activity: SceneActivity;
  readonly bridge: SceneBridge;
  readonly reducedMotion: boolean;
  readonly runPhase: RunPhase;
  readonly insets: WorldInsets;
  readonly pin: (tile: TileRef) => void;
  readonly onReady: (ready: boolean) => void;
}

/**
 * Everything an island draws inside the canvas: sky, island and landmark, the run's field (sized by its start
 * frame), Bossy and his prep, the tile cursor and the camera. The standalone island scene and the world stage
 * both mount it, keyed by island, so each island opens fresh. Set up in short tasks (SceneReveal); `onReady`
 * turns true once the island is drawn. Tells the governor about the windmill and a waiting run.
 */
export function IslandContents(props: IslandContentsProps): ReactElement {
  const { islandId, replay, activity, bridge, reducedMotion, runPhase, insets, pin, onReady } = props;
  const { ambient } = ISLAND_LANDMARKS[getIsland(islandId).id];
  const turning = ambient && !reducedMotion;
  const { field } = replay;
  const fieldRect = useMemo(() => placementRect(field), [field]);

  useEffect(() => {
    activity.setAmbient(turning);
    return () => activity.setAmbient(false);
  }, [activity, turning]);
  useEffect(() => {
    activity.setWaiting(runPhase === "waiting");
    return () => activity.setWaiting(false);
  }, [activity, runPhase]);

  const ready = <ProjectionBridge bridge={bridge} groundY={SOIL_HEIGHT_M} onReady={onReady} />;
  return (
    <SceneReveal activity={activity} afterReveal={ready}>
      <Atmosphere />
      <InsetLens insets={insets} near={ISLAND_CLIP.near} far={ISLAND_CLIP.far} />
      <IslandLook islandId={islandId} turning={turning} />
      <FieldLayer key={`${field.plot.width}x${field.plot.height}`} model={replay.clock} placement={field} />
      <BossyPlaceholder model={replay.clock} placement={field} activity={activity} reducedMotion={reducedMotion} runPhase={runPhase} />
      <PickPlane placement={field} onPin={pin} />
      <TileOutline placement={field} />
      <CameraRig field={fieldRect} placement={field} model={replay.clock} activity={activity} bridge={bridge} reducedMotion={reducedMotion} insets={insets} />
    </SceneReveal>
  );
}
