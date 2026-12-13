"use client";

import { useSearchParams } from "next/navigation";
import { useId, useMemo, useState, type CSSProperties, type ReactElement } from "react";
import type { DevEnvelope } from "@/app/dev/playback/envelopes";
import type { WorldDevFixtures } from "@/app/dev/world/devFixtures";
import { LazyIslandScene } from "@/components/world/islands/LazyIslandScene";
import { getIsland, isIslandId, listIslands, type IslandId } from "@/components/world/islands/registry";
import { LazyWorldMapScene } from "@/components/world/map/LazyWorldMapScene";
import type { RendererStats } from "@/components/world/scene/canvasProbes";
import { useRunReplay, type RunReplay } from "@/components/world/run/useRunReplay";
import type { ToneMappingMode } from "@/components/world/scene/WorldCanvas";
import { WORLD_STRINGS as S, frameReadoutText, pinnedTileText, suggestedText, unknownViewText } from "@/components/world/worldStrings";
import { ui } from "@/lib/design/tokens";
import { START_INDEX, type FarmModel } from "@/lib/sim/farmModel";
import { FREE_PLOT_START, type ReplayRun } from "@/lib/sim/types";
import { pausePlayback, playPlayback, selectFrameIndex, selectPlaying, selectTarget, usePlaybackPage } from "@/lib/stores/playback";
import { selectPinned, useSelectionStore } from "@/lib/stores/selection";
import { findEnvelope, firstEnvelope } from "./devReplay";
import { ISLAND_PARAM, MAP_VIEW, NO_WEBGL_PARAM, devViewValue, parseDevView, type DevView } from "./devView";
import { envelopeOptionText } from "./strings";
import styles from "./WorldDevTool.module.css";

const THEME = {
  "--wd-bg": ui.bg,
  "--wd-surface": ui.surface,
  "--wd-surface-2": ui["surface-2"],
  "--wd-ink": ui.ink,
  "--wd-muted": ui.muted,
  "--wd-accent": ui.accent,
  "--wd-accent-ink": ui["accent-ink"],
  "--wd-focus": ui.focus,
} as CSSProperties;

const TONE_MAPPINGS: ReadonlyArray<{ readonly mode: ToneMappingMode; readonly label: string }> = [
  { mode: "agx", label: S.agx },
  { mode: "neutral", label: S.neutral },
];

function ToneMappingPicker({ mode, onChange }: { readonly mode: ToneMappingMode; readonly onChange: (mode: ToneMappingMode) => void }): ReactElement {
  return (
    <fieldset className={styles.choices}>
      <legend className={styles.label}>{S.toneMapping}</legend>
      {TONE_MAPPINGS.map((choice) => (
        <label key={choice.mode} className={styles.choice}>
          <input type="radio" name="tone-mapping" checked={choice.mode === mode} onChange={() => onChange(choice.mode)} />
          {choice.label}
        </label>
      ))}
    </fieldset>
  );
}

