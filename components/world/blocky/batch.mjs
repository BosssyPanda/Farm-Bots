// Draw-call batching for meshes that share a geometry and a material (D18, not in the look sample). The cast and the Sorting Row
// are dozens of small meshes on moving pivots; most of them repeat (nine pigeons, twelve rails, equal stacks, fifteen pennants).
// `createBatcher(roots, scene)` hides each of those meshes from the camera (layer 31: the colour and the shadow pass both skip it)
// and draws one InstancedMesh per (geometry, material, shadow flags) in its place, whose instance matrices follow the hidden
// originals' world matrices every frame. The code that animates the originals does not change: their `visible`, `position`,
// `rotation` and `scale` still decide what shows. The same look, in fewer draw calls.
import * as THREE from 'three';

const HIDDEN_LAYER = 31;
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

const shownInHierarchy = (object) => {
  for (let o = object; o; o = o.parent) if (!o.visible) return false;
  return true;
};

export function createBatcher(roots, scene) {
  const meshes = [];
  for (const root of roots) {
    root.traverse((o) => {
      if (o.isMesh && !o.isInstancedMesh && o.geometry && o.material && !Array.isArray(o.material)) meshes.push(o);
    });
  }
  for (const m of meshes) m.layers.set(HIDDEN_LAYER);
  const pools = new Map();
  const touched = new Set();
  const keyOf = (m) => `${m.geometry.uuid}|${m.material.uuid}|${m.castShadow ? 1 : 0}${m.receiveShadow ? 1 : 0}`;
  const poolFor = (key, sample, capacity) => {
    let pool = pools.get(key);
    if (!pool) {
      const im = new THREE.InstancedMesh(sample.geometry, sample.material, capacity);
      im.name = 'batched';
      im.castShadow = sample.castShadow;
      im.receiveShadow = sample.receiveShadow;
      im.frustumCulled = false;
      im.userData.noPick = true;
      im.count = 0;
      im.visible = false;
      scene.add(im);
      pool = { im, key };
      pools.set(key, pool);
    }
    return pool;
  };
  function update() {
    for (const root of roots) root.updateMatrixWorld(true);
    const groups = new Map();
    for (const m of meshes) {
      if (!shownInHierarchy(m)) continue;
      const key = keyOf(m);
      let list = groups.get(key);
      if (!list) groups.set(key, (list = []));
      list.push(m);
    }
    touched.clear();
    for (const [key, list] of groups) {
      const pool = poolFor(key, list[0], meshes.length);
      list.forEach((m, i) => pool.im.setMatrixAt(i, m.matrixWorld));
      pool.im.count = list.length;
      pool.im.visible = true;
      pool.im.instanceMatrix.needsUpdate = true;
      touched.add(key);
    }
    for (const [key, pool] of pools) {
      if (!touched.has(key)) {
        pool.im.count = 0;
        pool.im.visible = false;
      }
    }
  }
  function dispose() {
    for (const m of meshes) m.layers.set(0);
    for (const { im } of pools.values()) {
      im.removeFromParent();
      im.dispose();
    }
    pools.clear();
  }
  return { update, dispose, get calls() { return [...pools.values()].filter((p) => p.im.visible).length; }, get meshes() { return meshes.length; } };
}
