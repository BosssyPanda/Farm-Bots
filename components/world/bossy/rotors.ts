/**
 * The placeholder drone-pack's four rotors (brief-world-w4 step 3: they spin up while a run waits): thin
 * blades on a ring above Bossy's hat, each turning about its own vertical axis. Bossy's GLB (wave 5) brings
 * the real pack; until then this keeps the prep readable. One instanced mesh: 1 draw call, 48 triangles.
 */
import { Matrix4, Quaternion, Vector3 } from "three";
import { BOSSY_HEIGHT_M } from "./pandaGeometry";

export const ROTOR_COUNT = 4;
export const ROTOR_RING_M = 0.3;
export const ROTOR_HEIGHT_M = BOSSY_HEIGHT_M + 0.06;
export const ROTOR_BLADE = Object.freeze({ length: 0.26, thickness: 0.012, width: 0.035 });

const UP = new Vector3(0, 1, 0);
const UNIT = new Vector3(1, 1, 1);
const FIRST_ROTOR_RAD = Math.PI / 4;
const scratchPosition = new Vector3();
const scratchTurn = new Quaternion();

/** Rotor `index`'s matrix in Bossy's frame at blade angle `angle`; neighbours start a quarter turn apart. */
export function rotorMatrix(target: Matrix4, index: number, angle: number): Matrix4 {
  const around = FIRST_ROTOR_RAD + (index * Math.PI * 2) / ROTOR_COUNT;
  scratchPosition.set(Math.sin(around) * ROTOR_RING_M, ROTOR_HEIGHT_M, Math.cos(around) * ROTOR_RING_M);
  scratchTurn.setFromAxisAngle(UP, angle + (index * Math.PI) / 2);
  return target.compose(scratchPosition, scratchTurn, UNIT);
}
