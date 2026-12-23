/**
 * The surprise crate in the 3D world (founder pick "Every 10 lessons"): a crate of wooden blocks falls out of the sky onto Home Farm's
 * map island, dust puffs up, it waits with a soft warm glow; when it is opened the lid swings up and the real decoration (decor/index.mjs
 * buildDecor) rises out of it, turning in a warm light. The director (mapDirector.ts) owns one and feeds it the stage the store says
 * (lib/stores/mapView.ts crate). Built once per map, moved by arithmetic only; reduced motion: the crate is simply there (and open).
 */
import { BoxGeometry, Color, Group, Mesh, MeshLambertMaterial, PointLight, Vector3, type Object3D, type Scene } from "three";
import { Particles } from "@/components/world/blocky/shared/fx.mjs";
import { createMaterials } from "@/components/world/blocky/materials.mjs";
import { buildDecor, type BuiltDecor } from "@/components/world/blocky/decor/index.mjs";
import type { CrateStage } from "@/lib/stores/mapView";

const FALL_FROM = 26;
const FALL_SECONDS = 1.15;
const LID_SECONDS = 0.55;
const RISE_SECONDS = 2.4;
const BODY = { w: 1.3, h: 0.95, d: 1.3 };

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
  /** Puts the crate in this scene beside `near` (Bossy's feet): it keeps its place for the rest of the visit. */
  attach(scene: Scene, near: Vector3): void;
  detach(): void;
  dispose(): void;
}

function wood(color: number): MeshLambertMaterial {
  return new MeshLambertMaterial({ color });
}

