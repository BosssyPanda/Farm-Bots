"use client";

import { useEffect, useMemo, type ReactElement } from "react";
import styles from "@/components/world/scene/scene.module.css";
import { WORLD_STRINGS as S } from "@/components/world/worldStrings";
import { diorama } from "@/lib/design/tokens";
import { START_INDEX, viewAt, type FarmModel } from "@/lib/sim/farmModel";
import type { CropName } from "@/lib/sim/types";
import { selectFrameIndex, selectTarget, usePlaybackPage } from "@/lib/stores/playback";
import { markRunShown } from "@/lib/stores/runShown";
import { selectPinned, useSelectionStore } from "@/lib/stores/selection";

/** Each crop's colour on the board: diorama tokens only. */
const CROP_FILLS: Readonly<Record<CropName, string>> = {
  NONE: diorama.soil,
  WHEAT: diorama.wheat,
  CORN: diorama.sun,
  PUMPKIN: diorama.accent,
  CARROT: diorama.ok,
  // Stand-in colour: the Sunflower's look is the founder's call and not decided yet.
  SUNFLOWER: diorama.sun,
  // Stand-in colours for the five later crops: their looks are the founder's call and not decided yet.
  BERRY: diorama.accent,
  PETAL: diorama.sun,
  MELON: diorama.ok,
  CLOVER: diorama.ok,
  GOURD: diorama.accent,
};
/** Board units are tiles; the margin keeps the pin outlines on the edge tiles inside the picture. */
const MARGIN = 0.25;
const FURROW = 0.08;
const PIN_INSET = 0.1;
const PIN_STROKE = 0.08;
const BOSSY_RADIUS = 0.3;
const BOSSY_STROKE = 0.06;
const HALF_TILE = 0.5;

interface FieldBoardProps {
  /** A second replay of the run that follows the page's frame (the clock is never seeked here). */
  readonly display: FarmModel;
  /** The replay the playback store moves; the board shows its frame only while it is attached. */
  readonly clock: FarmModel;
  /** The scene's accessible name. */
  readonly label: string;
}

/**
 * The 2D fallback board (AGENTS.md §6.3: playable with WebGL off): a top-down picture of the field at the
 * page's frame, one tile per rect coloured by its crop, the pinned tiles outlined and Bossy's position marked.
 * Shown when WebGL is unavailable, or lost until it is restored.
 */
export function FieldBoard({ display, clock, label }: FieldBoardProps): ReactElement {
  const attached = usePlaybackPage(selectTarget) === clock;
  const pageIndex = usePlaybackPage(selectFrameIndex);
  const index = attached ? pageIndex : START_INDEX;
  const view = useMemo(() => viewAt(display, index), [display, index]);
  // A drawn frame has no motion left here, so the last one is the moment the run has been shown (design.md change 7).
  const ended = attached && clock.frameCount > 0 && index === clock.frameCount - 1;
  useEffect(() => {
    if (ended) markRunShown(clock);
  }, [clock, ended]);
  const pinned = useSelectionStore(selectPinned);
  const { width, height } = display.plot;
  const onPlot = pinned.filter((tile) => tile.x < width && tile.y < height);
  return (
    <div className={styles.board}>
      <svg
        className={styles.boardField}
        role="img"
        aria-label={label}
        viewBox={`${-MARGIN} ${-MARGIN} ${width + 2 * MARGIN} ${height + 2 * MARGIN}`}
        preserveAspectRatio="xMidYMid meet"
      >
        {view.tiles.map((tile, slot) => {
          const x = slot % width;
          const y = Math.floor(slot / width);
          const at = `${x},${y}`;
          return <rect key={at} data-tile={at} data-crop={tile.crop} x={x + FURROW / 2} y={y + FURROW / 2} width={1 - FURROW} height={1 - FURROW} fill={CROP_FILLS[tile.crop]} />;
        })}
        {onPlot.map((tile) => (
          <rect
            key={`${tile.x},${tile.y}`}
            data-pin={`${tile.x},${tile.y}`}
            x={tile.x + PIN_INSET}
            y={tile.y + PIN_INSET}
            width={1 - 2 * PIN_INSET}
            height={1 - 2 * PIN_INSET}
            fill="none"
            stroke={diorama.skyTop}
            strokeWidth={PIN_STROKE}
          />
        ))}
        <circle data-bossy="" cx={view.drone.x + HALF_TILE} cy={view.drone.y + HALF_TILE} r={BOSSY_RADIUS} fill={diorama.water} stroke={diorama.skyHorizon} strokeWidth={BOSSY_STROKE} />
      </svg>
      <p className={styles.boardNotice}>{S.boardNotice}</p>
    </div>
  );
}
