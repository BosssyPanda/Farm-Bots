// New file (look options for the beginner fixes, development only until one is picked). Bossy's shrug after a wrong
// run: shoulders up, paws out, head tilted, about 1.2 s, then calm again; under reduced motion a still pose held for
// the same time. It is laid over his pose each frame AFTER bossy.update (the arms' rotation and the head's position
// are assigned there, never accumulated, and the head's z rotation is never written), so nothing of it is left behind.

import { ease } from './util.mjs';

export const SHRUG_SECONDS = 1.2;
const IN = 0.3;
const OUT = 0.35;
const POSE = { shoulders: 0.11, armForward: -0.8, armOut: 0.62, headTilt: 0.3, headSink: 0.045 };

function limbsOf(root) {
  const tilt = root.children[0];
  const find = (test, name) => {
    const hit = tilt.children.find(test);
    if (!hit) throw new Error(`Bossy's ${name} was not found; the shrug lays itself over his parts by their pivots`);
    return hit;
  };
  return {
    armL: find((o) => Math.abs(o.position.x - 0.7) < 0.01 && o.position.y > 1, 'left arm'),
    armR: find((o) => Math.abs(o.position.x + 0.7) < 0.01 && o.position.y > 1, 'right arm'),
    head: find((o) => Math.abs(o.position.y - 1.5) < 0.05 && Math.abs(o.position.x) < 0.01, 'head'),
  };
}

export function createShrug(bossyRoot, { reduced = false } = {}) {
  const { armL, armR, head } = limbsOf(bossyRoot);
  const shoulderY = armL.position.y;
  let age = SHRUG_SECONDS;
  const weight = () => {
    if (age >= SHRUG_SECONDS) return 0;
    if (reduced) return 1;
    if (age < IN) return ease.outCubic(age / IN);
    if (age > SHRUG_SECONDS - OUT) return 1 - ease.inOutSine((age - (SHRUG_SECONDS - OUT)) / OUT);
    return 1;
  };
  return {
    play() {
      age = 0;
    },
    get weight() {
      return weight();
    },
    get playing() {
      return age < SHRUG_SECONDS;
    },
    /** Each frame, after the world's update. */
    update(dt) {
      age = Math.min(SHRUG_SECONDS, age + dt);
      const w = weight();
      armL.position.y = shoulderY + POSE.shoulders * w;
      armR.position.y = shoulderY + POSE.shoulders * w;
      armL.rotation.x += (POSE.armForward - armL.rotation.x) * w;
      armR.rotation.x += (POSE.armForward - armR.rotation.x) * w;
      armL.rotation.z += (POSE.armOut - armL.rotation.z) * w;
      armR.rotation.z += (-POSE.armOut - armR.rotation.z) * w;
      head.rotation.z = POSE.headTilt * w;
      head.position.y -= POSE.headSink * w;
    },
  };
}
