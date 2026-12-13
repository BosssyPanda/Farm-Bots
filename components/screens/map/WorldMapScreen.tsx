"use client";
/**
 * The World Map's overlay (brief-ui-w2 step 5; brief-ui-w3b step 5): one DOM label per island in
 * unlock order, over [world]'s stage in the AppShell's world layer. The labels sit in the world
 * view, the box the stage frames, so mapAnchors (pure, [world]) projects each island into the
 * same box the scene shows; a ResizeObserver measures it, so labels are placed with WebGL off or
 * still loading. The island under the pointer, else the one with keyboard focus, goes to the
 * cockpit store (selectMapHighlight) for the stage to lift and ring; leaving the map clears it.
 * Static: no motion of its own (the labels' press feel lives in IslandMapLabel).
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { MAP_LABEL_BOX, mapAnchors, type ScreenAnchor } from "@/components/world/map/mapCamera";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { setMapHighlight } from "@/lib/stores/cockpit";
import { WorldView } from "../WorldView";
import { MAP_COPY } from "./copy";
import { IslandMapLabel, type Highlight, type MapIsland } from "./IslandMapLabel";
import { placeLabel, type LabelPosition } from "./placeLabel";
import { useElementSize, type ElementSize } from "./useElementSize";

export type { MapIsland } from "./IslandMapLabel";

export interface WorldMapScreenProps {
  /** In unlock order: the DOM order is the tab order. */
  readonly islands: readonly MapIsland[];
  /** The save's suggested island (WorldMapFromSave), null while it is not read; only a playable one shows "Next". */
  readonly suggested: IslandId | null;
}

type Anchors = Readonly<Record<IslandId, ScreenAnchor>>;

function positionOf(anchors: Anchors | null, size: ElementSize | null, id: IslandId): LabelPosition | null {
  if (!anchors || !size) return null;
  const anchor: ScreenAnchor | undefined = anchors[id];
  if (!anchor) throw new Error(`mapAnchors gave no anchor for island "${id}"`);
  return placeLabel(anchor, size, MAP_LABEL_BOX);
}

/** The pointer wins over keyboard focus, as before; the cockpit store holds the result for the stage. */
function useMapHighlight(): Highlight {
  const [hovered, setHovered] = useState<IslandId | null>(null);
  const [focused, setFocused] = useState<IslandId | null>(null);
  useEffect(() => setMapHighlight(hovered ?? focused), [hovered, focused]);
  useEffect(() => () => setMapHighlight(null), []);
  return useCallback<Highlight>((id, source, on) => {
    const set = source === "hover" ? setHovered : setFocused;
    set((current) => (on ? id : current === id ? null : current));
  }, []);
}

export function WorldMapScreen({ islands, suggested }: WorldMapScreenProps): ReactElement {
  const viewRef = useRef<HTMLDivElement>(null);
  const size = useElementSize(viewRef);
  const anchors = useMemo(() => (size ? mapAnchors(size) : null), [size]);
  const highlight = useMapHighlight();
  return (
    <WorldView ref={viewRef}>
      <nav aria-label={MAP_COPY.islandsLabel} className="pointer-events-none absolute inset-0">
        <ol>
          {islands.map((island) => (
            <IslandMapLabel
              key={island.id}
              island={island}
              suggested={island.id === suggested && island.availability === "playable"}
              position={positionOf(anchors, size, island.id)}
              onHighlight={highlight}
            />
          ))}
        </ol>
      </nav>
    </WorldView>
  );
}
