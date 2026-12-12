"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement, type RefObject } from "react";
import { Matrix4, PerspectiveCamera, type Group, type InstancedMesh } from "three";
import { buildKeelGeometry, buildPlateauGeometry } from "@/components/world/islands/base/baseGeometry";
import { ISLAND_LANDMARKS } from "@/components/world/islands/landmarks";
import { listIslands, type IslandEntry, type IslandId } from "@/components/world/islands/registry";
import { WORLD_COLORS } from "@/components/world/palette";
import { Atmosphere } from "@/components/world/scene/Atmosphere";
import { InsetLens } from "@/components/world/scene/InsetLens";
import type { SceneActivity } from "@/components/world/scene/sceneBridge";
import { ReadySignal, SceneReveal } from "@/components/world/scene/SceneReveal";
import { visibleViewport, type WorldInsets } from "@/components/world/stage/insets";
import { MAP_CAMERA_FAR_M, MAP_CAMERA_NEAR_M, mapCameraPose } from "./mapCamera";
import { liftGoal, stepLift } from "./mapLift";

const ISLANDS = listIslands();
/** Thinner haze than an island scene's, which would hide islands 200 m away. */
const MAP_FOG_DENSITY = 0.0022;
/** The sky dome holds the camera (about 200 m out) with room to spare, inside the far plane. */
const MAP_SKY_RADIUS_M = 1000;
const RING_SEGMENTS = 64;
const FLAT_RAD = -Math.PI / 2;

/** Placeholder markers floating level with the slab, just beyond each island's radius. */
interface RingStyle {
  readonly inner: number;
  readonly outer: number;
  readonly y: number;
  readonly order: number;
  readonly color: string;
}
const SUGGESTED_RING: RingStyle = { inner: 0.5, outer: 1.5, y: -0.3, order: 0, color: WORLD_COLORS.suggestedRing };
/** Wider, and a hair higher so it draws over the suggested ring when one island is both. */
const HIGHLIGHT_RING: RingStyle = { inner: 0.5, outer: 2, y: -0.28, order: 1, color: WORLD_COLORS.highlightRing };

const scratchMatrix = new Matrix4();

/** The fixed map camera, re-solved for the visible area on every resize; no orbit controls. */
function MapCameraRig({ insets }: { readonly insets: WorldInsets }): null {
  const get = useThree((state) => state.get);
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);
  const { top, right, bottom, left } = insets;
  useLayoutEffect(() => {
    const visible = visibleViewport({ width, height }, { top, right, bottom, left });
    if (visible === null) return;
    const { camera, invalidate } = get();
    const pose = mapCameraPose(visible);
    camera.position.set(pose.position.x, pose.position.y, pose.position.z);
    if (camera instanceof PerspectiveCamera) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(pose.target.x, pose.target.y, pose.target.z);
    camera.updateMatrixWorld();
    invalidate();
  }, [bottom, get, height, left, right, top, width]);
  return null;
}

function Ring({ radius, ring }: { readonly radius: number; readonly ring: RingStyle }): ReactElement {
  return (
    <mesh position-y={ring.y} rotation-x={FLAT_RAD} renderOrder={ring.order}>
      <ringGeometry args={[radius + ring.inner, radius + ring.outer, RING_SEGMENTS]} />
      <meshBasicMaterial color={ring.color} toneMapped={false} fog={false} />
    </mesh>
  );
}

interface ProxyProps {
  readonly island: IslandEntry;
  readonly highlighted: boolean;
  readonly suggested: boolean;
}

/** One island's landmark and markers; its plateau and keel are instanced with the others. */
function IslandProxy({ island, highlighted, suggested }: ProxyProps): ReactElement {
  const { Landmark } = ISLAND_LANDMARKS[island.id];
  return (
    <>
      <Landmark turning={false} />
      {suggested ? <Ring radius={island.world.radius} ring={SUGGESTED_RING} /> : null}
      {highlighted ? <Ring radius={island.world.radius} ring={HIGHLIGHT_RING} /> : null}
    </>
  );
}

interface ProxiesProps {
  readonly highlighted: IslandId | null;
  readonly suggested: IslandId | null;
  readonly activity: SceneActivity;
  readonly reducedMotion: boolean;
}

interface ProxyRefs {
  readonly plateaus: RefObject<InstancedMesh | null>;
  readonly keels: RefObject<InstancedMesh | null>;
  readonly groups: RefObject<Array<Group | null>>;
}

/** Puts island `index` at `height`: its plateau and keel instances and its landmark group. */
function placeIsland(refs: ProxyRefs, index: number, island: IslandEntry, height: number): void {
  scratchMatrix.makeTranslation(island.world.anchor.x, height, island.world.anchor.z);
  refs.plateaus.current?.setMatrixAt(index, scratchMatrix);
  refs.keels.current?.setMatrixAt(index, scratchMatrix);
  const group = refs.groups.current[index];
  if (group) group.position.y = height;
}

