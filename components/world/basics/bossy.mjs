// Bossy at the workbench: the glue between the Basics steps and the game's blocky Bossy (components/world/blocky/bossy.mjs).
// He stands behind the bench, 1.55 times his normal size. Steps use 4 calls, all with targets in the step group's
// coordinates (origin: the middle of the bench top, x right, y up, z to the player):
//   look(target)  the head follows a point (null: forward)         point(target)  the right arm points at it (null: down)
//   cheer(seconds) both arms up, then down; resolves at the end      idle()         look at the middle of the bench, arm down, cheer off
// With reduced motion he does not bob, swing or spin his rotors; the arm and the cheer still jump to their pose.
import * as THREE from 'three';
import { createBossy } from '../blocky/bossy.mjs';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const IDLE_LOOK = new THREE.Vector3(-1.6, 0.8, 2.35);

export function createStageBossy({ parent, materials, tweens, pools, reduced, start = [3.1, -3.7], scale = 1.55 }) {
  const isReduced = () => (typeof reduced === 'function' ? reduced() : !!reduced);
  const bossy = createBossy({ scene: parent, materials, tweens, pools, start: [start[0], 0, start[1]] });
  bossy.root.scale.setScalar(scale);
  // tilt.children = [body, armL, armR, head, rotor x4]
  const tilt = bossy.root.children[0];
  const armR = tilt.children[2];
  const rotors = tilt.children.slice(4);
  rotors.forEach((r) => r.traverse((o) => (o.castShadow = false))); // 4 draw calls fewer in the shadow pass; the blur is too faint to throw a shadow
  const lookVec = new THREE.Vector3();
  const pointTarget = new THREE.Vector3();
  let pointing = false;
  let pointAmount = 0;
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const q1 = new THREE.Quaternion();
  let cheerTimer = null;

  const toRoom = (t, out) => {
    parent.updateWorldMatrix(true, false);
    return parent.worldToLocal(out.set(t.x, t.y, t.z));
  };

  const api = {
    root: bossy.root,
    bossy,
    look(target) {
      if (!target) {
        bossy.lookAt(null);
        return;
      }
      toRoom(target, lookVec);
      bossy.lookAt(lookVec);
    },
    point(target) {
      if (!target) {
        pointing = false;
        return;
      }
      pointing = true;
      pointTarget.set(target.x, target.y, target.z);
    },
    cheer(seconds = 1.3) {
      cheerTimer?.cancel();
      return new Promise((resolve) => {
        if (isReduced()) bossy.state.cheer = 1;
        else bossy.cheer(true);
        cheerTimer = tweens.to({ t: 0 }, { t: 1 }, {
          duration: Math.max(0.2, seconds),
          ease: (k) => k,
          onDone: () => {
            if (isReduced()) bossy.state.cheer = 0;
            else bossy.cheer(false);
            resolve(true);
          },
        });
      });
    },
    idle() {
      cheerTimer?.cancel();
      cheerTimer = null;
      if (isReduced()) bossy.state.cheer = 0;
      else bossy.cheer(false);
      pointing = false;
      api.look(IDLE_LOOK);
    },
    update(dt, t) {
      const still = isReduced();
      const spin = still ? rotors.map((r) => r.rotation.y) : null;
      bossy.update(dt, still ? 0.4 : t);
      if (still) rotors.forEach((r, i) => (r.rotation.y = spin[i]));
      pointAmount += ((pointing ? 1 : 0) - pointAmount) * (still ? 1 : Math.min(1, dt * 9));
      if (pointAmount > 0.002) {
        bossy.root.updateWorldMatrix(true, true);
        armR.getWorldPosition(v1);
        v2.copy(pointTarget).sub(v1);
        tilt.getWorldQuaternion(q1).invert();
        v2.applyQuaternion(q1).normalize();
        const phi = Math.asin(clamp(v2.x, -1, 1));
        const theta = Math.atan2(-v2.z, -v2.y);
        armR.rotation.x += (theta - armR.rotation.x) * pointAmount;
        armR.rotation.z += (phi - armR.rotation.z) * pointAmount;
      }
    },
    dispose() {
      cheerTimer?.cancel();
      bossy.root.removeFromParent();
      bossy.root.traverse((o) => o.geometry?.dispose());
    },
  };
  return api;
}
