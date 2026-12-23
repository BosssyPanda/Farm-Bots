/**
 * The world-only dev page's handle for pictures and checks (/dev/world/blocky): set the kit's reserve, cut to a
 * pose, start the scripted run and step the world in the demo's fixed steps, then draw. Dev pages only; it plays
 * the look sample's demo run, never player code.
 */
import type { PoseName } from "@/components/world/blocky/shared/camera.mjs";
import type { BlockyRuntime } from "@/components/world/host/blockyRuntime";
import type { SceneActivity } from "@/components/world/scene/sceneBridge";
import { setTuning, type RenderSettings } from "@/components/world/host/qualitySettings";
import { lowerDetectedTier, selectEffectiveTier, setQualityOverride, useQualityStore, type QualityTier } from "@/lib/stores/quality";
import type { BufferGeometry, Camera, Object3D, Scene, WebGLRenderer } from "three";
import { Frustum, Matrix4 } from "three";

/** The kit's right-hand reserve (lead, 2026-12-13): the open card 416 + 16 + 8 px, the folded tab 48 + 16 px. */
export const KIT_RESERVE = Object.freeze({ open: 440, folded: 64 });
/** demo.mjs `skip`: the world advances in steps of 1/30 s. */
const STEP_SECONDS = 1 / 30;
/** demo.mjs: the win comes 0.4 s after the last harvest, and the run ends 9.4 s after it (`length`). */
const WIN_BEFORE_END_SECONDS = 9.0;
/** Shadows refresh every other frame, so two drawn frames show every step's shadows. */
const SETTLE_FRAMES = 2;

/** The captured runs of the dev page (fixtures/engine/market-town): start one, stop on a frame, read where it stands. */
export interface DevRunHooks {
  play(id: string): void;
  seek(index: number): void;
  state(): { readonly id: string; readonly index: number; readonly frameCount: number; readonly playing: boolean } | null;
}

export interface BlockyDevHooks {
  readonly ready: true;
  /** The world clock, in seconds since the island started. */
  readonly time: number;
  setReserve(px: number): void;
  pose(name: PoseName): boolean;
  /** Starts the scripted run (loading its code first); resolves with its win moment in seconds from the start. */
  run(): Promise<number>;
  /** Advances the world by `seconds` in the demo's steps, then resolves once two frames are drawn. */
  step(seconds: number): Promise<void>;
  /** A captured real engine run on the island's stage (dev pages with fixtures only). */
  readonly runs: DevRunHooks;
  /** Draw calls and triangles of each of `frames` consecutive drawn frames (shadow pass and post-processing included). */
  renderStats(frames?: number): Promise<RenderStats>;
  /** The island's scene, for measuring what a part of it costs (hide it, measure, show it). */
  readonly scene: Scene;
  /** The running island (picture tool: the farm moves Bossy through runtime.world.bossy). */
  readonly runtime: BlockyRuntime;
  /** The stage camera (picture tool: labels are placed by projecting tiles). */
  readonly camera: Camera;
  /** The tier on show (store). `setTier` picks one like the Settings override; null hands it back to the frame watch. */
  tier(): QualityTier;
  setTier(tier: QualityTier | null): void;
  /** One step down, as the frame watch takes it. */
  stepDown(): QualityTier | null;
  /** Overrides single switches of the tier (qualitySettings.ts) for measuring one at a time; null clears. */
  tune(patch: Partial<RenderSettings> | null): void;
  /**
   * Milliseconds per frame over `frames` frames drawn back to back, the world's own tick included, with the
   * graphics card waited for at the end, so the number is the real cost of a frame and not the display's refresh.
   */
  frameCost(frames?: number): { readonly cpuMs: number; readonly totalMs: number };
  /** Who draws: visible, in-frustum drawables grouped by their top-level owner, with calls and triangles for the colour and the shadow pass. */
  sceneReport(): ReadonlyArray<SceneReportRow>;
}

export interface SceneReportRow {
  readonly owner: string;
  readonly drawables: number;
  readonly triangles: number;
  readonly shadowDrawables: number;
  readonly shadowTriangles: number;
}

export interface RenderStats {
  readonly frames: number;
  /** The most draw calls and triangles any of the sampled frames used (the frame that refreshes the shadow map is the costliest). */
  readonly maxCalls: number;
  readonly maxTriangles: number;
  readonly minCalls: number;
  readonly minTriangles: number;
  readonly geometries: number;
  readonly textures: number;
}

declare global {
  interface Window {
    __blocky?: BlockyDevHooks;
  }
}

function afterFrames(count: number): Promise<void> {
  return new Promise((resolve) => {
    const next = (left: number): void => {
      if (left <= 0) resolve();
      else requestAnimationFrame(() => next(left - 1));
    };
    next(count);
  });
}