export function createCrateScene(): CrateScene {
  let x = 0;
  let z = 0;
  let ground = 0;
  let placed = false;
  const root = new Group();
  root.name = "surprise-crate";
  root.scale.setScalar(2.2);
  root.userData.noPick = true;
  const planks = wood(0x8d5c36);
  const frame = wood(0x6b4528);
  const lidWood = wood(0x95623a);
  const geometries: BoxGeometry[] = [];
  const box = (w: number, h: number, d: number, material: MeshLambertMaterial, px: number, py: number, pz: number, parent: Object3D): Mesh => {
    const geometry = new BoxGeometry(w, h, d);
    geometries.push(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(px, py, pz);
    mesh.userData.noPick = true;
    parent.add(mesh);
    return mesh;
  };
  const body = new Group();
  root.add(body);
  box(BODY.w, BODY.h, BODY.d, planks, 0, BODY.h / 2, 0, body);
  // Corner posts and a band round the middle: the blocks that make it read as a crate.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.16, BODY.h + 0.04, 0.16, frame, (sx * (BODY.w - 0.16)) / 2, BODY.h / 2, (sz * (BODY.d - 0.16)) / 2, body);
  box(BODY.w + 0.04, 0.14, BODY.d + 0.04, frame, 0, BODY.h * 0.5, 0, body);
  const lid = new Group();
  lid.position.set(0, BODY.h, -BODY.d / 2);
  root.add(lid);
  box(BODY.w + 0.14, 0.16, BODY.d + 0.14, lidWood, 0, 0.08, BODY.d / 2, lid);
  box(BODY.w * 0.7, 0.1, 0.16, frame, 0, 0.2, BODY.d / 2, lid);
  const light = new PointLight(new Color(0xffd27a), 0, 7, 2);
  light.position.set(0, BODY.h + 0.9, 0);
  root.add(light);
  const dust = new Particles(root as unknown as Scene, 24, { opacity: 0.8 });
  const glowDots = new Particles(root as unknown as Scene, 18, { glow: true });
  const tint = new Color(0xe9dcc2);
  const warm = new Color(0xffd27a);

  let host: Scene | null = null;
  let stage: CrateStage = "none";
  let seconds = 0;
  let decorId: string | null = null;
  let decor: BuiltDecor | null = null;
  let materials: ReturnType<typeof createMaterials> | null = null;
  let landed = false;
  let moving = false;

  function dropDecor(): void {
    if (decor !== null) {
      root.remove(decor.root);
      decor.dispose();
      decor = null;
    }
  }
  function poof(): void {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      dust.spawn({ x: Math.cos(a) * 0.7, y: 0.12, z: Math.sin(a) * 0.7, vx: Math.cos(a) * 1.6, vy: 0.7 + (i % 3) * 0.25, vz: Math.sin(a) * 1.6, life: 0.9, size: 0.34, endSize: 0.7, color: tint, gravity: -0.4 });
    }
  }
  function lidAt(k: number): void {
    lid.rotation.x = -k * 1.95;
  }
  function place(y: number): void {
    root.position.set(x, ground + y, z);
  }

  return {
    set(next, id, instant) {
      if (next === stage && id === decorId) return;
      const was = stage;
      stage = next;
      decorId = id;
      seconds = 0;
      if (next === "none") {
        dropDecor();
        root.visible = false;
        light.intensity = 0;
        moving = false;
        return;
      }
      root.visible = true;
      if (next === "fall") {
        landed = false;
        lidAt(0);
        dropDecor();
        if (instant) {
          place(0);
          landed = true;
          stage = "wait";
        } else place(FALL_FROM);
      }
      if (next === "opening" && id !== null && decor === null) {
        materials ??= createMaterials();
        decor = buildDecor(id, { materials });
        decor.root.position.set(0, BODY.h * 0.4, 0);
        decor.root.scale.setScalar(0.01);
        root.add(decor.root);
        if (instant) {
          seconds = LID_SECONDS + RISE_SECONDS;
          stage = "open";
        }
      }
      if (was === "none" && next === "wait") {
        place(0);
        landed = true;
      }
      moving = true;
    },
    update(dt, t) {
      if (stage === "none") return;
      seconds += dt;
      dust.update(dt);
      glowDots.update(dt);
      if (stage === "fall") {
        const k = Math.min(1, seconds / FALL_SECONDS);
        place(FALL_FROM * (1 - k * k));
        if (k >= 1 && !landed) {
          landed = true;
          place(0);
          poof();
          stage = "wait";
          seconds = 0;
        }
      }
      if (stage === "wait") {
        light.intensity = 1.6 + Math.sin(t * 2.4) * 0.5;
        if (Math.floor(t * 3) % 4 === 0 && Math.random() < dt * 4) glowDots.spawn({ x: (Math.random() - 0.5) * BODY.w, y: BODY.h + 0.1, z: (Math.random() - 0.5) * BODY.d, vx: 0, vy: 0.5, vz: 0, life: 1.4, size: 0.12, endSize: 0, color: warm, gravity: 0 });
      }
      if (stage === "opening" || stage === "open") {
        const lidK = Math.min(1, seconds / LID_SECONDS);
        lidAt(1 - (1 - lidK) * (1 - lidK));
        light.intensity = 2.6;
        if (decor !== null) {
          const rise = Math.min(1, Math.max(0, (seconds - LID_SECONDS * 0.6) / RISE_SECONDS));
          const ease = 1 - Math.pow(1 - rise, 3);
          decor.root.scale.setScalar(Math.max(0.01, ease));
          decor.root.position.y = BODY.h * 0.4 + ease * 1.5;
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
      return root.localToWorld(out.set(0, BODY.h * 0.7, 0));
    },
    get stage() {
      return stage;
    },
    get busy() {
      return stage !== "none" && (moving || stage === "wait" || stage === "fall" || stage === "opening");
    },
    attach(scene, near) {
      if (!placed) {
        // Beside Bossy, a little east and south of him, on the same ground.
        x = near.x + 2.8;
        z = near.z + 2.4;
        ground = near.y;
        placed = true;
      }
      if (host === scene) return;
      host?.remove(root);
      scene.add(root);
      host = scene;
    },
    detach() {
      host?.remove(root);
      host = null;
    },
    dispose() {
      dropDecor();
      host?.remove(root);
      host = null;
      geometries.forEach((geometry) => geometry.dispose());
      [planks, frame, lidWood].forEach((material) => material.dispose());
      light.dispose();
    },
  };
}
