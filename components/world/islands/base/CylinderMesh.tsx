"use client";

import type { ReactElement } from "react";
import type { CylinderSpec } from "./layout";

interface CylinderMeshProps {
  readonly spec: CylinderSpec;
  readonly color: string;
  readonly roughness: number;
  readonly metalness?: number;
  readonly flatShading?: boolean;
  readonly castShadow?: boolean;
}

/** An upright cylinder or cone standing on its spec's `y`: towers, roofs, domes' bases, galleries. */
export function CylinderMesh({ spec, color, roughness, metalness = 0, flatShading = false, castShadow = true }: CylinderMeshProps): ReactElement {
  return (
    <mesh position={[spec.x, spec.y + spec.height / 2, spec.z]} castShadow={castShadow} receiveShadow>
      <cylinderGeometry args={[spec.radiusTop, spec.radiusBottom, spec.height, spec.segments]} />
      <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} flatShading={flatShading} />
    </mesh>
  );
}
