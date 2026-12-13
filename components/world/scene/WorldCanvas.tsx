"use client";

import { Canvas } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from "react";
import { AgXToneMapping, NeutralToneMapping, SRGBColorSpace, type ToneMapping } from "three";
import { CAMERA_FOV_DEG } from "@/components/world/camera/frame";
import { WORLD_STRINGS as S } from "@/components/world/worldStrings";
import { ContextLossWatch, RendererInfoProbe, ToneMappingInvalidate, type RendererStats } from "./canvasProbes";
import { GovernorDriver } from "./GovernorDriver";
import { RenderGate } from "./SceneReveal";
import type { SceneActivity } from "./sceneBridge";
import styles from "./scene.module.css";

export type ToneMappingMode = "agx" | "neutral";

const TONE_MAPPINGS: Readonly<Record<ToneMappingMode, ToneMapping>> = {
  agx: AgXToneMapping,
  neutral: NeutralToneMapping,
};

/** Device pixel ratio between 1 and 2: sharp on HiDPI screens, never 3x. */
const DPR_MAX = 2;

/** An island scene's clip range; the World Map passes its own, far wider one. */
export const ISLAND_CLIP = Object.freeze({ near: 0.5, far: 400 });

export interface CanvasClip {
  readonly near: number;
  readonly far: number;
}

interface WorldCanvasProps {
  readonly activity: SceneActivity;
  readonly reducedMotion: boolean;
  readonly toneMapping?: ToneMappingMode;
  readonly onRendererStats?: (stats: RendererStats) => void;
  /** Near and far clip planes in metres. */
  readonly clip?: CanvasClip;
  /** The highest device pixel ratio drawn (default 2); the block island draws at most 1.5, as its sample does. */
  readonly maxDpr?: number;
  /** Shadow maps on (island scenes) or off (the World Map draws no shadow pass). */
  readonly shadows?: boolean;
  /** When set, the canvas region is an image with this accessible name (the World Map). */
  readonly label?: string;
  /**
   * Shown over the canvas while the WebGL context is lost, instead of the default notice: the island's 2D
   * board or the map's sky. The canvas stays mounted, so the scene comes back when the context is restored.
   */
  readonly whenLost?: ReactNode;
  readonly children: ReactNode;
}

/**
 * The world's WebGL canvas: frames on demand only (the render governor decides when, and nothing is drawn
 * while a view holds the frames during its setup: SceneReveal.tsx), sRGB output,
 * AgX tone mapping (founder ruling 2026-12-08; Neutral only for the /dev/world comparison toggle),
 * DPR at most 2, default PCF shadows unless turned off. The rig places the camera; this sets only the
 * lens (FOV 30°) and the clip range it mounts with (views on the shared stage set their own with InsetLens).
 * Loads nothing from the network. A lost WebGL context shows `whenLost`, or a DOM message, instead of a
 * silently frozen picture, until the context is restored.
 */
export function WorldCanvas(props: WorldCanvasProps): ReactElement {
  const { activity, reducedMotion, toneMapping = "agx", onRendererStats, clip = ISLAND_CLIP, maxDpr = DPR_MAX, shadows = true, label, whenLost, children } = props;
  const frameRef = useRef<HTMLDivElement>(null);
  const [contextLost, setContextLost] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const gl = useMemo(() => ({ toneMapping: TONE_MAPPINGS[toneMapping], outputColorSpace: SRGBColorSpace }), [toneMapping]);
  const camera = useMemo(() => ({ fov: CAMERA_FOV_DEG, near: clip.near, far: clip.far }), [clip.near, clip.far]);
  const dpr = useMemo((): [number, number] => [1, maxDpr], [maxDpr]);

  useEffect(() => {
    const frame = frameRef.current;
    if (frame === null) return undefined;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) setOnScreen(entry.isIntersecting);
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={frameRef} className={styles.canvasFrame}>
      {/* The image role sits on the canvas's own wrapper, so the context-lost alert beside it stays announced. */}
      <Canvas
        frameloop="demand"
        dpr={dpr}
        gl={gl}
        shadows={shadows ? "percentage" : false}
        camera={camera}
        role={label === undefined ? undefined : "img"}
        aria-label={label}
      >
        <GovernorDriver activity={activity} reducedMotion={reducedMotion} onScreen={onScreen} contextLost={contextLost} />
        <RenderGate activity={activity} />
        <ContextLossWatch onChange={setContextLost} />
        <ToneMappingInvalidate mode={toneMapping} />
        {onRendererStats === undefined ? null : <RendererInfoProbe onStats={onRendererStats} />}
        {children}
      </Canvas>
      {contextLost && whenLost !== undefined ? whenLost : null}
      {contextLost && whenLost === undefined ? (
        <p role="alert" className={styles.contextLost}>
          {S.contextLost}
        </p>
      ) : null}
    </div>
  );
}
