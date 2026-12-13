/**
 * Freeing a built world (port plan must-have 3): every geometry, material, texture, instanced mesh and render
 * target it holds, disposed once even when shared, plus the window and document listeners it added, and the
 * world's own dispose (tweens, rig, bus subscriptions). The world cache calls it exactly once per world; a
 * second call throws, so a double free shows up as a bug instead of passing silently.
 */
import type { Material, Object3D, Texture } from "three";

export interface ListenerLedger {
  /** Adds a listener the world's free will remove. Throws once the world is freed. */
  readonly listen: (target: EventTarget, type: string, listener: EventListener, options?: AddEventListenerOptions) => void;
  /** Removes every listener added so far; returns how many. */
  readonly removeAll: () => number;
}

export interface WorldResources {
  /** The world's top-level objects in the scene. */
  readonly roots: ReadonlyArray<Object3D>;
  /** Targets the world created outside the scene graph (none in the sample today). */
  readonly renderTargets: ReadonlyArray<{ dispose(): void }>;
  readonly listeners: ListenerLedger;
  /** The world's own dispose (port plan D1): timelines, tweens, the camera rig, bus subscriptions. */
  readonly dispose: () => void;
}

export interface FreeReport {
  readonly geometries: number;
  readonly materials: number;
  readonly textures: number;
  readonly renderTargets: number;
  readonly listeners: number;
}

interface ListenerRecord {
  readonly target: EventTarget;
  readonly type: string;
  readonly listener: EventListener;
  readonly options: AddEventListenerOptions | undefined;
}

export function createListenerLedger(): ListenerLedger {
  let records: ListenerRecord[] = [];
  let closed = false;
  return {
    listen(target, type, listener, options) {
      if (closed) throw new Error(`a "${type}" listener was added after the world was freed`);
      target.addEventListener(type, listener, options);
      records = [...records, { target, type, listener, options }];
    },
    removeAll() {
      closed = true;
      for (const record of records) record.target.removeEventListener(record.type, record.listener, record.options);
      const removed = records.length;
      records = [];
      return removed;
    },
  };
}

const isTexture = (value: unknown): value is Texture => typeof value === "object" && value !== null && (value as Partial<Texture>).isTexture === true;

/** Textures a material holds: its own maps, and any in a shader's uniforms (single or in arrays). */
function texturesOf(material: Material, into: Set<Texture>): void {
  const uniforms = (material as Material & { uniforms?: Record<string, { value: unknown }> }).uniforms ?? {};
  const candidates = [...Object.values(material), ...Object.values(uniforms).map((uniform) => uniform.value)];
  for (const candidate of candidates) {
    for (const value of Array.isArray(candidate) ? candidate : [candidate]) {
      if (isTexture(value)) into.add(value);
    }
  }
}

interface Holdings {
  readonly geometries: Set<{ dispose(): void }>;
  readonly materials: Set<Material>;
  readonly textures: Set<Texture>;
  readonly instanced: Set<{ dispose(): void }>;
}

function collect(roots: ReadonlyArray<Object3D>): Holdings {
  const held: Holdings = { geometries: new Set(), materials: new Set(), textures: new Set(), instanced: new Set() };
  for (const root of roots) {
    root.traverse((object) => {
      const drawable = object as Object3D & { geometry?: { dispose(): void }; material?: Material | Material[]; isInstancedMesh?: boolean };
      if (drawable.geometry !== undefined) held.geometries.add(drawable.geometry);
      for (const material of drawable.material === undefined ? [] : [drawable.material].flat()) held.materials.add(material);
      if (drawable.isInstancedMesh === true) held.instanced.add(drawable as unknown as { dispose(): void });
    });
  }
  for (const material of held.materials) texturesOf(material, held.textures);
  return held;
}

const freed = new WeakSet<WorldResources>();

export function freeWorldResources(resources: WorldResources): FreeReport {
  if (freed.has(resources)) throw new Error("this world was already freed; the world cache frees each world exactly once");
  freed.add(resources);
  resources.dispose();
  const listeners = resources.listeners.removeAll();
  const held = collect(resources.roots);
  for (const root of resources.roots) root.removeFromParent();
  for (const group of [held.instanced, held.geometries, held.materials, held.textures]) {
    for (const item of group) item.dispose();
  }
  for (const target of resources.renderTargets) target.dispose();
  return {
    geometries: held.geometries.size,
    materials: held.materials.size,
    textures: held.textures.size,
    renderTargets: resources.renderTargets.length,
    listeners,
  };
}
