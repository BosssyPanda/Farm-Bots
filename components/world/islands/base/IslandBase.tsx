"use client";

import { Html } from "@react-three/drei";
import { useEffect, useMemo, type ReactElement } from "react";
import { WORLD_COLORS } from "@/components/world/palette";
import styles from "@/components/world/scene/scene.module.css";
import { WORLD_STRINGS as S } from "@/components/world/worldStrings";
import { buildKeelGeometry, buildPlateauGeometry } from "./baseGeometry";
import { BOSSY_PAD, BRASS_POST } from "./layout";

type Triple = [number, number, number];

const POST_SEGMENTS = 8;
const PAD_SEGMENTS = 24;
const ORIGIN_LABEL_LIFT_M = 0.18;
/** Keeps the "0,0" label under the page's own overlays (drei's default z-index is in the millions). */
const LABEL_Z_RANGE = [1, 0];
const POST_CENTRE: Triple = [0, BRASS_POST.height / 2, 0];
const ORIGIN_LABEL_AT: Triple = [0, BRASS_POST.height + ORIGIN_LABEL_LIFT_M, 0];

/** The grass slab and its tapered rock keel, one mesh each (the World Map instances the same geometry). */
export function Plateau(): ReactElement {
  const slab = useMemo(() => buildPlateauGeometry(), []);
  const keel = useMemo(() => buildKeelGeometry(), []);
  useEffect(
    () => () => {
      slab.dispose();
      keel.dispose();
    },
    [slab, keel],
  );
  return (
    <>
      <mesh geometry={slab} receiveShadow>
        <meshStandardMaterial color={WORLD_COLORS.grass} roughness={0.95} />
      </mesh>
      <mesh geometry={keel}>
        <meshStandardMaterial color={WORLD_COLORS.rock} roughness={1} flatShading />
      </mesh>
    </>
  );
}

/** The brass stake on tile (0, 0)'s north-west corner, labelled in the DOM (no 3D text, no font download). */
function OriginPost(): ReactElement {
  return (
    <group position={[BRASS_POST.x, 0, BRASS_POST.z]}>
      <mesh position={POST_CENTRE} castShadow>
        <cylinderGeometry args={[BRASS_POST.radius, BRASS_POST.radius, BRASS_POST.height, POST_SEGMENTS]} />
        <meshStandardMaterial color={WORLD_COLORS.brass} metalness={0.4} roughness={0.4} />
      </mesh>
      <Html position={ORIGIN_LABEL_AT} center zIndexRange={LABEL_Z_RANGE} pointerEvents="none">
        <span className={styles.originMarker} aria-hidden>
          {S.originMarker}
        </span>
      </Html>
    </group>
  );
}

interface GroundDiscProps {
  readonly spot: { readonly x: number; readonly z: number; readonly radius: number; readonly height: number };
  readonly color: string;
  readonly roughness: number;
  readonly segments: number;
}

/** A flat disc on the plateau: Bossy's pad, Home Farm's pond. */
export function GroundDisc({ spot, color, roughness, segments }: GroundDiscProps): ReactElement {
  return (
    <mesh position={[spot.x, spot.height / 2, spot.z]} receiveShadow>
      <cylinderGeometry args={[spot.radius, spot.radius, spot.height, segments]} />
      <meshStandardMaterial color={color} roughness={roughness} />
    </mesh>
  );
}

/** What every island shares: the plateau on its keel, Bossy's pad and the brass "0,0" post at tile (0, 0). */
export function IslandBase(): ReactElement {
  return (
    <group>
      <Plateau />
      <GroundDisc spot={BOSSY_PAD} color={WORLD_COLORS.pad} roughness={0.9} segments={PAD_SEGMENTS} />
      <OriginPost />
    </group>
  );
}
