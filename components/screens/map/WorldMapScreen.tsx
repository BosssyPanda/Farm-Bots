"use client";
/**
 * The World Map (brief-ui-w2 step 5): [world]'s scene full-bleed over the sky
 * gradient, and over it one DOM link per island in unlock order. A
 * ResizeObserver measures the container; mapAnchors (pure, [world]) projects
 * each island, so labels are placed with WebGL off or still loading. The island
 * under the pointer, else the one with keyboard focus, is the scene's
 * `highlighted`; `suggested` comes from the progress data. Static: no motion of
 * its own (the labels' press feel lives in IslandMapLabel).
 */
import { useCallback, useMemo, useRef, useState, type ReactElement } from "react";
import { MAP_LABEL_BOX, mapAnchors, type ScreenAnchor } from "@/components/world/map/mapCamera";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { cx } from "@/lib/ui/cx";
import { SKY_GRADIENT } from "@/lib/ui/sky";
import { MAP_COPY } from "./copy";
import { IslandMapLabel, type Highlight, type MapIsland } from "./IslandMapLabel";
import { placeLabel, type LabelPosition } from "./placeLabel";
import { useElementSize, type ElementSize } from "./useElementSize";
import { LazyWorldMapScene } from "./worldScene";

export type { MapIsland } from "./IslandMapLabel";

export interface WorldMapScreenProps {
  /** In unlock order: the DOM order is the tab order. */
  readonly islands: readonly MapIsland[];
  readonly suggested: IslandId | null;
}

type Anchors = Readonly<Record<IslandId, ScreenAnchor>>;

function positionOf(anchors: Anchors | null, size: ElementSize | null, id: IslandId): LabelPosition | null {
  if (!anchors || !size) return null;
  const anchor: ScreenAnchor | undefined = anchors[id];
  if (!anchor) throw new Error(`mapAnchors gave no anchor for island "${id}"`);
  return placeLabel(anchor, size, MAP_LABEL_BOX);
}

export function WorldMapScreen({ islands, suggested }: WorldMapScreenProps): ReactElement {
  const containerRef = useRef<HTMLDivElement>(null);
  const size = useElementSize(containerRef);
  const anchors = useMemo(() => (size ? mapAnchors(size) : null), [size]);
  const [hovered, setHovered] = useState<IslandId | null>(null);
  const [focused, setFocused] = useState<IslandId | null>(null);
  const highlight = useCallback<Highlight>((id, source, on) => {
    const set = source === "hover" ? setHovered : setFocused;
    set((current) => (on ? id : current === id ? null : current));
  }, []);
  return (
    <div ref={containerRef} className={cx("relative min-h-0 flex-1 overflow-hidden", SKY_GRADIENT)}>
      <LazyWorldMapScene highlighted={hovered ?? focused} suggested={suggested} className="absolute inset-0" />
      <nav aria-label={MAP_COPY.islandsLabel} className="pointer-events-none absolute inset-0">
        <ol>
          {islands.map((island) => (
            <IslandMapLabel
              key={island.id}
              island={island}
              suggested={island.id === suggested}
              position={positionOf(anchors, size, island.id)}
              onHighlight={highlight}
            />
          ))}
        </ol>
      </nav>
    </div>
  );
}
