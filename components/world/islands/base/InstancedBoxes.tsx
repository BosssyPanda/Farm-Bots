"use client";

import { useLayoutEffect, useRef, type ReactElement } from "react";
import { Color, Euler, Matrix4, Quaternion, Vector3, type InstancedMesh } from "three";
import type { BoxSpec } from "./layout";

const scratchMatrix = new Matrix4();
const scratchPosition = new Vector3();
const scratchScale = new Vector3();
const scratchTurn = new Quaternion();
const scratchEuler = new Euler();
const scratchColor = new Color();
/** Roll about z, tilt about the box's own x axis, then turn it about the vertical (BoxMesh does the same). */
const ROTATION_ORDER = "YXZ";

interface InstancedBoxesProps {
  readonly boxes: ReadonlyArray<BoxSpec>;
  /** One colour for every box; ignored when `colors` gives one per box. */
  readonly color?: string;
  readonly colors?: ReadonlyArray<string>;
  readonly roughness: number;
  readonly metalness?: number;
  readonly flatShading?: boolean;
  readonly castShadow?: boolean;
}

/**
 * Repeated boxes (stall parts, crates, hedges, gear teeth) as one instanced mesh: one draw call per
 * call site. Each box is a unit cube scaled to its size, tilted and turned as its spec says.
 */
export function InstancedBoxes(props: InstancedBoxesProps): ReactElement {
  const { boxes, color, colors, roughness, metalness = 0, flatShading = false, castShadow = true } = props;
  const mesh = useRef<InstancedMesh>(null);
  if (colors !== undefined && colors.length !== boxes.length) {
    throw new Error(`${boxes.length} boxes need ${boxes.length} colours, got ${colors.length}`);
  }
  if (colors === undefined && color === undefined) throw new Error("instanced boxes need a colour or one colour per box");
  /** With per-box colours the material keeps three's default white, so each box shows its own token hex. */
  const tint = colors === undefined && color !== undefined ? { color } : {};

  useLayoutEffect(() => {
    const instances = mesh.current;
    if (instances === null) return;
    boxes.forEach((box, index) => {
      scratchEuler.set(box.tiltX ?? 0, box.turnY ?? 0, box.rollZ ?? 0, ROTATION_ORDER);
      scratchPosition.set(box.x, box.y, box.z);
      scratchScale.set(box.width, box.height, box.depth);
      instances.setMatrixAt(index, scratchMatrix.compose(scratchPosition, scratchTurn.setFromEuler(scratchEuler), scratchScale));
      if (colors !== undefined) instances.setColorAt(index, scratchColor.set(colors[index]));
    });
    instances.instanceMatrix.needsUpdate = true;
    if (instances.instanceColor !== null) instances.instanceColor.needsUpdate = true;
    instances.computeBoundingSphere();
  }, [boxes, colors]);

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, boxes.length]} castShadow={castShadow} receiveShadow>
      <boxGeometry />
      <meshStandardMaterial roughness={roughness} metalness={metalness} flatShading={flatShading} {...tint} />
    </instancedMesh>
  );
}
