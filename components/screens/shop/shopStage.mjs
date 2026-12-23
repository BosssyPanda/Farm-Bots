// The shop's own 3D stand (owner pick "Catalogue", 2026-12-23): the real block Bossy, large, on a round wooden base, wearing the skin the
// player points at, turning a little; when a decoration is pointed at, that decoration stands on the base and a small Bossy beside it.
// One transparent canvas laid over the living island. createShopStage(canvas, { reduced }) -> { setSkin, setDecoration, hop, dispose }.
import * as THREE from 'three';
import { createMaterials } from '@/components/world/blocky/materials.mjs';
import { createBossy } from '@/components/world/blocky/bossy.mjs';
import { Tweens } from '@/components/world/blocky/shared/util.mjs';
import { blendEnv, makeEnv } from '@/components/world/blocky/shared/timeofday.mjs';

const FOV = 24;
/** Bossy fills this much of the canvas height. */
const FILL = 0.62;
/** What must fit across the canvas, in world units: Bossy with the propellers of his drone-pack; the base with a decoration. */
const BOSSY_SPAN = 3.8;
const DECOR_SPAN = 2.6;
const WOOD = 0x8d5c36;
const WOOD_TOP = 0xa8714e;

export async function createShopStage(canvas, { reduced = false } = {}) {
  const skins = await import('@/components/world/blocky/skins/index.mjs');
  const decor = await import('@/components/world/blocky/decor/index.mjs');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const env = makeEnv();
  blendEnv(env, 'day', 'golden', 0.25);
  const materials = createMaterials();
  materials.shared.uBlockGain.value = env.lamps;
  materials.shared.uEmissiveGain.value = env.emissive;
  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight(env.sun, env.sunPower * 0.62);
  key.position.set(-1.2, 3.2, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 0.5, far: 14 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(key, key.target, new THREE.HemisphereLight(env.hemiSky, env.hemiGround, env.hemiPower * 0.9));

  // The round wooden base: a thick disc with a lighter top and a darker rim.
  const base = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.12, 0.2, 48), new THREE.MeshStandardMaterial({ color: WOOD, roughness: 0.85 }));
  disc.position.y = -0.1;
  disc.receiveShadow = true;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.02, 48), new THREE.MeshStandardMaterial({ color: WOOD_TOP, roughness: 0.9 }));
  top.position.y = 0.005;
  top.receiveShadow = true;
  base.add(disc, top);
  scene.add(base);

  const tweens = new Tweens();
  const bossy = createBossy({ scene, materials, tweens, pools: { glow: { spawn() {} } }, start: [0, 0, 0], reducedMotion: reduced, followSkin: false });
  // Bossy's own update drives his root's scale and turn, so the stage moves a holder around him.
  const holder = new THREE.Group();
  scene.remove(bossy.root);
  holder.add(bossy.root);
  scene.add(holder);
  let skinId = null;
  let item = null;
  let itemId = null;
  let hopAt = -1;
  let spin = 0;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  const sizeBox = new THREE.Box3();
  let itemHeight = 1;
  let bossyHeight = 1.2;
  sizeBox.setFromObject(holder);
  bossyHeight = Math.max(0.5, sizeBox.max.y - sizeBox.min.y);

  function frame() {
    const small = itemId !== null;
    // A decoration is the star: it stands in the middle of the base at its full height. Bossy shrinks to about 45% of its height
    // (40% of his own size beside a low thing) and stands at the left front corner, looking at it; nothing covers it.
    const smallScale = small ? (itemHeight >= bossyHeight ? Math.min(0.7, (0.45 * itemHeight) / bossyHeight) : 0.34) : 1;
    holder.scale.setScalar(smallScale);
    holder.position.x = small ? -0.5 : 0;
    holder.position.z = small ? 0.32 : 0;
    if (item) item.root.position.set(0, 0, 0);
    const wanted = small ? Math.max(itemHeight, bossyHeight * smallScale) : bossyHeight;
    const aspect = camera.aspect;
    const heightDist = (wanted / FILL / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const widthDist = ((small ? DECOR_SPAN : BOSSY_SPAN) / 2) / (Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * aspect);
    const dist = Math.max(heightDist, widthDist) + 0.5;
    const centreY = wanted * 0.45;
    camera.position.set(0, centreY + dist * 0.14, dist);
    camera.lookAt(0, centreY - 0.1, 0);
    camera.updateProjectionMatrix();
  }

  function resize() {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    frame();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  let raf = 0;
  let last = 0;
  let t = 0;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (document.hidden) {
      last = 0;
      return;
    }
    const dt = last === 0 ? 1 / 60 : Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    tweens.update(dt);
    bossy.update(dt, t);
    // In the shop he stands with his feet on the wood: no hover, no bob (the hop after a buy stays, on the holder).
    bossy.root.position.y = 0;
    if (item) item.update?.(dt, t);
    spin = reduced ? 0.35 : Math.sin(t * 0.5) * 0.5 + 0.3;
    // Beside a decoration Bossy stands in three-quarter view: his face to the camera, turned a little toward the thing.
    holder.rotation.y = itemId !== null ? 0.7 + (reduced ? 0 : Math.sin(t * 0.5) * 0.08) : spin;
    if (item) item.root.rotation.y = reduced ? 0 : Math.sin(t * 0.5) * 0.35;
    let lift = 0;
    if (hopAt >= 0) {
      const p = (t - hopAt) / 0.5;
      if (p >= 1) hopAt = -1;
      else lift = Math.sin(Math.PI * p) * 0.3;
    }
    holder.position.y = lift;
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(loop);

  return {
    /** Dresses Bossy in a skin id (null or foreman-classic: the foreman's own look). */
    setSkin(id) {
      const next = id === 'foreman-classic' ? null : id;
      if (next === skinId) return;
      skinId = next;
      bossy.setModel(skins.skinParts(next) ?? undefined);
      frame();
    },
    /** Stands a decoration on the base with a small Bossy beside it; null puts Bossy back, large. */
    setDecoration(id) {
      if (id === itemId) return;
      if (item) {
        scene.remove(item.root);
        item.dispose?.();
        item = null;
      }
      itemId = id;
      if (id !== null) {
        item = decor.buildDecor(id, { materials, scene });
        const box = new THREE.Box3().setFromObject(item.root);
        const biggest = Math.max(box.max.x - box.min.x, box.max.z - box.min.z, 0.01);
        // Real size, except that a wide thing is scaled to stay on the base.
        const fit = Math.min(1, 1.7 / biggest);
        item.root.scale.setScalar(fit);
        item.root.position.y = 0;
        itemHeight = Math.max(0.3, (box.max.y - Math.min(0, box.min.y)) * fit);
      }
      frame();
    },
    hop() {
      if (!reduced) hopAt = t;
    },
    dispose() {
      cancelAnimationFrame(raf);
      observer.disconnect();
      item?.dispose?.();
      renderer.dispose();
      materials.block.dispose();
    },
  };
}
