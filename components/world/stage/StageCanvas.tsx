"use client";

import { Suspense, useEffect, useMemo, useState, type HTMLAttributes, type ReactElement, type ReactNode } from "react";
import type { RunPhase } from "@/components/world/bossy/prep";
import { PinNote } from "@/components/world/cursor/PinNote";
import { TileTooltip } from "@/components/world/cursor/TileTooltip";
import { FieldBoard } from "@/components/world/fallback/FieldBoard";
import { useWebGL } from "@/components/world/fallback/webgl";
import { islandReplayOf, type IslandReplay } from "@/components/world/islands/islandReplay";
import { getIsland, type IslandId } from "@/components/world/islands/registry";
import { useIslandView, type IslandViewState } from "@/components/world/islands/useIslandView";
import { MapSky } from "@/components/world/map/MapSky";
import { useFarmStage } from "@/lib/stores/farmStage";
import { useMapView } from "@/lib/stores/mapView";
import { markStep } from "./loadingHub";
import { usePlainStage } from "@/lib/stores/plainStage";
import { installStoreHands } from "@/components/world/mapfly/mapHands";
import { useRunReplay } from "@/components/world/run/useRunReplay";
import styles from "@/components/world/scene/scene.module.css";
import { createSceneActivity, type SceneActivity } from "@/components/world/scene/sceneBridge";
import { FrameHold } from "@/components/world/scene/SceneReveal";
import { SCENE_THEME } from "@/components/world/scene/sceneTheme";
import { useReducedMotion } from "@/components/world/scene/useReducedMotion";
import { WorldCanvas } from "@/components/world/scene/WorldCanvas";
import { WORLD_STRINGS as S, islandSceneLabel } from "@/components/world/worldStrings";
import type { ReplayRun } from "@/lib/sim/types";
import type { WrongTile } from "@/lib/runner/contract";
import type { AskedTile, CameraRequest } from "@/lib/stores/cockpit";
import type { SkyValues } from "@/lib/stores/sky";
import type { WorldInsets } from "./insets";
import { useBlockyMaxDpr } from "@/components/world/host/useBlockyQuality";
import { fieldKey, type StartField } from "@/lib/sim/startField";
import { LazyBlockyContents, LazyIslandContents, LazyMapContents } from "./lazyContents";
import {
  useStageAskedTiles,
  useStageCameraRequest,
  useStageFieldPlot,
  useStageFieldView,
  useStageMapHighlight,
  useStageReplay,
  useStageReplyPassed,
  useStageRunPhase,
  useStageSky,
  useStageSuggestedNext,
  useStageWorldInsets,
  useStageWrongTiles,
} from "./stageInputs";
import { runIslandOf, stageRunFor } from "./stageRun";
import type { IslandLook, PlainKind, StageShown } from "./stageView";

/**
 * What the paper of a plain page covers, in CSS px (plain.module.css): the settings sheet is 640 px wide with a 44 px margin,
 * the closed island's clipboard 470 px with 56 px of padding, and the signs take the top 76 px. The island is framed in the rest.
 */
const PLAIN_INSETS: Readonly<Record<Exclude<PlainKind, "shop">, WorldInsets>> = Object.freeze({
  settings: { top: 76, right: 684, bottom: 0, left: 0 },
  closed: { top: 76, right: 526, bottom: 0, left: 0 },
});

export interface StageCanvasProps {
  readonly view: StageShown;
}

interface StageState {
  readonly islandId: IslandId | null;
  /** The island stands beside the paper of a plain page: nothing to touch, nothing to replay. */
  readonly plain: PlainKind | null;
  readonly look: IslandLook | null;
  /** The World Map screen: the running island the map stands on (null until the map has opened) is drawn, with the flights. */
  readonly mapLive: boolean;
  readonly mapAt: IslandId | null;
  readonly activity: SceneActivity;
  readonly reducedMotion: boolean;
  /** Null until the WebGL probe has run. */
  readonly webgl: boolean | null;
  readonly insets: WorldInsets;
  readonly highlighted: IslandId | null;
  readonly suggested: IslandId | null;
  readonly runPhase: RunPhase;
  /** The latest reply passed: the block island's win moment at its replay's end. */
  readonly passed: boolean;
  /** The reply is a method challenge's (run.call set): a drone island moves nothing for it. */
  readonly callReply: boolean;
  /** The reply's run (start frame and visible call), for islands that show a method's arrays. */
  readonly reply: ReplayRun | null;
  /** The kit's latest Tour or Reset view request, for the block island's rig. */
  readonly cameraRequest: CameraRequest | null;
  /** A lesson step or challenge is open: the block island's camera holds the field close-up. */
  readonly fieldView: boolean;
  /** The open lesson step's field (its tiles), or null: the block island with a lesson strip stands it. */
  readonly lesson: StartField | null;
  /** The open lesson step has a field of its own (the lesson strip stands one on an island without a farm field). */
  readonly lessonField: boolean;
  /** The tiles the open question names and the tiles the last failed run got wrong (the field looks, host/fieldLooks.ts). */
  readonly askedTiles: ReadonlyArray<AskedTile> | null;
  readonly wrongTiles: ReadonlyArray<WrongTile> | null;
  /** The kit's Sky popover values, for the block island's light. */
  readonly sky: SkyValues;
  readonly replay: IslandReplay;
  readonly island: IslandViewState;
  readonly mapReady: boolean;
  readonly onMapReady: (ready: boolean) => void;
}

