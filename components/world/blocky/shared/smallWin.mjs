// The small win of a right answer (design.md change 7: "Bossy does what the answer says, with a few sparkles and 1 hop"): one hop of
// 0.8 m over 0.7 s and a ring of 14 gold sparkles. The database floor (islands/archive/sqlFloor.mjs) and the lesson steps of the other
// islands (components/world/host/smallWin.ts) both use these numbers, so the win looks the same everywhere.

import * as THREE from 'three';

export const HOP_SECONDS = 0.7;
export const HOP_METRES = 0.8;
export const SPARK_COUNT = 14;
const TINT = new THREE.Color(0xffd27a);

/** How high the hop is `k` of the way through it (0 to 1): a sine arch, 0 at both ends. */
export function hopLift(k) {
  return HOP_METRES * Math.sin(Math.PI * k);
}

/** A ring of sparkles that rise from `p` ({ x, y, z }, metres) and fall back, into a glow pool. */
export function sparkleBurst(glow, p, count = SPARK_COUNT) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    glow.spawn({ x: p.x, y: p.y + 0.3, z: p.z, vx: Math.cos(a) * 1.3, vy: 1.6 + (i % 3) * 0.4, vz: Math.sin(a) * 1.3, life: 1.1, size: 0.4, endSize: 0, color: TINT, gravity: 2.4 });
  }
}
