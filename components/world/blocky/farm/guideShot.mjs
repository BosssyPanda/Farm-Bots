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

function subjectOf(id) {
  const group = new THREE.Group();
  if (FARM_CROPS.includes(id)) {
    // a tile of soil with the ripe crop, the number 5 for the crops that carry one
    addBox(group, -0.5, -0.1, -0.5, 0.5, 0, 0.5, 0x6d4d33);
    for (const [cx, y0, cz, sx, sy, sz, col] of CROP_BOXES(id, 3, 5)) addBox(group, cx - sx / 2, y0, cz - sz / 2, cx + sx / 2, y0 + sy, cz + sz / 2, col);
    return group;
  }
  if (MACHINE_AT[id] === undefined) throw new Error(`guideShot: "${id}" is neither a crop nor a machine`);
  for (const [x0, y0, z0, x1, y1, z1, name] of machineStatic(id, { width: 12, height: 8 })) {
    const [r, g, b] = paletteColor(name, 0);
    addBox(group, x0, y0, z0, x1, y1, z1, new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace));
  }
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
