"use client";

import { useEffect, useMemo, type ReactElement } from "react";
import { BackSide } from "three";
import { WORLD_COLORS } from "@/components/world/palette";
import { FOG, HEMISPHERE, SHADOW, SUN, sunPosition } from "./light";
import { SKY_RADIUS_M, buildSkyDomeGeometry } from "./skyDome";

const SUN_AT = sunPosition(SUN.elevationDeg, SUN.distanceM);
const SUN_POSITION: [number, number, number] = [SUN_AT.x, SUN_AT.y, SUN_AT.z];
const SHADOW_MAP_SIZE: [number, number] = [SHADOW.mapSize, SHADOW.mapSize];
const HEMISPHERE_ARGS: [string, string, number] = [HEMISPHERE.sky, HEMISPHERE.ground, HEMISPHERE.intensity];
/** Drawn first, behind everything. */
const SKY_RENDER_ORDER = -1;

interface AtmosphereProps {
  /** FogExp2 density; the World Map spreads its haze over a far larger view. */
  readonly fogDensity?: number;
  /** The sky dome's radius; the camera must stay well inside it. */
  readonly skyRadiusM?: number;
  /** The sun casts shadows in island scenes; the World Map draws no shadow pass. */
  readonly castShadows?: boolean;
}

/** Sun, sky fill, fog and the gradient sky dome. The dome ignores fog and tone mapping, so its hexes show as given. */
export function Atmosphere({ fogDensity = FOG.density, skyRadiusM = SKY_RADIUS_M, castShadows = true }: AtmosphereProps): ReactElement {
  const sky = useMemo(() => buildSkyDomeGeometry(skyRadiusM, WORLD_COLORS.skyTop, WORLD_COLORS.skyHorizon), [skyRadiusM]);
  const fogArgs = useMemo((): [string, number] => [FOG.color, fogDensity], [fogDensity]);
  useEffect(() => () => sky.dispose(), [sky]);
  return (
    <>
      <fogExp2 attach="fog" args={fogArgs} />
      <hemisphereLight args={HEMISPHERE_ARGS} />
      <directionalLight
        position={SUN_POSITION}
        color={SUN.color}
        intensity={SUN.intensity}
        castShadow={castShadows}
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
