"use client";
/**
 * The World Map's picture (the owner's pick, 22 Dec): the sky, the clouds, the path of stones and the 9 real islands
 * are pictures taken from the game's own block worlds at one camera and one golden light, set in layers. No live 3D
 * runs here, so the page costs no WebGL.
 *
 * Layers, back to front: the backdrop (the sky with its far clouds; it fills the whole view and paints first), the
 * block clouds and mist (under the islands), each island (halo and ring under it), the path of stones lies behind the islands, in the gaps.
 * The design frame is 1440 x 900 (mapArt.ts); the layers sit in it, scaled to fit the view. Everything that moves
 * uses transform and opacity only:
 *   - each island bobs 4 to 5 px, the clouds drift and slip away from the mouse (both stop under reduced motion),
 *   - the pointed island lifts 8 px and gets a ring,
 *   - a click on an open island glides the camera half way to it while the others sink back; the page
 *     opens after GLIDE_MS (WorldMapScreen). Reduced motion: no glide, no moving, the page opens at once.
 * The signs are the screen's own (IslandMapLabel) in real px over this frame: they are not part of it.
 */
import { memo, useEffect, useRef, type CSSProperties, type ReactElement } from "react";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { FRAME_H, FRAME_W, ISLAND_ART, LAYERS, frameFit, type LayerArt } from "./mapArt";
import styles from "./map.module.css";

export interface MapPictureProps {
  /** The world view's size in CSS px. */
  readonly width: number;
  readonly height: number;
  /** What the top of the view keeps free for the bar signs (mapArt.frameFit). */
  readonly reserve: number;
  /** How far the view's top lies below the window's top (the docked bar): the picture reaches up by this much, the stage moves back down, so the sky fills the window and nothing else moves. */
  readonly lift: number;
  readonly highlighted: IslandId | null;
  /** The island the camera glides to, or null. */
  readonly gliding: IslandId | null;
  readonly reduced: boolean;
}

/** Half way into an island's close view: zoom 1.6x on it, its centre moved toward the middle of the view. */
const GLIDE_ZOOM = 1.6;

function stageTransform(width: number, height: number, reserve: number, gliding: IslandId | null): string {
  const { scale, x, y } = frameFit(width, height, reserve);
  if (gliding === null) return `translate(${x}px, ${y}px) scale(${scale})`;
  const art = ISLAND_ART[gliding];
  const zoom = scale * GLIDE_ZOOM;
  const cx = (art.x + art.w / 2) * scale + x;
  const cy = (art.y + art.h / 2) * scale + y;
  return `translate(${width / 2 - (cx - x) * GLIDE_ZOOM}px, ${height * 0.55 - (cy - y) * GLIDE_ZOOM}px) scale(${zoom})`;
}

/** Home Farm's picture ends at the frame's bottom edge (its waterfall is cut there): its last 50 px fade out softly, still. */
const FRAME_CUT_FADE: CSSProperties = {
  WebkitMaskImage: "linear-gradient(#000 calc(100% - 50px), transparent)",
  maskImage: "linear-gradient(#000 calc(100% - 50px), transparent)",
};

/** How far the clouds slip away from the pointer, px at the view's edge. */
const SLIP_X = 18;
const SLIP_Y = 10;

function Layer({ name, art, className }: { readonly name: "clouds" | "stones"; readonly art: LayerArt; readonly className: string }): ReactElement {
  return (
    <div className={className} style={{ left: art.x, top: art.y, width: art.w, height: art.h }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- fixed pictures sized by the frame; next/image would add a server hop for nothing */}
      <img
        src={`/map/${name}-1440.webp`}
        srcSet={`/map/${name}-1440.webp ${art.px1}w, /map/${name}-2160.webp ${art.px2}w`}
        sizes={`${art.w}px`}
        alt=""
        width={art.w}
        height={art.h}
        decoding="async"
        draggable={false}
      />
    </div>
  );
}

function MapPictureImpl({ width, height, reserve, lift, highlighted, gliding, reduced }: MapPictureProps): ReactElement {
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || reduced) return;
    let frame = 0;
    const onMove = (event: PointerEvent): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const nx = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const ny = (event.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
        root.style.setProperty("--slip-x", `${(-nx * SLIP_X).toFixed(1)}px`);
        root.style.setProperty("--slip-y", `${(-ny * SLIP_Y).toFixed(1)}px`);
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, [reduced]);
  const fit = frameFit(width, height, reserve);
  const stage: CSSProperties = { top: lift, width: FRAME_W, height: FRAME_H, transform: stageTransform(width, height, reserve, gliding) };
  return (
    <div ref={rootRef} className={styles.picture} style={{ top: -lift }} data-reduce={reduced ? "true" : "false"} data-gliding={gliding ?? ""} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- the backdrop fills the view and paints first */}
      <img className={styles.backdrop} src="/map/backdrop-1440.webp" srcSet="/map/backdrop-1440.webp 1440w, /map/backdrop-2160.webp 2160w" sizes="100vw" alt="" decoding="sync" fetchPriority="high" draggable={false} />
      <div className={styles.vignette} />
      <div className={styles.stage} style={stage}>
        <Layer name="clouds" art={LAYERS.clouds} className={styles.cloudLayer} />
        <Layer name="stones" art={LAYERS.stones} className={styles.stoneLayer} />
        {Object.entries(ISLAND_ART).map(([key, art]) => {
          const id = key as IslandId;
          const sunk = gliding !== null && gliding !== id;
          return (
            <div
              key={id}
              className={styles.island}
              data-island-art={id}
              data-sunk={sunk ? "true" : "false"}
              data-lifted={highlighted === id ? "true" : "false"}
              style={{ left: art.x, top: art.y, width: art.w, height: art.h }}
            >
              {id === "home-farm" && <div className={styles.halo} />}
              {highlighted === id && <div className={styles.ringHighlight} />}
              <div className={styles.bob} style={{ animationDelay: `${-art.phase}s`, animationDuration: `${art.seconds}s` }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- fixed pictures sized by the frame; next/image would add a server hop for nothing */}
                <img
                  src={`/map/${id}-1440.webp`}
                  srcSet={`/map/${id}-1440.webp ${art.px1}w, /map/${id}-2160.webp ${art.px2}w`}
                  sizes={`${Math.round(art.w * fit.scale)}px`}
                  alt=""
                  width={art.w}
                  height={art.h}
                  decoding="async"
                  draggable={false}
                  style={id === "home-farm" ? FRAME_CUT_FADE : undefined}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export const MapPicture = memo(MapPictureImpl);
