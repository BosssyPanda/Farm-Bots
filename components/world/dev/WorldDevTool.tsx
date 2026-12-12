"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useId, useState, type CSSProperties, type ReactElement } from "react";
import type { DevEnvelope } from "@/app/dev/playback/envelopes";
import type { WorldDevFixtures } from "@/app/dev/world/devFixtures";
import { LazyIslandScene } from "@/components/world/islands/LazyIslandScene";
import { getIsland, isIslandId, listIslands, type IslandId } from "@/components/world/islands/registry";
import { LazyWorldMapScene } from "@/components/world/map/LazyWorldMapScene";
import type { RendererStats } from "@/components/world/scene/canvasProbes";
import type { ToneMappingMode } from "@/components/world/scene/WorldCanvas";
import { WORLD_STRINGS as S, pinnedTileText, suggestedText, unknownViewText } from "@/components/world/worldStrings";
import { ui } from "@/lib/design/tokens";
import {
  advancePlayback,
  attachPlayback,
  detachPlayback,
  pausePlayback,
  playPlayback,
  selectPlaying,
  selectTarget,
  usePlaybackPage,
} from "@/lib/stores/playback";
import { selectPinned, useSelectionStore } from "@/lib/stores/selection";
import { createDevReplay, findEnvelope, firstEnvelope, type DevReplay } from "./devReplay";
import { ISLAND_PARAM, MAP_VIEW, devViewValue, parseDevView, type DevView } from "./devView";
import { envelopeOptionText } from "./strings";
import { useAnimationFrameLoop } from "./useAnimationFrameLoop";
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

/** Writes `?island=` in place; Next.js keeps useSearchParams in step with history.replaceState. */
function showView(value: string): void {
  window.history.replaceState(null, "", `${window.location.pathname}?${ISLAND_PARAM}=${encodeURIComponent(value)}`);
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

function EnvelopeControls({ envelopes, replay, onReplay }: {
  readonly envelopes: ReadonlyArray<DevEnvelope>;
  readonly replay: DevReplay;
  readonly onReplay: (replay: DevReplay) => void;
}): ReactElement {
  const target = usePlaybackPage(selectTarget);
  const clockPlaying = usePlaybackPage(selectPlaying);
  const attached = target === replay.clock;
  const playing = attached && clockPlaying;
  return (
    <>
      <p className={styles.fixture}>{S.fixtureLabel}</p>
      <label className={styles.field}>
        <span className={styles.label}>{S.envelope}</span>
        <select
          className={styles.select}
          value={replay.envelope.name}
          onChange={(event) => onReplay(createDevReplay(findEnvelope(envelopes, event.currentTarget.value)))}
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
    </>
  );
}

interface StageProps {
  readonly view: DevView;
  readonly replay: DevReplay;
  readonly toneMapping: ToneMappingMode;
  readonly highlighted: IslandId | null;
  readonly suggested: IslandId | null;
  readonly onStats: (stats: RendererStats) => void;
}

/** The scene for the view, keyed so each island mounts fresh; an unknown view shows why nothing is drawn. */
function Stage({ view, replay, toneMapping, highlighted, suggested, onStats }: StageProps): ReactElement {
  if (view.kind === "unknown") {
    return (
      <p role="alert" className={styles.note}>
        {unknownViewText(view.value)}
      </p>
    );
  }
  if (view.kind === "map") {
    return <LazyWorldMapScene highlighted={highlighted} suggested={suggested} onRendererStats={onStats} />;
  }
  return (
    <LazyIslandScene
      key={view.id}
      islandId={view.id}
      clock={replay.clock}
      display={replay.display}
      toneMapping={toneMapping}
      onRendererStats={onStats}
    />
  );
}

interface WorldDevToolProps {
  readonly envelopes: ReadonlyArray<DevEnvelope>;
  readonly fixtures: WorldDevFixtures;
}

/**
 * /dev/world: any island (`?island=<id>`) or the World Map (`?island=map`), edge to edge beside a DOM HUD
 * column, replaying handoff envelopes 1-5 on whichever island is shown. The HUD is a column, not an overlay,
 * so it never hides the field's west tiles (tile (0, 0), Bossy's start).
 */
export function WorldDevTool({ envelopes, fixtures }: WorldDevToolProps): ReactElement {
  const view = parseDevView(useSearchParams().get(ISLAND_PARAM));
  const [replay, setReplay] = useState(() => createDevReplay(firstEnvelope(envelopes)));
  const [toneMapping, setToneMapping] = useState<ToneMappingMode>("agx");
  const [highlighted, setHighlighted] = useState<IslandId | null>(null);
  const [stats, setStats] = useState<RendererStats | null>(null);
  const target = usePlaybackPage(selectTarget);
  const clockPlaying = usePlaybackPage(selectPlaying);
  const playing = target === replay.clock && clockPlaying;
  const onIsland = view.kind === "island";

  useEffect(() => {
    attachPlayback(replay.clock);
    return () => detachPlayback();
  }, [replay]);
  // The map has no field to replay onto; leaving playback running would keep it drawing at 60 fps.
  useEffect(() => {
    if (!onIsland) pausePlayback();
  }, [onIsland]);
  useAnimationFrameLoop(playing, advancePlayback);

  return (
    <main className={styles.root} style={THEME}>
      <aside className={styles.hud} aria-label={S.hud}>
        <h1 className={styles.title}>{S.devTitle}</h1>
        <p className={styles.fixture}>{fixtures.catalogLabel}</p>
        <ViewPicker view={view} />
        {onIsland ? (
          <>
            <EnvelopeControls envelopes={envelopes} replay={replay} onReplay={setReplay} />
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
        <Stage view={view} replay={replay} toneMapping={toneMapping} highlighted={highlighted} suggested={fixtures.suggested} onStats={setStats} />
      </div>
    </main>
  );
}
