"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactElement } from "react";
import { InstancedMesh, Matrix4, type BufferGeometry, type Group, type Object3D } from "three";
import type { FieldPlacement } from "@/components/world/cursor/pick";
import { SOIL_HEIGHT_M } from "@/components/world/islands/home-farm/layout";
import { WORLD_COLORS } from "@/components/world/palette";
import { GROWING_CROPS, type GrowingCrop } from "@/lib/sim/crops";
import type { FarmModel } from "@/lib/sim/farmModel";
import { CROP_SHAPES, buildCropGeometry } from "./cropShapes";
import { changedTiles, cropCounts, emptyField, fieldVisuals, type TileVisual } from "./fieldDiff";
import { cropSlotMatrix, soilSlotMatrix } from "./fieldMatrices";

/** Soil slabs leave a 8 cm furrow between tiles, so the 1 m grid reads at a glance. */
const SOIL_TILE_M = 0.92;
const scratch = new Matrix4();

interface FieldLayerProps {
  /** The replay the playback store moves; read every drawn frame, never through React state. */
  readonly model: FarmModel;
  readonly placement: FieldPlacement;
}

const slotCount = (placement: FieldPlacement): number => placement.plot.width * placement.plot.height;

function cropMesh(root: Object3D, crop: GrowingCrop): InstancedMesh {
  const mesh = root.getObjectByName(crop);
  if (!(mesh instanceof InstancedMesh)) throw new Error(`the field has no instanced mesh for ${crop}`);
  return mesh;
}

function hideAllSlots(root: Object3D, placement: FieldPlacement): void {
  for (const crop of GROWING_CROPS) {
    const mesh = cropMesh(root, crop);
    for (let slot = 0; slot < slotCount(placement); slot += 1) mesh.setMatrixAt(slot, cropSlotMatrix(scratch, placement, slot, 0));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.count = 0;
  }
}

/** Rewrites only the changed slots; a crop's mesh draws all its slots while it has any tile, else none. */
function applyChanges(
  root: Object3D,
  placement: FieldPlacement,
  previous: ReadonlyArray<TileVisual>,
  next: ReadonlyArray<TileVisual>,
  changed: ReadonlyArray<number>,
): void {
  const touched = new Set<GrowingCrop>();
  for (const slot of changed) {
    const before = previous[slot];
    const after = next[slot];
    if (before.crop !== "NONE" && before.crop !== after.crop) {
      cropMesh(root, before.crop).setMatrixAt(slot, cropSlotMatrix(scratch, placement, slot, 0));
      touched.add(before.crop);
    }
    if (after.crop !== "NONE") {
      cropMesh(root, after.crop).setMatrixAt(slot, cropSlotMatrix(scratch, placement, slot, after.scale));
      touched.add(after.crop);
    }
  }
  const counts = cropCounts(next);
  for (const crop of touched) {
    const mesh = cropMesh(root, crop);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.count = counts[crop] > 0 ? slotCount(placement) : 0;
  }
}

function buildCropGeometries(): Readonly<Record<GrowingCrop, BufferGeometry>> {
  return Object.fromEntries(GROWING_CROPS.map((crop) => [crop, buildCropGeometry(crop)])) as Record<GrowingCrop, BufferGeometry>;
}

/** One instanced mesh per crop, one slot per tile, updated in the frame loop from the replay. */
function CropMeshes({ model, placement }: FieldLayerProps): ReactElement {
  const group = useRef<Group>(null);
  const shown = useRef<ReadonlyArray<TileVisual>>([]);
  const geometries = useMemo(() => buildCropGeometries(), []);
  useEffect(() => () => GROWING_CROPS.forEach((crop) => geometries[crop].dispose()), [geometries]);

  useLayoutEffect(() => {
    const root = group.current;
    if (root === null) return;
    hideAllSlots(root, placement);
    shown.current = emptyField(placement.plot);
  }, [placement]);

  useFrame(() => {
    const root = group.current;
    if (root === null) return;
    const next = fieldVisuals((x, y) => model.tileAt(x, y), placement.plot, model.tick);
    const changed = changedTiles(shown.current, next);
    if (changed.length === 0) return;
    applyChanges(root, placement, shown.current, next, changed);
    shown.current = next;
  });

  return (
    <group ref={group}>
      {GROWING_CROPS.map((crop) => (
        <instancedMesh key={crop} name={crop} args={[geometries[crop], undefined, slotCount(placement)]} frustumCulled={false} castShadow>
          <meshStandardMaterial color={CROP_SHAPES[crop].color} roughness={0.8} />
        </instancedMesh>
      ))}
    </group>
  );
}

/** Tilled soil: one slab per tile, one instanced mesh, placed once. */
function SoilTiles({ placement }: { readonly placement: FieldPlacement }): ReactElement {
  const soil = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = soil.current;
    if (mesh === null) return;
    for (let slot = 0; slot < slotCount(placement); slot += 1) mesh.setMatrixAt(slot, soilSlotMatrix(scratch, placement, slot));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [placement]);
  return (
    <instancedMesh ref={soil} args={[undefined, undefined, slotCount(placement)]} receiveShadow>
      <boxGeometry args={[SOIL_TILE_M, SOIL_HEIGHT_M, SOIL_TILE_M]} />
      <meshStandardMaterial color={WORLD_COLORS.soil} roughness={1} />
    </instancedMesh>
  );
}

/** The field socket: soil tiles plus the crops the replay has planted, sized by growth. */
export function FieldLayer({ model, placement }: FieldLayerProps): ReactElement {
  return (
    <group>
      <SoilTiles placement={placement} />
      <CropMeshes model={model} placement={placement} />
    </group>
  );
}
