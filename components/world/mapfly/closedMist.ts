/**
 * A closed island on the world map (brief C): it stands in thick mist, a slow ring of block clouds goes round it, and of the
 * landmark only its outline shows. The mist itself is the scene's fog pulled in (the director does that); this is the ring:
 * 14 clusters of 6 white boxes on circles round the island's middle, in front of the island and behind it, turning about once
 * in two minutes. Built once, moved by arithmetic only (no objects per frame).
 */
import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, Vector3, type Scene } from "three";

const CLUSTERS = 14;
const BOXES = 6;
const TURN_PER_SECOND = (2 * Math.PI) / 120;

/** The mist the scene's fog is pulled to (metres from the camera). */
export const MIST_FOG = Object.freeze({ near: 22, far: 105 });

interface Piece {
  ox: number;
  oy: number;
  oz: number;
  sx: number;
  sy: number;
  sz: number;
}

export interface ClosedMist {
  /** Puts the ring in this scene (a no-op when it is already there). */
  attach(scene: Scene): void;
  /** Turns the ring round the island's middle. */
  update(dt: number, cx: number, cy: number, cz: number): void;
  detach(): void;
  dispose(): void;
}

export function createClosedMist(): ClosedMist {
  const root = new Group();
  root.name = "closed-mist";
  root.userData.noPick = true;
  const material = new MeshLambertMaterial({ color: 0xffffff, emissive: new Color(0x8a8f9a) });
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), material, CLUSTERS * BOXES);
  mesh.frustumCulled = false;
  mesh.userData.noPick = true;
  root.add(mesh);
  let seed = 7;
  const rnd = (): number => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const rings = Array.from({ length: CLUSTERS }, (_, i) => {
    const pieces: Piece[] = Array.from({ length: BOXES }, () => ({ ox: (rnd() - 0.5) * 12, oy: (rnd() - 0.5) * 2.5, oz: (rnd() - 0.5) * 8, sx: 5 + rnd() * 7, sy: 2.2 + rnd() * 2.4, sz: 4 + rnd() * 5 }));
    return { angle: (i / CLUSTERS) * 2 * Math.PI + rnd() * 0.3, radius: 52 + rnd() * 22, dy: -14 + rnd() * 22, pieces };
  });
  const matrix = new Matrix4();
  const quat = new Quaternion();
  const pos = new Vector3();
  const scale = new Vector3();
  const AXIS_Y = new Vector3(0, 1, 0);
  let turned = 0;
  let host: Scene | null = null;

  return {
    attach(scene) {
      if (host === scene) return;
      root.removeFromParent();
      scene.add(root);
      host = scene;
    },
    update(dt, cx, cy, cz) {
      turned += dt * TURN_PER_SECOND;
      rings.forEach((ring, i) => {
        const a = ring.angle + turned;
        const x = cx + Math.cos(a) * ring.radius;
        const z = cz + Math.sin(a) * ring.radius;
        quat.setFromAxisAngle(AXIS_Y, -a);
        ring.pieces.forEach((p, b) => {
          pos.set(p.ox, p.oy, p.oz).applyQuaternion(quat);
          pos.x += x;
          pos.y += cy + ring.dy;
          pos.z += z;
          scale.set(p.sx, p.sy, p.sz);
          matrix.compose(pos, quat, scale);
          mesh.setMatrixAt(i * BOXES + b, matrix);
        });
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
    detach() {
      if (host === null) return;
      root.removeFromParent();
      host = null;
    },
    dispose() {
      root.removeFromParent();
      mesh.geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
