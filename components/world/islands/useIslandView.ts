"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import type { FieldPlacement } from "@/components/world/cursor/pick";
import type { RefusedPin } from "@/components/world/cursor/PinNote";
import { createSceneBridge, type SceneBridge } from "@/components/world/scene/sceneBridge";
import { handleSceneKey } from "@/components/world/scene/sceneKeys";
import { clearSelection, pinTile, type TileRef } from "@/lib/stores/selection";
import type { IslandId } from "./registry";

/** How long the pin-limit note stays up. */
const PIN_NOTE_MS = 3_000;

/** What an island view's DOM side shares with its canvas contents. */
export interface IslandViewState {
  readonly bridge: SceneBridge;
  /** The canvas can place the cursor and project tiles; until then the region is busy and ignores keys. */
  readonly ready: boolean;
  readonly onReady: (ready: boolean) => void;
  readonly refused: RefusedPin | null;
  readonly pin: (tile: TileRef) => void;
  /** The keyboard over the run's field (sceneKeys.ts), once the canvas is ready. */
  readonly onKeyDown: (event: KeyboardEvent<HTMLElement>, field: FieldPlacement) => void;
}

/** Pins a tile, and briefly shows the limit note when the pin limit refuses it. Pins belong to one island. */
function usePinning(islandId: IslandId | null): { readonly refused: RefusedPin | null; readonly pin: (tile: TileRef) => void } {
  const [refused, setRefused] = useState<RefusedPin | null>(null);
  useEffect(() => {
    if (refused === null) return undefined;
    const timer = setTimeout(() => setRefused(null), PIN_NOTE_MS);
    return () => clearTimeout(timer);
  }, [refused]);
  useEffect(() => () => clearSelection(), [islandId]);
  const pin = (tile: TileRef): void => {
    if (pinTile(tile) === "limit-reached") setRefused({ id: Date.now() });
  };
  return { refused, pin };
}

/**
 * The DOM side of an island view (the standalone island scene and the world stage share it): the scene
 * bridge, readiness, pinning and the keyboard (sceneKeys.ts). `islandId` is null while the stage shows the
 * map; leaving an island clears its pins and hover.
 */
export function useIslandView(islandId: IslandId | null): IslandViewState {
  const [bridge] = useState(createSceneBridge);
  const [ready, setReady] = useState(false);
  const { refused, pin } = usePinning(islandId);
  const onKeyDown = (event: KeyboardEvent<HTMLElement>, field: FieldPlacement): void => {
    if (islandId !== null && ready && handleSceneKey(event.key, { placement: field, bridge, pin })) event.preventDefault();
  };
  return { bridge, ready, onReady: setReady, refused, pin, onKeyDown };
}
