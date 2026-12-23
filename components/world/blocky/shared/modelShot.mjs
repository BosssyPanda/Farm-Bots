// A small still picture of one skin or one decoration for the shop's catalogue, made once per (id, size), in the game's own golden
// light (shared/timeofday.mjs "golden", the same sun, sky colours and exposure) with a soft contact shadow on a clear background.
// modelShot(id, size) -> Promise<{ url, silhouette }>: two PNG data URLs, the second a flat one-colour version for items not yet
// open. The renderer is made on the first call and kept; call disposeModelShot() when the shop closes.
import * as THREE from 'three';
import { createMaterials } from '../materials.mjs';
import { createBossy } from '../bossy.mjs';
import { Tweens } from './util.mjs';
import { blendEnv, makeEnv } from './timeofday.mjs';

const SILHOUETTE = 0x6a5a4a;
const FOV = 24;
let rig = null;
const cache = new Map();

function makeRig() {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const env = makeEnv();
  blendEnv(env, 'day', 'golden', 0.25); // the game's golden light, three parts in four toward day, so ivory fur stays ivory
  renderer.toneMappingExposure = 1.0;
  const materials = createMaterials();
  materials.shared.uBlockGain.value = env.lamps;
  materials.shared.uEmissiveGain.value = env.emissive;
  return { renderer, canvas, env, materials };
}

function lightsFor(scene, env, radius) {
  const key = new THREE.DirectionalLight(env.sun, env.sunPower * 0.62);
  // The golden sun's colour and strength, lifted higher and turned toward the camera so the shadow stays short and the front is lit.
  key.position.set(-0.45, 0.95, 0.9).normalize().multiplyScalar(radius * 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  const b = radius * 1.6;
  Object.assign(key.shadow.camera, { left: -b, right: b, top: b, bottom: -b, near: 0.5, far: radius * 14 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  const hemi = new THREE.HemisphereLight(env.hemiSky, env.hemiGround, env.hemiPower * 0.9);
  scene.add(key, key.target, hemi);
  return key;
}

async function makeSubject(id, scene, materials) {
  const skins = await import('../skins/index.mjs');
  if (skins.SKIN_IDS.includes(id)) {
    const tweens = new Tweens();
    const glow = { spawn() {} };
    const bossy = createBossy({ scene, materials, tweens, pools: { glow }, start: [0, 0, 0], reducedMotion: true, followSkin: false });
    bossy.setModel(skins.skinParts(id) ?? undefined);
    bossy.root.rotation.y = 0.5;
    bossy.update(1 / 60, 0.2);
    bossy.root.rotation.y = 0.5;
    return { root: bossy.root, ground: 0, spin: 0 };
  }
  const decor = await import('../decor/index.mjs');
  if (!decor.DECOR_IDS.includes(id)) throw new Error(`modelShot: "${id}" is neither a skin nor a decoration`);
  const built = decor.buildDecor(id, { materials, scene });
  built.update?.(0.016, 1.0);
  return { root: built.root, ground: 0, spin: 0.6 };
}

/** Renders `id` at size x size pixels. Cached: the same id and size answer at once the second time. */
// `turn` (radians, default 0) turns the item about its vertical axis: 3.14 shows the back.
export function modelShot(id, size = 256, turn = 0) {
  const key = `${id}|${size}|${turn}`;
  if (!cache.has(key)) cache.set(key, render(id, size, turn));
  return cache.get(key);
}

async function render(id, size, turn) {
  rig ??= makeRig();
  const { renderer, canvas, env, materials } = rig;
  renderer.setSize(size, size, false);
  const scene = new THREE.Scene();
  const subject = await makeSubject(id, scene, materials);
  subject.root.rotation.y += subject.spin + turn;
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(subject.root);
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const radius = Math.max(sphere.radius, 0.3);
  const key = lightsFor(scene, env, radius);
  key.target.position.copy(sphere.center);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(radius * 6, radius * 6), new THREE.ShadowMaterial({ opacity: 0.32 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = box.min.y - 0.02;
  floor.receiveShadow = true;
  scene.add(floor);
  if (id.length && box.min.y > 0.2) floor.position.y = 0;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  const half = Math.max(box.max.y - box.min.y, box.max.x - box.min.x) / 2;
  const dist = (half / Math.tan(THREE.MathUtils.degToRad(FOV / 2))) * 1.12 + (box.max.z - box.min.z) / 2;
  const az = 0.0;
  const el = 0.2;
  camera.position.set(sphere.center.x + Math.sin(az) * Math.cos(el) * dist, sphere.center.y + Math.sin(el) * dist, sphere.center.z + Math.cos(az) * Math.cos(el) * dist);
  camera.lookAt(sphere.center);
  renderer.render(scene, camera);
  const url = canvas.toDataURL('image/png');
  // The silhouette: one flat colour, no light, no floor.
  floor.visible = false;
  scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: SILHOUETTE });
  renderer.render(scene, camera);
  const silhouette = canvas.toDataURL('image/png');
  scene.overrideMaterial.dispose();
  scene.traverse((o) => {
    if (o.isMesh && o.geometry && o !== floor) o.geometry.dispose();
  });
  floor.geometry.dispose();
  floor.material.dispose();
  return { url, silhouette };
}

export function disposeModelShot() {
  cache.clear();
  if (!rig) return;
  rig.renderer.dispose();
  rig.materials.block.dispose();
  rig = null;
}