/**
 * The stage's inputs and replay. The reply replays only on its own island (stageRun.ts), and it autoplays
 * once that island is drawn, never unseen while the scene is still being set up. Without WebGL no island ever comes: the run
 * plays on the 2D board at once, because RIGHT, the XP and the results wait for its end.
 */
function useStageState(view: StageShown): StageState {
  const islandId = view.kind === "island" ? view.id : null;
  const look = view.kind === "island" ? view.look : null;
  const plain = view.kind === "island" ? (view.plain ?? null) : null;
  const mapLive = view.kind === "map" && view.live === true;
  const mapAt = useMapView((state) => state.at);
  const [activity] = useState(createSceneActivity);
  const [mapReady, setMapReady] = useState(false);
  const stageReplay = useStageReplay();
  const island = useIslandView(islandId);
  const onFarm = useFarmStage((state) => state.port !== null);
  const stageRun = stageRunFor(runIslandOf(islandId, plain, onFarm), stageReplay);
  const fieldView = useStageFieldView();
  const fieldPlot = useStageFieldPlot();
  const askedTiles = useStageAskedTiles();
  const wrongTiles = useStageWrongTiles();
  // With no run on the stage, the open step's or challenge's own field is what the island tills, with the crops that stand there, from the first frame.
  const emptyPlot = stageRun.run === null && fieldView ? fieldPlot : null;
  const replayKey = emptyPlot === null ? stageRun.key : `${stageRun.key}:${fieldKey(emptyPlot)}`;
  const webgl = useWebGL(false);
  const run = useRunReplay(stageRun.run, replayKey, stageRun.autoplay && (island.ready || webgl === false), emptyPlot);
  const replay = useMemo(() => islandReplayOf(run.clock, run.display), [run]);
  const reducedMotion = useReducedMotion();
  const storeInsets = useStageWorldInsets();
  // The shop sets its own insets (the clipboard beside the island, none while a thing is being placed).
  const insets = plain === null || plain === "shop" ? storeInsets : PLAIN_INSETS[plain];
  const highlighted = useStageMapHighlight();
  const suggested = useStageSuggestedNext();
  const runPhase = useStageRunPhase();
  const passed = useStageReplyPassed();
  const cameraRequest = useStageCameraRequest();
  const sky = useStageSky();
  const callReply = (stageRun.run?.call ?? null) !== null;
  return { islandId, plain, look, mapLive, mapAt, activity, reducedMotion, webgl, insets, highlighted, suggested, runPhase, passed, callReply, reply: stageRun.run, cameraRequest, fieldView, lesson: fieldView ? fieldPlot : null, lessonField: fieldPlot !== null, askedTiles, wrongTiles, sky, replay, island, mapReady, onMapReady: setMapReady };
}

/** The area the docked panels leave visible; the 2D board and the pin note sit inside it. */
function VisibleArea({ insets, children }: { readonly insets: WorldInsets; readonly children: ReactNode }): ReactElement {
  return (
    <div className={styles.visibleArea} style={{ top: insets.top, right: insets.right, bottom: insets.bottom, left: insets.left }}>
      {children}
    </div>
  );
}

/** The island in its approved block look: the kit's right-hand reserve frames it as in the sample. */
function BlockyContents({ stage, islandId }: { readonly stage: StageState; readonly islandId: IslandId }): ReactElement {
  // No key: the same running world serves the map and the island's page, and a flight hands it on to the next island.
  return (
    <LazyBlockyContents
      islandId={islandId}
      mapAware
      mapView={stage.mapLive}
      activity={stage.activity}
      reducedMotion={stage.reducedMotion}
      reserve={stage.insets.right}
      reserveTop={stage.insets.top}
      reserveBottom={stage.insets.bottom}
      reserveLeft={stage.insets.left}
      plot={stage.replay.field.plot}
      clock={stage.replay.clock}
      replyPassed={stage.passed}
      callReply={stage.callReply}
      reply={stage.reply}
      cameraRequest={stage.cameraRequest}
      fieldView={stage.fieldView}
      lesson={stage.lesson}
      lessonField={stage.lessonField}
      askedTiles={stage.askedTiles}
      wrongTiles={stage.wrongTiles}
      sky={stage.sky}
      onReady={stage.island.onReady}
    />
  );
}