export function createBlockyDevHooks(runtime: BlockyRuntime, onReserve: (px: number) => void, invalidate: (frames?: number) => void, runs: DevRunHooks, gl: WebGLRenderer, scene: Scene, camera: Camera, activity: SceneActivity): BlockyDevHooks {
  return {
    ready: true,
    runs,
    scene,
    runtime,
    camera,
    tier: () => selectEffectiveTier(useQualityStore.getState()),
    setTier: (tier) => setQualityOverride(tier),
    stepDown: lowerDetectedTier,
    tune: setTuning,
    frameCost(frames = 30) {
      const paint = activity.painter();
      if (paint === null) throw new Error("the island is not drawn yet");
      const context = gl.getContext();
      const pixel = new Uint8Array(4);
      const start = performance.now();
      for (let k = 0; k < frames; k += 1) {
        runtime.tick(1 / 60);
        paint(1 / 60);
      }
      const submitted = performance.now();
      context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, pixel);
      const done = performance.now();
      return { cpuMs: (submitted - start) / frames, totalMs: (done - start) / frames };
    },
    sceneReport() {
      return reportOf(scene, camera);
    },
    async renderStats(frames = 6) {
      // The painter resets the counters at the start of every drawn frame, so each reset reads the frame before it.
      const samples: Array<{ calls: number; triangles: number }> = [];
      const reset = gl.info.reset.bind(gl.info);
      gl.info.reset = () => {
        samples.push({ calls: gl.info.render.calls, triangles: gl.info.render.triangles });
        reset();
      };
      for (let k = 0; k < frames + 2; k += 1) {
        invalidate(1);
        await afterFrames(1);
      }
      gl.info.reset = reset;
      const drawn = samples.slice(1, 1 + frames);
      const max = (pick: (s: { calls: number; triangles: number }) => number): number => Math.max(...drawn.map(pick));
      return { frames: drawn.length, maxCalls: max((x) => x.calls), maxTriangles: max((x) => x.triangles), minCalls: Math.min(...drawn.map((x) => x.calls)), minTriangles: Math.min(...drawn.map((x) => x.triangles)), geometries: gl.info.memory.geometries, textures: gl.info.memory.textures };
    },
    get time() {
      return runtime.time.t;
    },
    setReserve(px) {
      onReserve(px);
      runtime.rig.setSideReserve(px);
    },
    pose: (name) => runtime.pose(name),
    async run() {
      const demo = await runtime.demo();
      demo.run();
      return demo.length - WIN_BEFORE_END_SECONDS;
    },
    step(seconds) {
      for (let done = 0; done < seconds; done += STEP_SECONDS) runtime.tick(STEP_SECONDS);
      invalidate(SETTLE_FRAMES);
      return afterFrames(SETTLE_FRAMES + 1);
    },
  };
}

interface Drawable extends Object3D {
  geometry: BufferGeometry;
  count?: number;
  isMesh?: boolean;
  isPoints?: boolean;
  isLine?: boolean;
}

function trianglesOf(item: Drawable): number {
  const index = item.geometry.index;
  const base = index === null ? (item.geometry.attributes.position?.count ?? 0) : index.count;
  return (item.isMesh === true ? base / 3 : 0) * (item.count ?? 1);
}

function ownerOf(item: Object3D, scene: Scene): string {
  let top: Object3D = item;
  while (top.parent !== null && top.parent !== scene) top = top.parent;
  return top.name === "" ? top.type : top.name;
}

/** Dev-page diagnostics for the draw budget: counts what the colour pass and the shadow pass would draw from this view. */
function reportOf(scene: Scene, camera: Camera): SceneReportRow[] {
  const frustum = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const rows = new Map<string, { drawables: number; triangles: number; shadowDrawables: number; shadowTriangles: number }>();
  scene.traverseVisible((object) => {
    const item = object as Drawable;
    if (item.isMesh !== true && item.isPoints !== true && item.isLine !== true) return;
    const owner = ownerOf(item, scene);
    const row = rows.get(owner) ?? { drawables: 0, triangles: 0, shadowDrawables: 0, shadowTriangles: 0 };
    const inView = item.frustumCulled === false || frustum.intersectsObject(item);
    if (inView) {
      row.drawables += 1;
      row.triangles += trianglesOf(item);
    }
    if (item.castShadow) {
      row.shadowDrawables += 1;
      row.shadowTriangles += trianglesOf(item);
    }
    rows.set(owner, row);
  });
  return [...rows.entries()].map(([owner, row]) => ({ owner, ...row })).sort((a, b) => b.triangles + b.drawables * 1000 - (a.triangles + a.drawables * 1000));
}
