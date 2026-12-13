"use client";

import { useThree } from "@react-three/fiber";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactElement } from "react";
import { BLOCKY_CANVAS } from "@/components/world/host/blockyCanvas";
import { BlockyIsland } from "@/components/world/host/BlockyIsland";
import type { BlockyRuntime } from "@/components/world/host/blockyRuntime";
import { createSceneActivity } from "@/components/world/scene/sceneBridge";
import { useReducedMotion } from "@/components/world/scene/useReducedMotion";
import { WorldCanvas } from "@/components/world/scene/WorldCanvas";
import styles from "./blockyDev.module.css";
import { createBlockyDevHooks, KIT_RESERVE } from "./blockyDevHooks";
import { BLOCKY_DEV_STRINGS as S } from "./blockyDevStrings";

const DEV_ISLAND = "home-farm";

interface DevProps {
  readonly runtime: BlockyRuntime | null;
  readonly onReserve: (px: number) => void;
}

/** Inside the canvas: puts the picture handle on `window.__blocky` while the island runs. */
function DevHooks({ runtime, onReserve }: DevProps): null {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (runtime === null) return undefined;
    window.__blocky = createBlockyDevHooks(runtime, onReserve, invalidate);
    return () => {
      window.__blocky = undefined;
    };
  }, [runtime, onReserve, invalidate]);
  return null;
}

/** Run folds the kit as the clipboard does (the player's choice wins in the game; here it simply folds). */
function DevControls({ runtime, onReserve }: DevProps): ReactElement {
  const run = (): void => {
    if (runtime === null) return;
    onReserve(KIT_RESERVE.folded);
    // A failed load rejects where the console and the error overlay show it.
    void runtime.demo().then((demo) => demo.run());
  };
  return (
    <div className={styles.controls}>
      <button type="button" disabled={runtime === null} onClick={run}>
        {S.run}
      </button>
      <button type="button" onClick={() => onReserve(KIT_RESERVE.open)}>
        {S.kitOpen}
      </button>
      <button type="button" onClick={() => onReserve(KIT_RESERVE.folded)}>
        {S.kitFolded}
      </button>
    </div>
  );
}

/**
 * The world-only dev page: the approved block island full-window, with the look sample's scripted demo run
 * behind a visible DEMO RUN label and the kit's reserve emulated. `?still=1` holds the clock and cuts to the
 * hero pose, for pictures stepped through `window.__blocky`.
 */
export function BlockyDevWorld(): ReactElement {
  const still = useSearchParams().get("still") === "1";
  const [activity] = useState(createSceneActivity);
  const reducedMotion = useReducedMotion();
  const [reserve, setReserve] = useState<number>(KIT_RESERVE.open);
  const [runtime, setRuntime] = useState<BlockyRuntime | null>(null);
  return (
    <main className={styles.world}>
      <WorldCanvas activity={activity} reducedMotion={reducedMotion} maxDpr={BLOCKY_CANVAS.maxDpr} label={S.title}>
        <BlockyIsland
          islandId={DEV_ISLAND}
          activity={activity}
          reducedMotion={reducedMotion}
          reserve={reserve}
          plot={null}
          instantView={still}
          frozen={still}
          onRuntime={setRuntime}
        />
        <DevHooks runtime={runtime} onReserve={setReserve} />
      </WorldCanvas>
      <p className={styles.badge}>
        <strong>{S.demoLabel}</strong>
        <span className={styles.note}>{S.demoNote}</span>
      </p>
      {still ? null : <DevControls runtime={runtime} onReserve={setReserve} />}
    </main>
  );
}
