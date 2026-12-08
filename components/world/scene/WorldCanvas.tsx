"use client";

import { Canvas } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from "react";
import { AgXToneMapping, NeutralToneMapping, SRGBColorSpace, type ToneMapping } from "three";
import { CAMERA_FOV_DEG } from "@/components/world/camera/frame";
import { WORLD_STRINGS as S } from "@/components/world/worldStrings";
import { ContextLossWatch, RendererInfoProbe, ToneMappingInvalidate, type RendererStats } from "./canvasProbes";
import { GovernorDriver } from "./GovernorDriver";
import type { SceneActivity } from "./sceneBridge";
import styles from "./scene.module.css";

export type ToneMappingMode = "agx" | "neutral";

const TONE_MAPPINGS: Readonly<Record<ToneMappingMode, ToneMapping>> = {
  agx: AgXToneMapping,
  neutral: NeutralToneMapping,
};

/** Device pixel ratio between 1 and 2: sharp on HiDPI screens, never 3x. */
const DPR_RANGE: [number, number] = [1, 2];

/** The rig places the camera on mount; this only sets the lens (FOV 30°) and clip range. */
const CAMERA = { fov: CAMERA_FOV_DEG, near: 0.5, far: 400 } as const;

interface WorldCanvasProps {
  readonly activity: SceneActivity;
  readonly reducedMotion: boolean;
  readonly toneMapping?: ToneMappingMode;
  readonly onRendererStats?: (stats: RendererStats) => void;
  readonly children: ReactNode;
}

/**
 * The world's WebGL canvas: frames on demand only (the render governor decides when), sRGB output,
 * AgX or Neutral tone mapping, DPR at most 2, default PCF shadows. Loads nothing from the network.
 * A lost WebGL context shows a DOM message instead of a silently frozen picture.
 */
export function WorldCanvas(props: WorldCanvasProps): ReactElement {
  const { activity, reducedMotion, toneMapping = "agx", onRendererStats, children } = props;
  const frameRef = useRef<HTMLDivElement>(null);
  const [contextLost, setContextLost] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const gl = useMemo(() => ({ toneMapping: TONE_MAPPINGS[toneMapping], outputColorSpace: SRGBColorSpace }), [toneMapping]);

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
      <Canvas frameloop="demand" dpr={DPR_RANGE} gl={gl} shadows="percentage" camera={CAMERA}>
        <GovernorDriver activity={activity} reducedMotion={reducedMotion} onScreen={onScreen} contextLost={contextLost} />
        <ContextLossWatch onChange={setContextLost} />
        <ToneMappingInvalidate mode={toneMapping} />
        {onRendererStats === undefined ? null : <RendererInfoProbe onStats={onRendererStats} />}
        {children}
      </Canvas>
      {contextLost ? (
        <p role="alert" className={styles.contextLost}>
          {S.contextLost}
        </p>
      ) : null}
    </div>
  );
}
