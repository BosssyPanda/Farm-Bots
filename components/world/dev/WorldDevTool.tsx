"use client";

import { useEffect, useId, useState, type CSSProperties, type ReactElement } from "react";
import type { DevEnvelope } from "@/app/dev/playback/envelopes";
import type { RendererStats } from "@/components/world/scene/canvasProbes";
import { LazyHomeFarmScene } from "@/components/world/scene/LazyHomeFarmScene";
import type { ToneMappingMode } from "@/components/world/scene/WorldCanvas";
import { WORLD_STRINGS as S, pinnedTileText } from "@/components/world/worldStrings";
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
import { createDevReplay, findEnvelope, firstEnvelope } from "./devReplay";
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

/**
 * /dev/world: the Home Farm scene, edge to edge beside a DOM HUD column, replaying handoff envelopes 1-5.
 * The HUD is a column, not an overlay, so it never hides the field's west tiles (tile (0, 0), Bossy's start).
 */
export function WorldDevTool({ envelopes }: { readonly envelopes: ReadonlyArray<DevEnvelope> }): ReactElement {
  const [replay, setReplay] = useState(() => createDevReplay(firstEnvelope(envelopes)));
  const [toneMapping, setToneMapping] = useState<ToneMappingMode>("agx");
  const [stats, setStats] = useState<RendererStats | null>(null);
  const attached = usePlaybackPage(selectTarget) === replay.clock;
  const clockPlaying = usePlaybackPage(selectPlaying);
  const playing = attached && clockPlaying;

  useEffect(() => {
    attachPlayback(replay.clock);
    return () => detachPlayback();
  }, [replay]);
  useAnimationFrameLoop(playing, advancePlayback);

  return (
    <main className={styles.root} style={THEME}>
      <aside className={styles.hud} aria-label={S.hud}>
        <h1 className={styles.title}>{S.devTitle}</h1>
        <p className={styles.fixture}>{S.fixtureLabel}</p>
        <label className={styles.field}>
          <span className={styles.label}>{S.envelope}</span>
          <select
            className={styles.select}
            value={replay.envelope.name}
            onChange={(event) => setReplay(createDevReplay(findEnvelope(envelopes, event.currentTarget.value)))}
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
        <ToneMappingPicker mode={toneMapping} onChange={setToneMapping} />
        <p className={styles.note}>{S.placeholderBossy}</p>
        <PinnedList />
        <RendererReadout stats={stats} />
      </aside>
      <div className={styles.stage}>
        <LazyHomeFarmScene clock={replay.clock} display={replay.display} toneMapping={toneMapping} onRendererStats={setStats} />
      </div>
    </main>
  );
}
