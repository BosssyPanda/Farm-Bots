"use client";

import { useEffect, useMemo, type ReactElement } from "react";
import { buildGableRoofGeometry } from "./baseGeometry";
import type { RoofSpec } from "./layout";

interface GableRoofProps {
  readonly roof: RoofSpec;
  readonly color: string;
}

/** A gable roof on its eaves (warehouse, mill house). The geometry is built once per size and freed on unmount. */
export function GableRoof({ roof, color }: GableRoofProps): ReactElement {
  const geometry = useMemo(() => buildGableRoofGeometry(roof.length, roof.span, roof.height), [roof.length, roof.span, roof.height]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} position={[roof.x, roof.y, roof.z]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.85} flatShading />
    </mesh>
  );
}