function PinnedList(): ReactElement {
  const pinned = useSelectionStore(selectPinned);
  const headingId = useId();
  return (
    <section className={styles.field}>
      <h2 id={headingId} className={styles.label}>
        {S.pinned}
      </h2>
      {pinned.length === 0 ? (
        <p className={styles.note}>{S.noPins}</p>
      ) : (
        <ul className={styles.list} aria-labelledby={headingId}>
          {pinned.map((tile) => (
            <li key={`${tile.x},${tile.y}`}>{pinnedTileText(tile.x, tile.y)}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RendererReadout({ stats }: { readonly stats: RendererStats | null }): ReactElement {
  return (
    <section className={styles.field}>
      <h2 className={styles.label}>{S.renderer}</h2>
      <dl className={styles.facts}>
        <dt>{S.drawCalls}</dt>
        <dd>{stats === null ? S.notDrawn : stats.drawCalls}</dd>
        <dt>{S.triangles}</dt>
        <dd>{stats === null ? S.notDrawn : stats.triangles.toLocaleString("en-US")}</dd>
      </dl>
    </section>
  );
}

const NO_HIGHLIGHT = "";

/** Writes `?island=` in place, keeping the other parameters; Next.js keeps useSearchParams in step with history.replaceState. */
function showView(value: string): void {
  const params = new URLSearchParams(window.location.search);
  params.set(ISLAND_PARAM, value);
  window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
}

function ViewPicker({ view }: { readonly view: DevView }): ReactElement {
  const value = view.kind === "unknown" ? NO_HIGHLIGHT : devViewValue(view);
  return (
    <label className={styles.field}>
      <span className={styles.label}>{S.view}</span>
      <select className={styles.select} value={value} onChange={(event) => showView(event.currentTarget.value)}>
        {view.kind === "unknown" ? <option value={NO_HIGHLIGHT} disabled /> : null}
        {listIslands().map((island) => (
          <option key={island.id} value={island.id}>
            {island.name}
          </option>
        ))}
        <option value={MAP_VIEW}>{S.mapOption}</option>
      </select>
    </label>
  );
}

function HighlightPicker({ highlighted, onChange }: { readonly highlighted: IslandId | null; readonly onChange: (id: IslandId | null) => void }): ReactElement {
  const choose = (value: string): void => onChange(isIslandId(value) ? value : null);
  return (
    <label className={styles.field}>
      <span className={styles.label}>{S.highlight}</span>
      <select className={styles.select} value={highlighted ?? NO_HIGHLIGHT} onChange={(event) => choose(event.currentTarget.value)}>
        <option value={NO_HIGHLIGHT}>{S.noHighlight}</option>
        {listIslands().map((island) => (
          <option key={island.id} value={island.id}>
            {island.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Frames shown so far out of the run's stored frames; the e2e reads the index from data-frame-index. */
function FrameReadout({ clock }: { readonly clock: FarmModel }): ReactElement {
  const attached = usePlaybackPage(selectTarget) === clock;
  const pageIndex = usePlaybackPage(selectFrameIndex);
  const index = attached ? pageIndex : START_INDEX;
  return (
    <p className={styles.note} data-frame-index={index} data-frame-count={clock.frameCount}>
      {frameReadoutText(index + 1, clock.frameCount)}
    </p>
  );
}

function EnvelopeControls({ envelopes, envelope, clock, onEnvelope }: {
  readonly envelopes: ReadonlyArray<DevEnvelope>;
  readonly envelope: DevEnvelope;
  readonly clock: FarmModel;
  readonly onEnvelope: (envelope: DevEnvelope) => void;
}): ReactElement {
  const target = usePlaybackPage(selectTarget);
  const clockPlaying = usePlaybackPage(selectPlaying);
  const attached = target === clock;
  const playing = attached && clockPlaying;
  return (
    <>
      <p className={styles.fixture}>{S.fixtureLabel}</p>
      <label className={styles.field}>
        <span className={styles.label}>{S.envelope}</span>
        <select
          className={styles.select}
          value={envelope.name}
          onChange={(event) => onEnvelope(findEnvelope(envelopes, event.currentTarget.value))}
        >
          {envelopes.map((envelope) => (
            <option key={envelope.name} value={envelope.name}>
              {envelopeOptionText(envelope.name, envelope.status, envelope.run.frames.length)}
            </option>
          ))}
        </select>
      </label>
      <button type="button" className={styles.button} disabled={!attached} onClick={playing ? pausePlayback : playPlayback}>
        {playing ? S.pause : S.play}
      </button>
      <FrameReadout clock={clock} />
    </>
  );
}

interface StageProps {
  readonly view: DevView;
  readonly replay: RunReplay;
  readonly toneMapping: ToneMappingMode;
  readonly highlighted: IslandId | null;
  readonly suggested: IslandId | null;
  readonly onStats: (stats: RendererStats) => void;
  /** `?nowebgl=1`: draw the 2D board (islands) or the sky (map) as if WebGL were off. */
  readonly noWebGL: boolean;
}

/** The scene for the view, keyed so each island mounts fresh; an unknown view shows why nothing is drawn. */
function Stage({ view, replay, toneMapping, highlighted, suggested, onStats, noWebGL }: StageProps): ReactElement {
  if (view.kind === "unknown") {
    return (
      <p role="alert" className={styles.note}>
        {unknownViewText(view.value)}
      </p>
    );
  }
  if (view.kind === "map") {
    return <LazyWorldMapScene highlighted={highlighted} suggested={suggested} onRendererStats={onStats} forceNoWebGL={noWebGL} />;
  }
  return (
    <LazyIslandScene
      key={view.id}
      islandId={view.id}
      clock={replay.clock}
      display={replay.display}
      toneMapping={toneMapping}
      onRendererStats={onStats}
      forceNoWebGL={noWebGL}
    />
  );
}

/** The replay key while no island shows: envelope names ("1-ok-mix", …) never look like it. */
const NO_ISLAND_KEY = "dev:no-island";

/** An envelope's run from the free-plot start: handoff 1 runs all ran on the free plot. */
function envelopeRun(envelope: DevEnvelope): ReplayRun {
  return { ...envelope.run, start: FREE_PLOT_START };
}

interface WorldDevToolProps {
  readonly envelopes: ReadonlyArray<DevEnvelope>;
  readonly fixtures: WorldDevFixtures;
}

/**
 * /dev/world: any island (`?island=<id>`) or the World Map (`?island=map`), edge to edge beside a DOM HUD
 * column, replaying handoff envelopes 1-5 on whichever island is shown (useRunReplay). The HUD is a column,
 * not an overlay, so it never hides the field's west tiles (tile (0, 0), Bossy's start). `?nowebgl=1` shows
 * the 2D fallbacks.
 */
export function WorldDevTool({ envelopes, fixtures }: WorldDevToolProps): ReactElement {
  const params = useSearchParams();
  const view = parseDevView(params.get(ISLAND_PARAM));
  const noWebGL = params.get(NO_WEBGL_PARAM) === "1";
  const [envelope, setEnvelope] = useState(() => firstEnvelope(envelopes));
  const [toneMapping, setToneMapping] = useState<ToneMappingMode>("agx");
  const [highlighted, setHighlighted] = useState<IslandId | null>(null);
  const [stats, setStats] = useState<RendererStats | null>(null);
  const onIsland = view.kind === "island";
  const run = useMemo(() => envelopeRun(envelope), [envelope]);
  // The map has no field: it gets the empty replay, so the envelope's clock stops and nothing draws at 60 fps.
  const replay = useRunReplay(onIsland ? run : null, onIsland ? envelope.name : NO_ISLAND_KEY, false);

  return (
    <main className={styles.root} style={THEME}>
      <aside className={styles.hud} aria-label={S.hud}>
        <h1 className={styles.title}>{S.devTitle}</h1>
        <p className={styles.fixture}>{fixtures.catalogLabel}</p>
        <ViewPicker view={view} />
        {noWebGL ? <p className={styles.note}>{S.noWebGL}</p> : null}
        {onIsland ? (
          <>
            <EnvelopeControls envelopes={envelopes} envelope={envelope} clock={replay.clock} onEnvelope={setEnvelope} />
            <ToneMappingPicker mode={toneMapping} onChange={setToneMapping} />
            <p className={styles.note}>{S.placeholderBossy}</p>
            <PinnedList />
          </>
        ) : null}
        {view.kind === "map" ? (
          <>
            <p className={styles.fixture}>{fixtures.progressLabel}</p>
            <p className={styles.note}>{suggestedText(fixtures.suggested === null ? S.noHighlight : getIsland(fixtures.suggested).name)}</p>
            <HighlightPicker highlighted={highlighted} onChange={setHighlighted} />
          </>
        ) : null}
        <RendererReadout stats={stats} />
      </aside>
      <div className={styles.stage}>
        <Stage
          view={view}
          replay={replay}
          toneMapping={toneMapping}
          highlighted={highlighted}
          suggested={fixtures.suggested}
          onStats={setStats}
          noWebGL={noWebGL}
        />
      </div>
    </main>
  );
}
