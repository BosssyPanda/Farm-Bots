"use client";
/**
 * The World Map's screen: the picture of the 9 islands (MapPicture) and one DOM label per island in unlock
 * order over it, inside the AppShell's world view. The labels are placed from the picture's anchors
 * (mapArt.ts, pictureAnchors) in the box a ResizeObserver measures. The island under the pointer, else
 * the one with keyboard focus, is "chosen": the picture lifts and rings it, and the cockpit store keeps it
 * (selectMapHighlight); leaving the map clears it. A click on an open island glides the camera half way to
 * it (the others sink back, the other labels fade) and opens its page after GLIDE_MS; a second click goes
 * at once. Reduced motion: no glide, the page opens at once.
 */
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactElement } from "react";
import type { ScreenAnchor } from "@/components/world/map/mapCamera";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { setMapHighlight } from "@/lib/stores/cockpit";
import { useMotionPolicy } from "@/lib/ui/motionPolicy";
import { cx } from "@/lib/ui/cx";
import { kitFontVariable } from "@/lib/ui/kitFont";
import { WorldView } from "../WorldView";
import { MAP_COPY } from "./copy";
import { IslandMapLabel, type Highlight, type MapIsland } from "./IslandMapLabel";
import { MapPicture } from "./MapPicture";
import { GLIDE_MS, SIGN_BOX, TOP_FREE_PX, pictureAnchors } from "./mapArt";
import styles from "./map.module.css";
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
  return placeLabel(anchor, size, { ...SIGN_BOX, top: 0 });
}

/** The pointer wins over keyboard focus, as before; the cockpit store holds the result, and `onChange` the picture's copy. */
function useMapHighlight(onChange: (id: IslandId | null) => void): Highlight {
  const [hovered, setHovered] = useState<IslandId | null>(null);
  const [focused, setFocused] = useState<IslandId | null>(null);
  useEffect(() => {
    setMapHighlight(hovered ?? focused);
    onChange(hovered ?? focused);
  }, [hovered, focused, onChange]);
  useEffect(() => () => setMapHighlight(null), []);
  return useCallback<Highlight>((id, source, on) => {
    const set = source === "hover" ? setHovered : setFocused;
    set((current) => (on ? id : current === id ? null : current));
  }, []);
}

export function WorldMapScreen({ islands, suggested }: WorldMapScreenProps): ReactElement {
  const viewRef = useRef<HTMLDivElement>(null);
  const size = useElementSize(viewRef);
  const [reserve, setReserve] = useState(TOP_FREE_PX);
  const [lift, setLift] = useState(0);
  useEffect(() => {
    const top = viewRef.current?.getBoundingClientRect().top ?? 0;
    setLift(Math.max(0, top));
    setReserve(Math.max(0, TOP_FREE_PX - Math.max(0, top)));
  }, [size]);
  const anchors = useMemo(() => (size ? pictureAnchors(size, reserve) : null), [size, reserve]);
  const [chosen, setChosen] = useState<IslandId | null>(null);
  const [gliding, setGliding] = useState<IslandId | null>(null);
  const glideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const router = useRouter();
  const reduced = useMotionPolicy() === "reduce";
  const highlight = useMapHighlight(setChosen);
  useEffect(() => () => (glideTimer.current === null ? undefined : clearTimeout(glideTimer.current)), []);
  const open = useCallback(
    (id: IslandId, event: MouseEvent<HTMLAnchorElement>): void => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const href = `/island/${id}`;
      if (reduced || glideTimer.current !== null) {
        if (glideTimer.current !== null) clearTimeout(glideTimer.current);
        glideTimer.current = null;
        router.push(href);
        return;
      }
      setGliding(id);
      glideTimer.current = setTimeout(() => {
        glideTimer.current = null;
        router.push(href);
      }, GLIDE_MS);
    },
    [reduced, router],
  );
  return (
    <WorldView ref={viewRef}>
      {size && (
        <MapPicture
          width={size.width}
          height={size.height}
          highlighted={chosen}
          reserve={reserve}
          lift={lift}
          gliding={gliding}
          reduced={reduced}
        />
      )}
      <nav aria-label={MAP_COPY.islandsLabel} className={cx(kitFontVariable, "pointer-events-none absolute inset-0", gliding !== null && styles.labelsGlide)}>
        <ol>
          {islands.map((island, index) => (
            <IslandMapLabel
              key={island.id}
              island={island}
              index={index}
              suggested={island.id === suggested && island.availability === "playable"}
              position={positionOf(anchors, size, island.id)}
              onHighlight={highlight}
              onOpen={open}
              chosen={island.id === gliding}
              active={island.id === chosen}
            />
          ))}
        </ol>
      </nav>
    </WorldView>
  );
}
