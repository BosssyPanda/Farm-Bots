/**
 * The small win of a right answer in a lesson step (design.md change 7; lib/stores/stepWin.ts): Bossy hops once, where he stands,
 * and a ring of sparkles rises on the named tile or round him. The hop is added to his height after the world's own update (as the
 * field looks' hover is), so stopping it puts him exactly where the world has him. The numbers are the database floor's
 * (shared/smallWin.mjs). The sparkle pool is made on the first win and freed with the island.
 */
import type { Material, InstancedMesh, Object3D, Scene, Vector3 } from "three";
import { Particles } from "@/components/world/blocky/shared/fx.mjs";
import { HOP_SECONDS, hopLift, sparkleBurst } from "@/components/world/blocky/shared/smallWin.mjs";
import { sparksFor } from "@/lib/stores/rightRow";
import type { StepWin } from "@/lib/stores/stepWin";
import type { LooksField } from "./fieldLooks";

/** The most sparkles alive at once (one ring is 14 to 30, and a ring lives 1.1 s). */
const POOL = 72;
/** The sparkles of a tile rise from just above its soil. */
const TILE_LIFT = 0.1;

export interface SmallWinParts {
  readonly scene: Scene;
  readonly bossy: { readonly root: Object3D; readonly position: Vector3 };
  /** `ctx.field`, read when a win names a tile: the lesson strip's or the plot's, and may be absent. */
  readonly field: () => LooksField | undefined;
}

export interface SmallWin {
  /** Plays a win once: a win this stage has played already (same id) does nothing. A new one restarts the hop. */
  play(win: StepWin): void;
  /** Bossy comes down at once (the sparkles already in the air fade on their own). */
  cancel(): void;
  /** Each tick, after the world's update. */
  update(dt: number): void;
  /** A hop or a sparkle is still moving: the frame loop keeps going. */
  readonly busy: boolean;
  free(): void;
}

export function createSmallWin(parts: SmallWinParts): SmallWin {
  const { scene, bossy } = parts;
  let glow: Particles | null = null;
  let hop: number | null = null;
  let playedId = 0;
  let sparkles = 0;
  return {
    play(win) {
      if (win.id === playedId) return;
      playedId = win.id;
      glow ??= new Particles(scene, POOL, { glow: true });
      const field = parts.field();
      const tile = win.tile;
      const on = tile !== null && field !== undefined && tile.x >= 0 && tile.y >= 0 && tile.x < field.cols && tile.y < field.rows ? { x: field.x0 + tile.x + 0.5, y: (field.y ?? 0) + TILE_LIFT, z: field.z0 + tile.y + 0.5 } : null;
      sparkleBurst(glow, on ?? bossy.position, sparksFor(win.row));
      sparkles = 1.2;
      hop = 0;
    },
    cancel() {
      hop = null;
    },
    update(dt) {
      if (sparkles > 0) {
        glow?.update(dt);
        sparkles = Math.max(0, sparkles - dt);
      }
      if (hop === null) return;
      hop += dt;
      const k = hop / HOP_SECONDS;
      if (k >= 1) hop = null;
      else bossy.root.position.y += hopLift(k);
    },
    get busy() {
      return hop !== null || sparkles > 0;
    },
    free() {
      hop = null;
      if (glow === null) return;
      const mesh = (glow as unknown as { readonly mesh: InstancedMesh }).mesh;
      mesh.removeFromParent();
      mesh.geometry.dispose();
      (mesh.material as Material).dispose();
      mesh.dispose();
      glow = null;
    },
  };
}
