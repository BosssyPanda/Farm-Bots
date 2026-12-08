"use client";

import { useEffect, useMemo, type ReactElement } from "react";
import { BackSide } from "three";
import { WORLD_COLORS } from "@/components/world/palette";
import { FOG, HEMISPHERE, SHADOW, SUN, sunPosition } from "./light";
import { SKY_RADIUS_M, buildSkyDomeGeometry } from "./skyDome";

const SUN_AT = sunPosition(SUN.elevationDeg, SUN.distanceM);
const SUN_POSITION: [number, number, number] = [SUN_AT.x, SUN_AT.y, SUN_AT.z];
const SHADOW_MAP_SIZE: [number, number] = [SHADOW.mapSize, SHADOW.mapSize];
const FOG_ARGS: [string, number] = [FOG.color, FOG.density];
const HEMISPHERE_ARGS: [string, string, number] = [HEMISPHERE.sky, HEMISPHERE.ground, HEMISPHERE.intensity];
/** Drawn first, behind everything. */
const SKY_RENDER_ORDER = -1;

/** Sun, sky fill, fog and the gradient sky dome. The dome ignores fog and tone mapping, so its hexes show as given. */
export function Atmosphere(): ReactElement {
  const sky = useMemo(() => buildSkyDomeGeometry(SKY_RADIUS_M, WORLD_COLORS.skyTop, WORLD_COLORS.skyHorizon), []);
  useEffect(() => () => sky.dispose(), [sky]);
  return (
    <>
      <fogExp2 attach="fog" args={FOG_ARGS} />
      <hemisphereLight args={HEMISPHERE_ARGS} />
      <directionalLight
        position={SUN_POSITION}
        color={SUN.color}
        intensity={SUN.intensity}
        castShadow
        shadow-mapSize={SHADOW_MAP_SIZE}
        shadow-normalBias={SHADOW.normalBias}
        shadow-camera-left={-SHADOW.extentM}
        shadow-camera-right={SHADOW.extentM}
        shadow-camera-top={SHADOW.extentM}
        shadow-camera-bottom={-SHADOW.extentM}
        shadow-camera-near={SHADOW.nearM}
        shadow-camera-far={SHADOW.farM}
      />
      <mesh geometry={sky} renderOrder={SKY_RENDER_ORDER} frustumCulled={false}>
        <meshBasicMaterial vertexColors side={BackSide} fog={false} depthWrite={false} toneMapped={false} />
      </mesh>
    </>
  );
}
