/**
 * Bossy as the second flight's pilot: one extra Bossy (his own materials, made once per map) that the director hangs in
 * whichever island's scene is on show, flies along the flight's path and takes away again. Each island keeps its own
 * Bossy standing in the world; the director hides that one while this one flies and shows it again on arrival.
 */
import { Scene, type Mesh, type Object3D, type Vector3 } from "three";
import { createBossy } from "@/components/world/blocky/bossy.mjs";
import { createMaterials } from "@/components/world/blocky/materials.mjs";
import { Particles } from "@/components/world/blocky/shared/fx.mjs";
import { Tweens } from "@/components/world/blocky/shared/util.mjs";
import { clamp } from "./camPose";

/** Bossy is about 1.4 m tall; on the map he is this much bigger, so he reads from the chase camera. */
export const FLIGHT_BOSSY_SCALE = 2.6;

export interface BossyStep {
  readonly pos: Vector3;
  /** The way he flies (a unit vector). */
  readonly dir: Vector3;
  /** Radians the body rolls into the curve. */
  bank: number;
  /** 0 to 1: an arm raised in a wave. */
  wave: number;
}

export interface FlightBossy {
  /** For compiling his materials ahead of the first flight. */
  readonly root: Object3D;
  attach(scene: Scene): void;
  detach(): void;
  /** `lamps`: the island's lamp gain (his materials are lit like the island's). */
  update(dt: number, step: BossyStep, lamps: number): void;
  hide(): void;
  dispose(): void;
}

export function createFlightBossy(): FlightBossy {
  const holder = new Scene();
  const materials = createMaterials();
  const tweens = new Tweens();
  const glow = new Particles(holder, 4, { glow: true });
  const bossy = createBossy({ scene: holder, materials, tweens, pools: { glow }, start: [0, 0, 0] });
  bossy.root.scale.setScalar(FLIGHT_BOSSY_SCALE);
  bossy.root.rotation.order = "YXZ";
  bossy.root.visible = false;
  let clock = 0;

  return {
    root: bossy.root,
    attach(scene) {
      if (bossy.root.parent !== scene) scene.add(bossy.root);
    },
    detach() {
      bossy.root.removeFromParent();
    },
    update(dt, step, lamps) {
      const h = Math.max(dt, 1 / 120);
      clock += h;
      materials.shared.uBlockGain.value = lamps;
      materials.shared.uTime.value = clock;
      bossy.state.x = step.pos.x;
      bossy.state.z = step.pos.z;
      bossy.state.baseY = step.pos.y - 1.6;
      bossy.state.cheer = step.wave > 0 ? step.wave * (0.65 + 0.35 * Math.sin(clock * 14)) : 0;
      bossy.update(h, clock);
      bossy.root.rotation.y = Math.atan2(step.dir.x, step.dir.z);
      bossy.root.rotation.x = -Math.asin(clamp(step.dir.y, -1, 1)) * 0.7;
      bossy.root.rotation.z = step.bank;
      bossy.root.visible = true;
    },
    hide() {
      bossy.root.visible = false;
    },
    dispose() {
      bossy.root.removeFromParent();
      bossy.root.traverse((object) => {
        const mesh = object as Mesh;
        if (mesh.geometry !== undefined) mesh.geometry.dispose();
      });
      materials.block.dispose();
      materials.glass.dispose();
      materials.bit.dispose();
      materials.water.dispose();
      holder.traverse((object) => {
        const mesh = object as Mesh;
        if (mesh.geometry !== undefined) mesh.geometry.dispose();
        const material = mesh.material as { dispose?: () => void } | undefined;
        material?.dispose?.();
      });
    },
  };
}
