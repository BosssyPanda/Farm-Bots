"use client";

import { useMemo, type ReactElement } from "react";
import styles from "@/components/world/scene/scene.module.css";
import { tileCallText, tileStateText } from "@/components/world/worldStrings";
import { growth } from "@/lib/sim/crops";
import { START_INDEX, viewAt, type FarmModel } from "@/lib/sim/farmModel";
import type { PlotSize } from "@/lib/sim/types";
import { selectFrameIndex, selectTarget, usePlaybackPage } from "@/lib/stores/playback";
import { selectHoveredTile, useSelectionStore } from "@/lib/stores/selection";

/** The tooltip sits this far right of and below the pointer (px). */
const POINTER_OFFSET_PX = 16;
const PERCENT = 100;

interface TileTooltipProps {
  /** A second replay of the same run that follows the page's (throttled) frame, so the clock is never seeked here. */
  readonly display: FarmModel;
  /** The replay the playback store moves; the tooltip shows its frame only while it is attached. */
  readonly clock: FarmModel;
  readonly plot: PlotSize;
}

/**
 * Beside the pointer (or the keyboard cursor): the Java call that reads the hovered tile, in mono,
 * then its crop and growth. Always mounted as a polite live region, so keyboard moves are announced.
 */
export function TileTooltip({ display, clock, plot }: TileTooltipProps): ReactElement {
  const hovered = useSelectionStore(selectHoveredTile);
  const attached = usePlaybackPage(selectTarget) === clock;
  const pageIndex = usePlaybackPage(selectFrameIndex);
  const index = attached ? pageIndex : START_INDEX;
  const view = useMemo(() => viewAt(display, index), [display, index]);

  if (hovered === null) return <div role="status" className={styles.srOnly} />;
  const tile = view.tiles[hovered.y * plot.width + hovered.x];
  const percent = tile.crop === "NONE" ? null : Math.round(growth(tile, view.tick) * PERCENT);
  return (
    <div
      role="status"
      className={styles.tooltip}
      style={{ left: hovered.screenX + POINTER_OFFSET_PX, top: hovered.screenY + POINTER_OFFSET_PX }}
    >
      <code className={styles.tileCall}>{tileCallText(hovered.x, hovered.y)}</code>
      <span className={styles.tileState}>{tileStateText(tile.crop, percent)}</span>
    </div>
  );
}
