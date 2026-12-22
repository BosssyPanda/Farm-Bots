"use client";
/**
 * The World Map's picture (the owner's pick "Climbing arc", 22 Dec): the 9 real islands as pictures with a clear
 * background, taken from the game's own block worlds at the map's camera and light, set in layers over a sky of
 * plain CSS colour. No live 3D runs here, so the page costs no WebGL and keeps 60 fps on every laptop.
 *
 * Layers, back to front: sky, clouds, the path of stones, then each island (halo and ring under it, mist over
 * a closed one). The design frame is 1440 x 900 (mapPicture.ts); it is scaled to fit the world view and centred,
 * and the sky fills what is left. Everything that moves uses transform and opacity only:
 *   - each island bobs 4 to 5 px, the clouds drift (both stop under reduced motion),
 *   - the pointed island lifts 8 px and gets a ring (the old scene's lift and ring),
 *   - a click on an open island glides the camera half way to it while the others sink back; the page
 *     opens after GLIDE_MS (WorldMapScreen). Reduced motion: no glide, no bobbing, the page opens at once.
 * The labels are the screen's own (IslandMapLabel) in real px over this frame: they are not part of it.
 */
import { memo, type CSSProperties, type ReactElement } from "react";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { CLOUDS, FRAME_H, FRAME_W, ISLAND_ART, MIST_BLOCKS, MISTS, pathStones } from "./mapPicture";
import styles from "./map.module.css";

export interface MapPictureProps {
  /** The world view's size in CSS px. */
  readonly width: number;
  readonly height: number;
  readonly highlighted: IslandId | null;
  readonly suggested: IslandId | null;
  /** Islands that wait in mist (not open to enter). */
  readonly closed: ReadonlySet<IslandId>;
  /** The island the camera glides to, or null. */
  readonly gliding: IslandId | null;
  readonly reduced: boolean;
}

/** The scale and shift that fit the frame into the view. */
export function frameFit(width: number, height: number): { scale: number; x: number; y: number } {
  const scale = Math.min(width / FRAME_W, height / FRAME_H);
  return { scale, x: (width - FRAME_W * scale) / 2, y: (height - FRAME_H * scale) / 2 };
}

/** Half way into an island's close view: zoom 1.6x on it, its centre moved toward the middle of the view. */
const GLIDE_ZOOM = 1.6;

function stageTransform(width: number, height: number, gliding: IslandId | null): string {
  const { scale, x, y } = frameFit(width, height);
  if (gliding === null) return `translate(${x}px, ${y}px) scale(${scale})`;
  const art = ISLAND_ART[gliding];
  const zoom = scale * GLIDE_ZOOM;
  const cx = (art.x + art.w / 2) * scale + x;
  const cy = (art.y + art.h / 2) * scale + y;
  return `translate(${width / 2 - (cx - x) * GLIDE_ZOOM}px, ${height * 0.55 - (cy - y) * GLIDE_ZOOM}px) scale(${zoom})`;
}

function MapPictureImpl({ width, height, highlighted, suggested, closed, gliding, reduced }: MapPictureProps): ReactElement {
  const stones = pathStones();
  const stage: CSSProperties = { width: FRAME_W, height: FRAME_H, transform: stageTransform(width, height, gliding) };
  return (
    <div className={styles.picture} data-reduce={reduced ? "true" : "false"} data-gliding={gliding ?? ""} aria-hidden="true">
      <div className={styles.stage} style={stage}>
        {CLOUDS.map((cloud, index) => (
          <div key={index} className={styles.cloud} style={{ left: cloud.x, top: cloud.y, animationDelay: `${-cloud.phase}s`, animationDuration: `${cloud.seconds}s` }}>
            {cloud.blocks.map(([bx, by, bw, bh], block) => (
              <i key={block} style={{ left: bx, top: by, width: bw, height: bh }} />
            ))}
          </div>
        ))}
        <svg className={styles.path} width={FRAME_W} height={FRAME_H} viewBox={`0 0 ${FRAME_W} ${FRAME_H}`}>
          {stones.map((stone, index) => (
            <rect
              key={index}
              x={stone.x - stone.size / 2}
              y={stone.y - stone.size / 2}
              width={stone.size}
              height={stone.size}
              transform={`rotate(45 ${stone.x} ${stone.y})`}
              className={stone.first ? styles.stoneFirst : styles.stone}
            />
          ))}
        </svg>
        {Object.entries(ISLAND_ART).map(([key, art]) => {
          const id = key as IslandId;
          const sunk = gliding !== null && gliding !== id;
          const isClosed = closed.has(id);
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
              {suggested === id && <div className={styles.ringSuggested} />}
              {highlighted === id && <div className={styles.ringHighlight} />}
              <div className={styles.bob} style={{ animationDelay: `${-art.phase}s`, animationDuration: `${art.seconds}s` }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- fixed pictures sized by the frame; next/image would add a server hop for nothing */}
                <img
                  src={`/map/${id}-1440.webp`}
                  srcSet={`/map/${id}-1440.webp ${art.px1}w, /map/${id}-2160.webp ${art.px2}w`}
                  sizes={`${Math.round(art.w * frameFit(width, height).scale)}px`}
                  alt=""
                  width={art.w}
                  height={art.h}
                  decoding="async"
                  draggable={false}
                />
                {isClosed && (
                  <div className={styles.mist} style={{ opacity: MISTS[id] }}>
                    {MIST_BLOCKS.map(([fx, fy, fw, fh], block) => (
                      <i key={block} style={{ left: `${fx * 100}%`, top: `${fy * 100}%`, width: `${fw * 100}%`, height: `${fh * 100}%` }} />
                    ))}
                  </div>
                )}
              </div>
              {id === "signal-lighthouse" && <div className={styles.beam} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export const MapPicture = memo(MapPictureImpl);
