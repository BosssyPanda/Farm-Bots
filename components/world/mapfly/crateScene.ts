/**
 * The surprise crate in the 3D world (founder pick "Every 10 lessons", look 2 of picks/moment.jpg: "Crate from the sky"). Built with the
 * game's GeoBuilder from plain boxes, like the machines and the decorations: dark planks with gaps, a lighter frame, iron corners, a lock
 * plate, straw inside, and a small striped parachute it comes down on. It stands at the front of the field, so Bossy stays in view.
 * While it waits it glows (a pulsing halo and a few rising sparks); opened, the lid swings up, a warm light shines out of the straw and
 * the real decoration (decor/index.mjs buildDecor) rises above it, turning. The director (mapDirector.ts) owns one and feeds it the stage
 * the store says (lib/stores/mapView.ts crate). Moved by arithmetic only; reduced motion: it is simply there. Under 6,000 triangles.
 */
import { AdditiveBlending, CanvasTexture, Color, Group, Mesh, PointLight, Sprite, SpriteMaterial, Vector3, type BufferGeometry, type Object3D, type Scene } from "three";
import { Particles } from "@/components/world/blocky/shared/fx.mjs";
import { createMaterials } from "@/components/world/blocky/materials.mjs";
import { buildDecor, type BuiltDecor } from "@/components/world/blocky/decor/index.mjs";
import { GeoBuilder } from "@/components/world/blocky/voxels.mjs";
import type { CrateStage } from "@/lib/stores/mapView";

const FALL_FROM = 30;
const FALL_SECONDS = 1.7;
const LID_SECONDS = 0.6;
const RISE_SECONDS = 2.6;
/** 1.6 times the first crate (2.2 x 1.6): about 4.6 m across, 3.3 m high with its lid. */
const SCALE = 3.5;
const W = 1.3;
const H = 0.95;

/** sRGB hex to the linear triple GeoBuilder takes. */
function lin(hex: number): [number, number, number] {
  const f = (v: number): number => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return [f((hex >> 16) & 255), f((hex >> 8) & 255), f(hex & 255)];
}
const PLANK = lin(0x4a3322);
const PLANK_D = lin(0x33231a);
const FRAME = lin(0x8d6a45);
const IRON = lin(0x3a3f47);
const PLATE = lin(0xc8962e);
const STRAW = lin(0xe6c15a);
const STRAW_D = lin(0xc79b3a);
const RED = lin(0xc9503c);
const CREAM = lin(0xf6efe2);
const ROPE = lin(0x6b4528);

function crateBody(): BufferGeometry {
  const b = new GeoBuilder();
  const hw = W / 2;
  // Dark planks with gaps between them: 4 horizontal boards on each side, a darker core showing through.
  b.box(-hw + 0.05, 0.04, -hw + 0.05, hw - 0.05, H - 0.04, hw - 0.05, PLANK_D);
  for (let i = 0; i < 4; i++) {
    const y0 = 0.06 + i * 0.22;
    b.box(-hw, y0, -hw, hw, y0 + 0.18, hw, PLANK, { skip: "-y" });
  }
  // The lighter frame: 4 corner posts, a bottom and a top rail.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * (hw - 0.07) - 0.07, 0, sz * (hw - 0.07) - 0.07, sx * (hw - 0.07) + 0.07, H, sz * (hw - 0.07) + 0.07, FRAME);
  b.box(-hw - 0.01, 0, -hw - 0.01, hw + 0.01, 0.07, hw + 0.01, FRAME);
  b.box(-hw - 0.01, H - 0.07, -hw - 0.01, hw + 0.01, H, hw + 0.01, FRAME);
  // Iron corners (caps on the posts' top and bottom) and a lock plate on the front.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.box(sx * (hw - 0.07) - 0.09, H - 0.16, sz * (hw - 0.07) - 0.09, sx * (hw - 0.07) + 0.09, H + 0.01, sz * (hw - 0.07) + 0.09, IRON);
    b.box(sx * (hw - 0.07) - 0.09, -0.01, sz * (hw - 0.07) - 0.09, sx * (hw - 0.07) + 0.09, 0.16, sz * (hw - 0.07) + 0.09, IRON);
  }
  b.box(-0.17, H - 0.34, hw, 0.17, H - 0.06, hw + 0.05, IRON);
  b.box(-0.09, H - 0.28, hw + 0.04, 0.09, H - 0.14, hw + 0.075, PLATE);
  // Straw heaped inside (shows when the lid is up).
  b.box(-hw + 0.1, H - 0.1, -hw + 0.1, hw - 0.1, H + 0.02, hw - 0.1, STRAW, { emissive: 0.35 });
  b.box(-hw + 0.25, H + 0.02, -hw + 0.3, 0.15, H + 0.1, hw - 0.25, STRAW_D, { emissive: 0.25 });
  return b.build();
}

