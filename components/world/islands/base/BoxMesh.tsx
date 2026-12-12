"use client";

import type { ReactElement } from "react";
import type { BoxSpec } from "./layout";

/** Roll about z, tilt about the box's own x axis, then turn it about the vertical (as InstancedBoxes does). */
const ROTATION_ORDER = "YXZ";

interface BoxMeshProps {
  readonly box: BoxSpec;
  readonly color: string;
  readonly roughness: number;
  readonly metalness?: number;
  readonly flatShading?: boolean;
  readonly castShadow?: boolean;
}

/** One box placed by its spec: for single walls and slabs (repeated boxes use InstancedBoxes). */
export function BoxMesh({ box, color, roughness, metalness = 0, flatShading = false, castShadow = true }: BoxMeshProps): ReactElement {
  return (
    <mesh
      position={[box.x, box.y, box.z]}
      rotation={[box.tiltX ?? 0, box.turnY ?? 0, box.rollZ ?? 0, ROTATION_ORDER]}
      castShadow={castShadow}
      receiveShadow
    >
      <boxGeometry args={[box.width, box.height, box.depth]} />
      <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} flatShading={flatShading} />
    </mesh>
  );
}