/** Inside the canvas: the view's contents, each loaded on first use; frames hold while that code loads. */
function StageContents({ stage }: { readonly stage: StageState }): ReactElement {
  const { islandId, activity, reducedMotion, insets } = stage;
  const blockyId = islandId !== null ? (stage.look === "blocky" ? islandId : null) : stage.mapLive ? stage.mapAt : null;
  if (blockyId !== null) {
    return (
      <Suspense fallback={<FrameHold activity={activity} />}>
        <BlockyContents stage={stage} islandId={blockyId} />
      </Suspense>
    );
  }
  if (stage.mapLive) return <FrameHold activity={activity} />;
  return (
    <Suspense fallback={<FrameHold activity={activity} />}>
      {islandId === null ? (
        <LazyMapContents
          highlighted={stage.highlighted}
          suggested={stage.suggested}
          activity={activity}
          reducedMotion={reducedMotion}
          insets={insets}
          onPlaced={stage.onMapReady}
        />
      ) : (
        <LazyIslandContents
          key={islandId}
          islandId={islandId}
          replay={stage.replay}
          activity={activity}
          bridge={stage.island.bridge}
          reducedMotion={reducedMotion}
          runPhase={stage.runPhase}
          insets={insets}
          pin={stage.island.pin}
          onReady={stage.island.onReady}
        />
      )}
    </Suspense>
  );
}

type RegionProps = HTMLAttributes<HTMLDivElement> & { readonly "data-island"?: IslandId; readonly "data-highlighted"?: string };

/**
 * The root's role and state: an island with WebGL is a focusable application (sceneKeys.ts); the map, and an
 * island drawn as the 2D board, are pictures (their canvas or board carries the image role and name).
 */
function regionProps(stage: StageState, label: string): RegionProps {
  const { islandId, webgl, island } = stage;
  if (stage.plain !== null) return { "aria-hidden": true, "data-island": islandId ?? undefined };
  if (islandId === null) return { "aria-busy": webgl !== false && !stage.mapReady, "data-highlighted": stage.highlighted ?? "" };
  if (webgl === false) return { "aria-busy": false, "data-island": islandId };
  return {
    role: "application",
    tabIndex: 0,
    "aria-label": label,
    "aria-busy": !island.ready,
    "data-island": islandId,
    onKeyDown: (event) => island.onKeyDown(event, stage.replay.field),
  };
}

/**
 * The stage's one canvas (brief-world-w4 step 0): it stays mounted while the view moves between the map
 * and the islands, and only its contents change. The camera centres the scene in the area the docked panels
 * leave (insets.ts). Without WebGL, or while the context is lost, the island shows the 2D board and the map
 * its sky.
 */
export function StageCanvas({ view }: StageCanvasProps): ReactElement {
  const stage = useStageState(view);
  const blockyMaxDpr = useBlockyMaxDpr();
  const visiting = view.kind === "island" ? view.id : null;
  useEffect(() => installStoreHands(), []);
  // The map opens on the island the player was last on (lib/stores/mapView.ts).
  useEffect(() => {
    if (visiting !== null) useMapView.getState().visit(visiting);
  }, [visiting]);
  const { islandId, webgl, replay, insets, plain } = stage;
  // The 3D context exists (the probe said yes): a real step of the island's loading page.
  useEffect(() => {
    if (webgl === true) markStep("canvas");
  }, [webgl]);
  // The running stage says it has drawn (two frames after the island is built, so it is on screen), on the map and the islands too:
  // a plain page that opens over a stage already running never shows its still picture (WorldHost reads this for the plain pages only).
  const drawnPlain = stage.island.ready;
  useEffect(() => {
    if (!drawnPlain) return undefined;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => usePlainStage.getState().setReady(true));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
      usePlainStage.getState().setReady(false);
    };
  }, [drawnPlain]);
  const label = islandId === null ? S.mapLabel : islandSceneLabel(getIsland(islandId).name);
  const fallback =
    plain !== null ? null : islandId === null ? (
      <MapSky />
    ) : (
      <VisibleArea insets={insets}>
        <FieldBoard display={replay.display} clock={replay.clock} label={label} />
      </VisibleArea>
    );
  return (
    <div className={styles.stageRoot} style={SCENE_THEME} data-stage-view={view.kind} {...regionProps(stage, label)}>
      {webgl === true ? (
        <WorldCanvas
          activity={stage.activity}
          reducedMotion={stage.reducedMotion}
          maxDpr={stage.look === "blocky" || stage.mapLive ? blockyMaxDpr : undefined}
          label={islandId === null ? label : undefined}
          whenLost={fallback}
        >
          <StageContents stage={stage} />
        </WorldCanvas>
      ) : null}
      {webgl === false ? fallback : null}
      {islandId === null || plain !== null ? null : (
        <>
          <TileTooltip display={replay.display} clock={replay.clock} plot={replay.field.plot} />
          <VisibleArea insets={insets}>
            <PinNote refused={stage.island.refused} />
          </VisibleArea>
        </>
      )}
    </div>
  );
}
