// A small still picture of one crop (ripe) or one machine of the player's own farm, for the "How it works" page: made once per
// (id, size) from the farm's own box lists (models.mjs) with a plain light, on a clear background. guideShot(id, size) -> Promise<string>
// (a PNG data URL). The renderer is made on the first call and kept; disposeGuideShot() frees it. Browser only.
import * as THREE from 'three';
import { CROP_BOXES, MACHINE_AT, machineStatic } from './models.mjs';
import { FARM_CROPS } from './farm.mjs';
import { paletteColor } from '../voxels.mjs';

let rig = null;
const cache = new Map();

function makeRig() {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  return { renderer, canvas };
}

function addBox(group, x0, y0, z0, x1, y1, z1, colour) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new THREE.MeshLambertMaterial({ color: colour }));
  mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  group.add(mesh);
}

// The cart and a tractor as the farm draws them (farm.mjs): box lists in the thing's own metres, bottom at y 0.
const CART = [[-0.5, 0.28, -0.32, 0.5, 0.34, 0.32, 0x8a5a2e], [-0.5, 0.34, -0.32, 0.5, 0.62, -0.26, 0x6b4a2f], [-0.5, 0.34, 0.26, 0.5, 0.62, 0.32, 0x6b4a2f], [-0.5, 0.34, -0.32, -0.44, 0.62, 0.32, 0x6b4a2f], [0.44, 0.34, -0.32, 0.5, 0.62, 0.32, 0x6b4a2f], [-0.36, 0, -0.38, -0.12, 0.28, -0.32, 0x3a3d42], [0.12, 0, -0.38, 0.36, 0.28, -0.32, 0x3a3d42], [-0.36, 0, 0.32, -0.12, 0.28, 0.38, 0x3a3d42], [0.12, 0, 0.32, 0.36, 0.28, 0.38, 0x3a3d42], [-0.4, 0.34, -0.22, 0.05, 0.6, 0.22, 0xf0b73a]];
const TRACTOR = [[-0.38, 0.2, -0.24, 0.34, 0.5, 0.24, 0xd4483a], [-0.38, 0.5, -0.2, -0.02, 0.9, 0.2, 0xd4483a], [-0.42, 0.9, -0.24, 0.02, 0.98, 0.24, 0xf0c040], [0.12, 0.5, -0.08, 0.3, 0.7, 0.08, 0xd4483a], [0.28, 0.5, -0.04, 0.34, 0.66, 0.04, 0x3a3d42], [-0.44, 0, -0.32, -0.04, 0.46, -0.2, 0x24201c], [-0.44, 0, 0.2, -0.04, 0.46, 0.32, 0x24201c], [0.1, 0, -0.28, 0.34, 0.26, -0.2, 0x24201c], [0.1, 0, 0.2, 0.34, 0.26, 0.28, 0x24201c], [-0.3, 0.98, -0.02, -0.26, 1.06, 0.02, 0xfaf4e6]];
function addAll(group, boxes, dx, dy, dz) {
  for (const [x0, y0, z0, x1, y1, z1, col] of boxes) addBox(group, x0 + dx, y0 + dy, z0 + dz, x1 + dx, y1 + dy, z1 + dz, col);
}

function subjectOf(id) {
  const group = new THREE.Group();
  if (FARM_CROPS.includes(id)) {
    // a tile of soil with the ripe crop, the number 5 for the crops that carry one
    addBox(group, -0.5, -0.1, -0.5, 0.5, 0, 0.5, 0x6d4d33);
    for (const [cx, y0, cz, sx, sy, sz, col] of CROP_BOXES(id, 3, 5)) addBox(group, cx - sx / 2, y0, cz - sz / 2, cx + sx / 2, y0 + sy, cz + sz / 2, col);
    return group;
  }
  if (MACHINE_AT[id] === undefined) throw new Error(`guideShot: "${id}" is neither a crop nor a machine`);
  // the rail is a short piece and the bench has 2 rows, so the thing itself is big enough to know in a small picture
  const farm = id === 'row-cart' ? { width: 2, height: 1 } : id === 'tractor-bench' ? { width: 12, height: 2 } : { width: 12, height: 8 };
  for (const [x0, y0, z0, x1, y1, z1, name] of machineStatic(id, farm)) {
    const [r, g, b] = paletteColor(name, 0);
    addBox(group, x0, y0, z0, x1, y1, z1, new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace));
  }
  if (id === 'row-cart') addAll(group, CART, 0, 0.07, 0);
  if (id === 'tractor-bench') addAll(group, TRACTOR, 0.95, 0.07, 0.5);
  return group;
}

async function render(id, size) {
  rig ??= makeRig();
  const { renderer, canvas } = rig;
  renderer.setSize(size, size, false);
  const scene = new THREE.Scene();
  const subject = subjectOf(id);
  subject.rotation.y = -0.6;
  scene.add(subject);
  scene.add(new THREE.HemisphereLight(0xfff1d6, 0x8a6a4a, 1.6));
  const sun = new THREE.DirectionalLight(0xfff0c8, 2.2);
  sun.position.set(-2, 4, 3);
  scene.add(sun);
  scene.updateMatrixWorld(true);
  const sphere = new THREE.Box3().setFromObject(subject).getBoundingSphere(new THREE.Sphere());
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
  const distance = (sphere.radius * 1.15) / Math.sin((24 * Math.PI) / 360);
  camera.position.copy(sphere.center).add(new THREE.Vector3(0.55, 0.62, 1).normalize().multiplyScalar(distance));
  camera.lookAt(sphere.center);
  renderer.render(scene, camera);
  const url = canvas.toDataURL('image/png');
  subject.traverse((object) => { if (object.isMesh) { object.geometry.dispose(); object.material.dispose(); } });
  return url;
}

export function guideShot(id, size = 160) {
  const key = `${id}|${size}`;
  if (!cache.has(key)) cache.set(key, render(id, size));
  return cache.get(key);
}

export function disposeGuideShot() {
  rig?.renderer.dispose();
  rig = null;
  cache.clear();
}
