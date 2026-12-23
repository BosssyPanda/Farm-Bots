// The one instanced mesh that draws the harvest's cubes (harvestFx.mjs): create(material, capacity) -> { mesh, draw(boxes), dispose() }.
// `material` is the farm's own bit material (the instanced block material with the BIT define); one draw call; no object is made per frame.
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'XYZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

export function create(material, capacity = 700) {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const bit = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  bit.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aBit', bit);
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, _c.set(1, 1, 1));
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = true; mesh.receiveShadow = false; mesh.frustumCulled = false; mesh.userData.noPick = true; mesh.userData.farm = true;
  let shown = 0;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < capacity; i++) mesh.setMatrixAt(i, zero);
  return {
    mesh,
    /** Draws these cubes (FxBox from harvestFx.mjs) and hides the ones drawn last time; boxes beyond the capacity are dropped. */
    draw(boxes) {
      const n = Math.min(boxes.length, capacity);
      for (let i = 0; i < n; i++) {
        const b = boxes[i];
        _p.set(b.x, b.y, b.z); _s.set(Math.max(1e-4, b.sx), Math.max(1e-4, b.sy), Math.max(1e-4, b.sz));
        _q.setFromEuler(_e.set(b.rx, b.ry, b.rz)); _m.compose(_p, _q, _s); mesh.setMatrixAt(i, _m);
        _c.setHex(b.hex); if (b.glow) _c.multiplyScalar(1 + b.glow * 1.6); mesh.setColorAt(i, _c);
        bit.setXYZW(i, 0, 0, b.glow ? 0.9 : 0.3, 0);
      }
      for (let i = n; i < shown; i++) mesh.setMatrixAt(i, zero);
      shown = n;
      mesh.visible = n > 0; // at rest there is no draw call
      mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; bit.needsUpdate = true;
    },
    dispose() { mesh.removeFromParent(); geometry.dispose(); mesh.dispose(); },
  };
}