function crateLid(): BufferGeometry {
  const b = new GeoBuilder();
  const hw = W / 2;
  // Pivot at the back top edge: the lid spans +z from it.
  b.box(-hw - 0.06, 0, 0, hw + 0.06, 0.14, W + 0.06, PLANK);
  b.box(-hw - 0.06, 0.14, 0, hw + 0.06, 0.2, 0.12, FRAME);
  b.box(-hw - 0.06, 0.14, W - 0.06, hw + 0.06, 0.2, W + 0.06, FRAME);
  b.box(-0.2, 0.14, 0.12, 0.2, 0.2, W - 0.06, FRAME);
  for (const sx of [-1, 1]) b.box(sx * (hw - 0.02) - 0.1, 0, W - 0.12, sx * (hw - 0.02) + 0.1, 0.22, W + 0.1, IRON);
  return b.build();
}

function parachute(): BufferGeometry {
  const b = new GeoBuilder();
  // A small striped dome of blocks: 4 layers, red and cream stripes, 4 cords to the crate's top corners.
  const layers = [
    { r: 1.35, y: 2.4 },
    { r: 1.1, y: 2.62 },
    { r: 0.75, y: 2.82 },
    { r: 0.4, y: 2.98 },
  ];
  layers.forEach((layer, li) => {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const x0 = -layer.r + (2 * layer.r * i) / n;
      b.box(x0, layer.y, -layer.r, x0 + (2 * layer.r) / n, layer.y + 0.22, layer.r, (i + li) % 2 === 0 ? RED : CREAM);
    }
  });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    // A cord from the dome's rim down to the crate's top corner, as 3 short boxes.
    for (let k = 0; k < 3; k++) {
      const t = k / 3;
      const x = sx * (0.6 + 0.7 * (1 - t));
      const z = sz * (0.6 + 0.7 * (1 - t));
      b.box(x - 0.025, H + t * 1.5, z - 0.025, x + 0.025, H + (t + 0.34) * 1.5, z + 0.025, ROPE);
    }
  }
  return b.build();
}

export interface CrateScene {
  /** Moves the crate to the stage the store asks (`decor` is the decoration that comes out when it opens). */
  set(stage: CrateStage, decor: string | null, instant: boolean): void;
  update(dt: number, t: number): void;
  /** The crate's top, in world metres, for the click spot; null while it is not standing. */
  topOf(out: Vector3): Vector3 | null;
  /** The crate or its decoration is still moving: the frame loop keeps going. */
  readonly busy: boolean;
  /** Where the crate itself is (the store's stage follows: it lands by itself). */
  readonly stage: CrateStage;
  /** Puts the crate in this scene at the front of the field, from `near` (Bossy's feet): it keeps its place for the rest of the visit. */
  attach(scene: Scene, near: Vector3): void;
  detach(): void;
  dispose(): void;
}

