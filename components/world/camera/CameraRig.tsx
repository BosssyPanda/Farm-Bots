"use client";

import { CameraControls, type CameraControlsImpl } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef, type ReactElement, type RefObject } from "react";
import { tileCenter, type FieldPlacement } from "@/components/world/cursor/pick";
import { SOIL_HEIGHT_M } from "@/components/world/islands/base/layout";
import type { SceneActivity, SceneBridge } from "@/components/world/scene/sceneBridge";
import { NO_INSETS, visibleViewport, type WorldInsets } from "@/components/world/stage/insets";
import type { FarmModel } from "@/lib/sim/farmModel";
import {
  MAX_DISTANCE_M,
  MAX_TILT_DEG,
  MIN_DISTANCE_M,
  MIN_TILT_DEG,
  homePose,
  tiltToPolar,
  type CameraPose,
  type GroundRect,
} from "./frame";

/** F brings the camera at least this close to Bossy. */
const FOCUS_DISTANCE_M = 14;
/** camera-controls' default smoothing (s); 0 makes every move instant under reduced motion. */
const SMOOTH_TIME_S = 0.25;
const DRAGGING_SMOOTH_TIME_S = 0.125;
/** Steepest view (tilt 65°) is the smallest polar angle; flattest (tilt 25°) the largest. */
const MIN_POLAR_RAD = tiltToPolar(MAX_TILT_DEG);
const MAX_POLAR_RAD = tiltToPolar(MIN_TILT_DEG);

interface CameraRigProps {
  readonly field: GroundRect;
  readonly placement: FieldPlacement;
  readonly model: FarmModel;
  readonly activity: SceneActivity;
  readonly bridge: SceneBridge;
  readonly reducedMotion: boolean;
  /** Docked panels: the Home view frames the field for the area they leave visible. */
  readonly insets?: WorldInsets;
}

function placeAt(rig: CameraControlsImpl, pose: CameraPose, animate: boolean): void {
  const { position, target } = pose;
  void rig.setLookAt(position.x, position.y, position.z, target.x, target.y, target.z, animate);
}

function mountedRig(controls: RefObject<CameraControlsImpl | null>): CameraControlsImpl {
  const rig = controls.current;
  if (rig === null) throw new Error("the camera rig is not mounted");
  return rig;
}

/**
 * The orbit camera (drei CameraControls): FOV 30° looking north, tilt 25-65°, distance 12-42 m. It opens
 * on the Home view (the field plus 1 m at tilt 50° for the visible area's aspect) and registers the F and
 * Home commands with the scene bridge. Moves are instant under reduced motion.
 */
export function CameraRig({ field, placement, model, activity, bridge, reducedMotion, insets = NO_INSETS }: CameraRigProps): ReactElement {
  const controls = useRef<CameraControlsImpl>(null);
  const homedFor = useRef<string | null>(null);
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);
  const visible = visibleViewport({ width, height }, insets);
  // Nothing visible (panels cover the canvas while they reflow): keep the camera where it is.
  const aspect = visible === null ? null : visible.width / visible.height;

  // Home once per field: a new run on a plot of another size re-frames; a resize does not.
  const fieldKey = `${field.centerX},${field.centerZ},${field.width},${field.depth}`;
  useLayoutEffect(() => {
    if (aspect === null || homedFor.current === fieldKey) return;
    homedFor.current = fieldKey;
    placeAt(mountedRig(controls), homePose(field, aspect), false);
  }, [aspect, field, fieldKey]);
  useEffect(() => () => activity.setCameraMoving(false), [activity]);

  useEffect(() => {
    const animate = !reducedMotion;
    bridge.setCamera({
      home: () => {
        if (aspect !== null) placeAt(mountedRig(controls), homePose(field, aspect), animate);
      },
      focusBossy: () => {
        const rig = mountedRig(controls);
        const spot = tileCenter(placement, { x: model.droneX, y: model.droneY });
        void rig.moveTo(spot.x, SOIL_HEIGHT_M, spot.z, animate);
        if (rig.distance > FOCUS_DISTANCE_M) void rig.dollyTo(FOCUS_DISTANCE_M, animate);
      },
    });
    return () => bridge.setCamera(null);
  }, [aspect, bridge, field, model, placement, reducedMotion]);

  return (
    <CameraControls
      ref={controls}
      minPolarAngle={MIN_POLAR_RAD}
      maxPolarAngle={MAX_POLAR_RAD}
      minDistance={MIN_DISTANCE_M}
      maxDistance={MAX_DISTANCE_M}
      smoothTime={reducedMotion ? 0 : SMOOTH_TIME_S}
      draggingSmoothTime={reducedMotion ? 0 : DRAGGING_SMOOTH_TIME_S}
      onWake={() => activity.setCameraMoving(true)}
      onSleep={() => activity.setCameraMoving(false)}
    />
  );
}
