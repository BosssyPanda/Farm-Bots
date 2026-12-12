"use client";

import { addAfterEffect, useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { Vector3 } from "three";
import type { SceneBridge } from "./sceneBridge";

export interface RendererStats {
  readonly drawCalls: number;
  readonly triangles: number;
}

/** Reports WebGL context loss and restore, so the DOM can say so (no silent fallback). */
export function ContextLossWatch({ onChange }: { readonly onChange: (lost: boolean) => void }): null {
  const canvas = useThree((state) => state.gl.domElement);
  useEffect(() => {
    const lost = (): void => onChange(true);
    const restored = (): void => onChange(false);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    return () => {
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
    };
  }, [canvas, onChange]);
  return null;
}

/** The renderer takes a new tone mapping from the Canvas gl props; this draws one frame with it. */
export function ToneMappingInvalidate({ mode }: { readonly mode: string }): null {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    invalidate();
  }, [invalidate, mode]);
  return null;
}

/** After every drawn frame, reports renderer.info draw calls and triangles when they change. */
export function RendererInfoProbe({ onStats }: { readonly onStats: (stats: RendererStats) => void }): null {
  const get = useThree((state) => state.get);
  useEffect(() => {
    let last: RendererStats = { drawCalls: -1, triangles: -1 };
    return addAfterEffect(() => {
      const { calls, triangles } = get().gl.info.render;
      if (calls === last.drawCalls && triangles === last.triangles) return;
      last = { drawCalls: calls, triangles };
      onStats(last);
    });
  }, [get, onStats]);
  return null;
}

interface ProjectionBridgeProps {
  readonly bridge: SceneBridge;
  /** The height of the ground being pointed at, in metres. */
  readonly groundY: number;
  readonly onReady: (ready: boolean) => void;
}

/** Gives the DOM side a ground-point-to-screen projector (CSS pixels from the viewport's top-left). */
export function ProjectionBridge({ bridge, groundY, onReady }: ProjectionBridgeProps): null {
  const get = useThree((state) => state.get);
  useEffect(() => {
    const point = new Vector3();
    bridge.setProjector((worldX, worldZ) => {
      const { camera, gl } = get();
      point.set(worldX, groundY, worldZ).project(camera);
      if (point.z > 1) return null;
      const box = gl.domElement.getBoundingClientRect();
      return { x: box.left + ((point.x + 1) / 2) * box.width, y: box.top + ((1 - point.y) / 2) * box.height };
    });
    onReady(true);
    return () => {
      bridge.setProjector(null);
      onReady(false);
    };
  }, [bridge, get, groundY, onReady]);
  return null;
}