export function createCrateScene(): CrateScene {
  const materials = createMaterials();
  let x = 0;
  let z = 0;
  let ground = 0;
  let placed = false;
  const root = new Group();
  root.name = "surprise-crate";
  root.userData.noPick = true;
  root.scale.setScalar(SCALE);
  const geometries: BufferGeometry[] = [];
  const solid = (geometry: BufferGeometry, parent: Object3D): Mesh => {
    geometries.push(geometry);
    const mesh = new Mesh(geometry, materials.block);
    mesh.castShadow = true;
    mesh.userData.noPick = true;
    parent.add(mesh);
    return mesh;
  };
  solid(crateBody(), root);
  const lid = new Group();
  lid.position.set(0, H, -W / 2);
  root.add(lid);
  solid(crateLid(), lid);
  const chute = new Group();
  root.add(chute);
  solid(parachute(), chute);
  // The glow: a soft round halo (a radial gradient on an additive sprite), pulsing while it waits and stronger when it is open.
  const haloCanvas = document.createElement("canvas");
  haloCanvas.width = 128;
  haloCanvas.height = 128;
  const paint = haloCanvas.getContext("2d");
  if (paint !== null) {
    const gradient = paint.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "rgba(255, 226, 150, 1)");
    gradient.addColorStop(0.35, "rgba(255, 200, 100, 0.55)");
    gradient.addColorStop(1, "rgba(255, 180, 80, 0)");
    paint.fillStyle = gradient;
    paint.fillRect(0, 0, 128, 128);
  }
  const haloTexture = new CanvasTexture(haloCanvas);
  const haloMaterial = new SpriteMaterial({ map: haloTexture, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false });
  const halo = new Sprite(haloMaterial);
  halo.position.set(0, H * 0.8, 0);
  halo.scale.set(4.6, 4.6, 1);
  halo.userData.noPick = true;
  halo.renderOrder = 5;
  root.add(halo);
  const light = new PointLight(new Color(0xffd27a), 0, 14, 1.6);
  light.position.set(0, H + 0.5, 0);
  root.add(light);
  const dust = new Particles(root as unknown as Scene, 28, { opacity: 0.8 });
  const sparks = new Particles(root as unknown as Scene, 40, { glow: true });
  const tint = new Color(0xe9dcc2);
  const warm = new Color(0xffd27a);

  let host: Scene | null = null;
  let stage: CrateStage = "none";
  let seconds = 0;
  let decor: BuiltDecor | null = null;
  const holder = new Group();
  holder.userData.noPick = true;
  let landed = false;
  let moving = false;
  let spark = 0;

  function dropDecor(): void {
    if (decor !== null) {
      holder.remove(decor.root);
      decor.dispose();
      decor = null;
    }
  }
  function place(y: number): void {
    root.position.set(x, ground + y, z);
    holder.position.set(x, ground + y, z);
  }
  function poof(): void {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      dust.spawn({ x: Math.cos(a) * 0.8, y: 0.1, z: Math.sin(a) * 0.8, vx: Math.cos(a) * 1.5, vy: 0.7 + (i % 3) * 0.25, vz: Math.sin(a) * 1.5, life: 0.95, size: 0.3, endSize: 0.7, color: tint, gravity: -0.4 });
    }
  }
  function lidAt(k: number): void {
    lid.rotation.x = -k * 1.95;
  }
  function spawnSpark(): void {
    sparks.spawn({ x: (Math.random() - 0.5) * W * 0.8, y: H + 0.05, z: (Math.random() - 0.5) * W * 0.8, vx: (Math.random() - 0.5) * 0.3, vy: 0.9 + Math.random() * 0.6, vz: (Math.random() - 0.5) * 0.3, life: 1.6, size: 0.1, endSize: 0, color: warm, gravity: 0 });
  }

  return {
    set(next, id, instant) {
      if (next === stage && (id === null || decor !== null)) return;
      const was = stage;
      stage = next;
      seconds = 0;
      if (next === "none") {
        dropDecor();
        root.visible = false;
        holder.visible = false;
        light.intensity = 0;
        haloMaterial.opacity = 0;
        moving = false;
        return;
      }
      root.visible = true;
      holder.visible = true;
      if (next === "fall") {
        landed = false;
        lidAt(0);
        chute.visible = true;
        chute.scale.set(1, 1, 1);
        dropDecor();
        if (instant) {
          place(0);
          landed = true;
          stage = "wait";
          chute.visible = false;
        } else place(FALL_FROM);
      }
      if (next === "opening" && id !== null && decor === null) {
        decor = buildDecor(id, { materials });
        decor.root.scale.setScalar(0.01);
        holder.add(decor.root);
        if (instant) {
          seconds = LID_SECONDS + RISE_SECONDS;
          stage = "open";
        }
      }
      if (was === "none" && next === "wait") {
        place(0);
        chute.visible = false;
        landed = true;
      }
      moving = true;
    },
    update(dt, t) {
      if (stage === "none") return;
      seconds += dt;
      dust.update(dt);
      sparks.update(dt);
      if (stage === "fall") {
        const k = Math.min(1, seconds / FALL_SECONDS);
        // Under the little parachute it drifts down slowly and sways a little.
        place(FALL_FROM * (1 - k * (2 - k)));
        root.rotation.z = Math.sin(t * 3) * 0.05 * (1 - k);
        if (k >= 1 && !landed) {
          landed = true;
          place(0);
          root.rotation.z = 0;
          poof();
          stage = "wait";
          seconds = 0;
        }
      }
      if (!landed || stage === "wait") {
        // The chute sags and slides off after the landing.
        chute.visible = stage === "fall";
      }
      if (stage === "wait") {
        const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
        light.intensity = 2.2 + pulse * 1.4;
        haloMaterial.opacity = 0.55 + pulse * 0.35;
        halo.scale.set(4.6 * (1 + pulse * 0.12), 4.6 * (1 + pulse * 0.12), 1);
        spark += dt * 9;
        while (spark >= 1) {
          spark -= 1;
          spawnSpark();
        }
      }
      if (stage === "opening" || stage === "open") {
        const lidK = Math.min(1, seconds / LID_SECONDS);
        lidAt(1 - (1 - lidK) * (1 - lidK));
        light.intensity = 4.2;
        haloMaterial.opacity = 0.85;
        spark += dt * 14;
        while (spark >= 1) {
          spark -= 1;
          spawnSpark();
        }
        if (decor !== null) {
          const rise = Math.min(1, Math.max(0, (seconds - LID_SECONDS * 0.6) / RISE_SECONDS));
          const ease = 1 - Math.pow(1 - rise, 3);
          decor.root.scale.setScalar(Math.max(0.01, ease * 1.9));
          decor.root.position.y = H * SCALE * 0.6 + ease * 4.2;
          decor.root.rotation.y = t * 0.9;
          decor.update(dt, t);
        }
        if (seconds > LID_SECONDS + RISE_SECONDS) {
          stage = "open";
          moving = false;
        }
      }
    },
    topOf(out) {
      if (stage === "none" || stage === "fall") return null;
      root.updateWorldMatrix(true, false);
      return root.localToWorld(out.set(0, H * 0.7, 0));
    },
    get stage() {
      return stage;
    },
    get busy() {
      return stage !== "none" && (moving || stage === "wait" || stage === "fall" || stage === "opening");
    },
    attach(scene, near) {
      if (!placed) {
        // At the front of the field: a little east and well south of Bossy, who stands at its back corner, so he stays in view.
        x = near.x + 14;
        z = near.z + 6;
        ground = near.y;
        placed = true;
      }
      if (host === scene) return;
      host?.remove(root);
      host?.remove(holder);
      scene.add(root);
      scene.add(holder);
      host = scene;
    },
    detach() {
      host?.remove(root);
      host?.remove(holder);
      host = null;
    },
    dispose() {
      dropDecor();
      host?.remove(root);
      host?.remove(holder);
      host = null;
      geometries.forEach((geometry) => geometry.dispose());
      haloTexture.dispose();
      haloMaterial.dispose();
      light.dispose();
    },
  };
}
