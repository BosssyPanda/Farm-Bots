import {
  BoxGeometry,
  BufferGeometry,
  DataTexture,
  Group,
  InstancedMesh,
  Mesh,
  MeshLambertMaterial,
  Points,
  PointsMaterial,
  ShaderMaterial,
  Texture,
  WebGLRenderTarget,
  type EventDispatcher,
} from "three";
import { describe, expect, it, vi } from "vitest";
import { createListenerLedger, freeWorldResources, type WorldResources } from "@/components/world/host/disposeWorld";

/** Counts three's 'dispose' events per resource, the signal the renderer uses to free GPU memory. */
function disposeCounter(): { readonly watch: (resource: EventDispatcher<{ dispose: object }>) => void; readonly counts: () => number[] } {
  const counts: number[] = [];
  return {
    watch: (resource) => {
      const slot = counts.length;
      counts.push(0);
      resource.addEventListener("dispose", () => {
        counts[slot] += 1;
      });
    },
    counts: () => [...counts],
  };
}

function sampleWorld(): { readonly resources: WorldResources; readonly counter: ReturnType<typeof disposeCounter>; readonly parent: Group } {
  const counter = disposeCounter();
  const sharedGeometry = new BoxGeometry();
  const sharedMaterial = new MeshLambertMaterial({ map: new Texture() });
  const shader = new ShaderMaterial({ uniforms: { uGlow: { value: new DataTexture(new Uint8Array(4), 1, 1) } } });
  const pointsGeometry = new BufferGeometry();
  const pointsMaterial = new PointsMaterial();
  const instanced = new InstancedMesh(new BoxGeometry(), shader, 4);
  const target = new WebGLRenderTarget(4, 4);
  for (const resource of [sharedGeometry, sharedMaterial, sharedMaterial.map, shader, shader.uniforms.uGlow.value, pointsGeometry, pointsMaterial, instanced, target]) {
    counter.watch(resource as unknown as EventDispatcher<{ dispose: object }>);
  }
  const land = new Group();
  land.add(new Mesh(sharedGeometry, sharedMaterial), new Mesh(sharedGeometry, [sharedMaterial, sharedMaterial]), instanced);
  const sky = new Points(pointsGeometry, pointsMaterial);
  const parent = new Group();
  parent.add(land, sky);
  return { resources: { roots: [land, sky], renderTargets: [target], listeners: createListenerLedger(), dispose: vi.fn() }, counter, parent };
}

describe("freeWorldResources: everything a built world holds, freed exactly once", () => {
  it("disposes each geometry, material, texture, instanced mesh and render target once, even when shared", () => {
    const { resources, counter } = sampleWorld();
    const report = freeWorldResources(resources);
    expect(counter.counts()).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(report).toEqual({ geometries: 3, materials: 3, textures: 2, renderTargets: 1, listeners: 0 });
  });

  it("takes the world's roots out of the scene and runs the world's own dispose once", () => {
    const { resources, parent } = sampleWorld();
    freeWorldResources(resources);
    expect(parent.children).toEqual([]);
    expect(resources.dispose).toHaveBeenCalledTimes(1);
  });

  it("removes the world's window and document listeners, so none fires after the free", () => {
    const { resources } = sampleWorld();
    const heard: string[] = [];
    resources.listeners.listen(window, "pointermove", () => heard.push("pointermove"), { passive: true });
    resources.listeners.listen(document, "visibilitychange", () => heard.push("visibilitychange"));
    resources.listeners.listen(window, "keydown", () => heard.push("keydown"));
    window.dispatchEvent(new Event("pointermove"));
    expect(freeWorldResources(resources).listeners).toBe(3);
    window.dispatchEvent(new Event("pointermove"));
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("keydown"));
    expect(heard).toEqual(["pointermove"]);
    expect(resources.listeners.removeAll()).toBe(0);
  });

  it("throws on a second free of the same world: a double free is a bug, never a silent no-op", () => {
    const { resources } = sampleWorld();
    freeWorldResources(resources);
    expect(() => freeWorldResources(resources)).toThrow(/already freed/);
  });

  it("refuses a listener added after the free", () => {
    const { resources } = sampleWorld();
    freeWorldResources(resources);
    expect(() => resources.listeners.listen(window, "resize", () => undefined)).toThrow(/after the world was freed/);
  });
});