function markMoved(refs: ProxyRefs): void {
  for (const mesh of [refs.plateaus.current, refs.keels.current]) if (mesh) mesh.instanceMatrix.needsUpdate = true;
}

/**
 * Steps every island's lift each drawn frame and reports whether any still moves, so the governor keeps
 * frames coming only until the last one settles.
 */
function useIslandLifts(refs: ProxyRefs, highlighted: IslandId | null, activity: SceneActivity, reducedMotion: boolean): void {
  const lifts = useRef<Float64Array | null>(null);
  const invalidate = useThree((state) => state.invalidate);
  // A new highlight starts its lift on the next drawn frame.
  useEffect(() => invalidate(), [highlighted, invalidate]);
  useEffect(() => () => activity.setLiftMoving(false), [activity]);
  useFrame((_, delta) => {
    const heights = (lifts.current ??= new Float64Array(ISLANDS.length));
    let moving = false;
    let moved = false;
    ISLANDS.forEach((island, index) => {
      const step = stepLift(heights[index], liftGoal(island.id, highlighted), delta, reducedMotion);
      moving = moving || step.moving;
      if (step.height === heights[index]) return;
      heights[index] = step.height;
      placeIsland(refs, index, island, step.height);
      moved = true;
    });
    if (moved) markMoved(refs);
    activity.setLiftMoving(moving);
  });
}

/** All nine islands at their registry anchors: two instanced meshes for plateaus and keels, plus landmarks. */
function IslandProxies({ highlighted, suggested, activity, reducedMotion }: ProxiesProps): ReactElement {
  const plateau = useMemo(() => buildPlateauGeometry(), []);
  const keel = useMemo(() => buildKeelGeometry(), []);
  const plateaus = useRef<InstancedMesh>(null);
  const keels = useRef<InstancedMesh>(null);
  const groups = useRef<Array<Group | null>>([]);
  const [refs] = useState((): ProxyRefs => ({ plateaus, keels, groups }));

  useEffect(() => () => [plateau, keel].forEach((geometry) => geometry.dispose()), [plateau, keel]);
  useLayoutEffect(() => {
    ISLANDS.forEach((island, index) => placeIsland(refs, index, island, 0));
    markMoved(refs);
    for (const mesh of [refs.plateaus.current, refs.keels.current]) mesh?.computeBoundingSphere();
  }, [refs]);
  useIslandLifts(refs, highlighted, activity, reducedMotion);

  return (
    <>
      <instancedMesh ref={plateaus} args={[plateau, undefined, ISLANDS.length]}>
        <meshStandardMaterial color={WORLD_COLORS.grass} roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={keels} args={[keel, undefined, ISLANDS.length]}>
        <meshStandardMaterial color={WORLD_COLORS.rock} roughness={1} flatShading />
      </instancedMesh>
      {ISLANDS.map((island, index) => (
        <group
          key={island.id}
          ref={(group) => {
            groups.current[index] = group;
          }}
          position={[island.world.anchor.x, 0, island.world.anchor.z]}
        >
          <IslandProxy island={island} highlighted={island.id === highlighted} suggested={island.id === suggested} />
        </group>
      ))}
    </>
  );
}

export interface MapContentsProps {
  readonly highlighted: IslandId | null;
  readonly suggested: IslandId | null;
  readonly activity: SceneActivity;
  readonly reducedMotion: boolean;
  readonly insets: WorldInsets;
  /** True once the map is drawn, false again when it unmounts. */
  readonly onPlaced: (placed: boolean) => void;
}

/**
 * Everything the World Map draws inside the canvas (brief step 6): sky and haze, the nine islands at their
 * registry anchors (plateau, keel and landmark; no field, no Bossy), the fixed camera from mapCameraPose for
 * the visible area, a sun ring on the suggested island and an accent ring plus a 0.6 m lift on the highlighted
 * one (instant under reduced motion). Set up in short tasks (SceneReveal). The standalone map scene and the
 * world stage both mount it.
 */
export function MapContents({ highlighted, suggested, activity, reducedMotion, insets, onPlaced }: MapContentsProps): ReactElement {
  return (
    <SceneReveal activity={activity} afterReveal={<ReadySignal onReady={onPlaced} />}>
      <Atmosphere fogDensity={MAP_FOG_DENSITY} skyRadiusM={MAP_SKY_RADIUS_M} castShadows={false} />
      <InsetLens insets={insets} near={MAP_CAMERA_NEAR_M} far={MAP_CAMERA_FAR_M} />
      <MapCameraRig insets={insets} />
      <IslandProxies highlighted={highlighted} suggested={suggested} activity={activity} reducedMotion={reducedMotion} />
    </SceneReveal>
  );
}
