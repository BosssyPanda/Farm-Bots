"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactElement } from "react";
import { useBlockyMaxDpr } from "@/components/world/host/useBlockyQuality";
import { BlockyIsland } from "@/components/world/host/BlockyIsland";
import type { BlockyRuntime } from "@/components/world/host/blockyRuntime";
import { createSceneActivity, type SceneActivity } from "@/components/world/scene/sceneBridge";
import { useReducedMotion } from "@/components/world/scene/useReducedMotion";
import { WorldCanvas } from "@/components/world/scene/WorldCanvas";
import styles from "./blockyDev.module.css";
import { blockySceneOf } from "@/components/world/islands/blockyScenes";
import { createBlockyDevHooks, KIT_RESERVE, type DevRunHooks } from "./blockyDevHooks";
import { BLOCKY_DEV_STRINGS as S } from "./blockyDevStrings";
import { atEnd, createDevRunPlayer, type DevRunFixture, type DevRunPlayer } from "./devRunPlayer";

const DEFAULT_ISLAND = "home-farm";
const FIRST_FRAME_MS_CAP = 250;

interface DevProps {
  readonly activity: SceneActivity;
  readonly runtime: BlockyRuntime | null;
  readonly onReserve: (px: number) => void;
  readonly runs: DevRunHooks;
}

/** Inside the canvas: puts the picture handle on `window.__blocky` while the island runs. */
function DevHooks({ activity, runtime, onReserve, runs }: DevProps): null {
  const invalidate = useThree((state) => state.invalidate);
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  useEffect(() => {
    if (runtime === null) return undefined;
    window.__blocky = createBlockyDevHooks(runtime, onReserve, invalidate, runs, gl, scene, camera, activity);
    return () => {
      window.__blocky = undefined;
    };
  }, [activity, runtime, onReserve, invalidate, runs, gl, scene, camera]);
  return null;
}

/** Inside the canvas: advances a captured run's playback by the frame's elapsed time, and keeps frames coming while it plays. */
function RunPlayback({ player }: { readonly player: DevRunPlayer | null }): null {
  const invalidate = useThree((state) => state.invalidate);
  useFrame((_, delta) => {
    if (player === null || !player.controller.playing) return;
    player.controller.advance(Math.min(delta * 1000, FIRST_FRAME_MS_CAP));
    invalidate();
  });
  return null;
}

/** Run folds the kit as the clipboard does (the player's choice wins in the game; here it simply folds). */
function DevControls({ runtime, onReserve, fixtures, onPlay }: Omit<DevProps, "activity"> & { readonly fixtures: ReadonlyArray<DevRunFixture>; readonly onPlay: (id: string) => void }): ReactElement {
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
      {fixtures.map((fixture) => (
        <button key={fixture.id} type="button" disabled={runtime === null} onClick={() => onPlay(fixture.id)}>
          {fixture.id}
        </button>
      ))}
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
export function BlockyDevWorld({ runs = [] }: { readonly runs?: ReadonlyArray<DevRunFixture> }): ReactElement {
  const params = useSearchParams();
  const still = params.get("still") === "1";
  /** `?ui=0` shows the island alone, for clean pictures (the sample's own switch). */
  const labels = params.get("ui") !== "0";
  const islandId = params.get("island") ?? DEFAULT_ISLAND;
  blockySceneOf(islandId);
  const fixtures = islandId === "market-town" ? runs : [];
  const [player, setPlayer] = useState<DevRunPlayer | null>(null);
  const playerRef = useRef<DevRunPlayer | null>(null);
  const [hooks] = useState<DevRunHooks>(() => ({
    play(id) {
      const fixture = fixtures.find((candidate) => candidate.id === id);
      if (fixture === undefined) throw new Error(`no captured run is named ${id}`);
      const next = createDevRunPlayer(fixture);
      next.controller.play();
      playerRef.current = next;
      setPlayer(next);
    },
    seek(index) {
      const current = playerRef.current;
      if (current === null) throw new Error("no run is playing");
      current.controller.pause();
      current.controller.seek(index);
      setPlayer({ ...current });
    },
    state() {
      const current = playerRef.current;
      return current === null ? null : { id: current.fixture.id, index: current.clock.index, frameCount: current.clock.frameCount, playing: current.controller.playing };
    },
  }));
  const [activity] = useState(createSceneActivity);
  const reducedMotion = useReducedMotion();
  const [reserve, setReserve] = useState<number>(KIT_RESERVE.open);
  const [runtime, setRuntime] = useState<BlockyRuntime | null>(null);
  const maxDpr = useBlockyMaxDpr();
  return (
    <main className={styles.world}>
      <WorldCanvas activity={activity} reducedMotion={reducedMotion} maxDpr={maxDpr} label={S.title}>
        <BlockyIsland
          islandId={islandId}
          activity={activity}
          reducedMotion={reducedMotion}
          reserve={reserve}
          plot={null}
          instantView={still}
          frozen={still}
          onRuntime={setRuntime}
          clock={player === null ? null : player.clock}
          reply={player === null ? null : player.fixture.run}
          replyPassed={player !== null && player.fixture.passed && atEnd(player)}
          callReply={player !== null && (player.fixture.run.call ?? null) !== null}
        />
        <RunPlayback player={player} />
        <DevHooks activity={activity} runtime={runtime} onReserve={setReserve} runs={hooks} />
      </WorldCanvas>
      {labels ? (
        <p className={styles.badge}>
          <strong>{S.demoLabel}</strong>
          <span className={styles.note}>{S.demoNote}</span>
        </p>
      ) : null}
      {fixtures.length === 0 || !labels ? null : (
        <p className={styles.runsLabel}>
          <strong>{S.runsLabel}</strong>
          <span className={styles.note}>{S.runsNote}</span>
        </p>
      )}
      {still || !labels ? null : <DevControls runtime={runtime} onReserve={setReserve} runs={hooks} fixtures={fixtures} onPlay={hooks.play} />}
    </main>
  );
}
