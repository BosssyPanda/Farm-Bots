"use client";

import { useEffect, useMemo, useState, type CSSProperties, type ReactElement } from "react";
import type { DevEnvelope } from "@/app/dev/playback/envelopes";
import { ui } from "@/lib/design/tokens";
import { FarmModel, START_INDEX, viewAt, type FarmView } from "@/lib/sim/farmModel";
import { PLAYBACK_SPEEDS, type PlaybackSpeed } from "@/lib/sim/playbackController";
import { FREE_PLOT } from "@/lib/sim/types";
import {
  advancePlayback,
  attachPlayback,
  detachPlayback,
  pausePlayback,
  playPlayback,
  seekPlayback,
  selectFrameIndex,
  selectPlaying,
  selectSpeed,
  selectTarget,
  setPlaybackSpeed,
  skipPlaybackToEnd,
  stepPlayback,
  usePlaybackPage,
} from "@/lib/stores/playback";
import { FieldGrid } from "./FieldGrid";
import styles from "./PlaybackDevTool.module.css";
import { PLAYBACK_DEV_STRINGS as S, envelopeOptionText, speedText, storedFramesText } from "./strings";
import { useAnimationFrameLoop } from "./useAnimationFrameLoop";
import { WatchList } from "./WatchList";

/** One envelope's replay: `clock` is what the playback store moves, `display` follows the page's frame. */
interface DevReplay {
  readonly envelope: DevEnvelope;
  readonly clock: FarmModel;
  readonly display: FarmModel;
}

const THEME = {
  "--pb-bg": ui.bg,
  "--pb-surface": ui.surface,
  "--pb-surface-2": ui["surface-2"],
  "--pb-ink": ui.ink,
  "--pb-muted": ui.muted,
  "--pb-accent": ui.accent,
  "--pb-accent-ink": ui["accent-ink"],
  "--pb-err": ui["err-text"],
  "--pb-focus": ui.focus,
} as CSSProperties;

function createReplay(envelope: DevEnvelope): DevReplay {
  return {
    envelope,
    clock: new FarmModel(envelope.run.frames, FREE_PLOT),
    display: new FarmModel(envelope.run.frames, FREE_PLOT),
  };
}

function firstEnvelope(envelopes: ReadonlyArray<DevEnvelope>): DevEnvelope {
  const first = envelopes[0];
  if (first === undefined) throw new Error("the playback dev page needs at least one envelope");
  return first;
}

interface TransportProps {
  readonly index: number;
  readonly lastIndex: number;
  readonly playing: boolean;
  readonly enabled: boolean;
}

function Transport({ index, lastIndex, playing, enabled }: TransportProps): ReactElement {
  const atStart = index === START_INDEX;
  const atEnd = index === lastIndex;
  return (
    <div className={styles.transport} role="group" aria-label={S.controls}>
      <button type="button" className={styles.button} disabled={!enabled || atStart} onClick={() => stepPlayback(-1)}>
        {S.stepBack}
      </button>
      <button
        type="button"
        className={`${styles.button} ${styles.primary}`}
        disabled={!enabled}
        onClick={playing ? pausePlayback : playPlayback}
      >
        {playing ? S.pause : S.play}
      </button>
      <button type="button" className={styles.button} disabled={!enabled || atEnd} onClick={() => stepPlayback(1)}>
        {S.stepForward}
      </button>
      <button type="button" className={styles.button} disabled={!enabled || atEnd} onClick={skipPlaybackToEnd}>
        {S.skipToEnd}
      </button>
    </div>
  );
}

function SpeedPicker({ speed, enabled }: { readonly speed: PlaybackSpeed; readonly enabled: boolean }): ReactElement {
  return (
    <fieldset className={styles.speeds} disabled={!enabled}>
      <legend className={styles.label}>{S.speed}</legend>
      {PLAYBACK_SPEEDS.map((choice) => (
        <label key={choice} className={styles.speed}>
          <input
            type="radio"
            name="playback-speed"
            checked={choice === speed}
            onChange={() => setPlaybackSpeed(choice)}
          />
          {speedText(choice)}
        </label>
      ))}
    </fieldset>
  );
}

function StatePanel({ view, envelope }: { readonly view: FarmView; readonly envelope: DevEnvelope }): ReactElement {
  const { run } = envelope;
  const stored = storedFramesText(run.frames.length, run.frameCount);
  return (
    <dl className={styles.facts}>
      <dt>{S.frameIndex}</dt>
      <dd>{view.index === START_INDEX ? S.startState : `${view.index} / ${run.frames.length - 1}`}</dd>
      <dt>{S.tick}</dt>
      <dd>{view.tick}</dd>
      <dt>{S.drone}</dt>
      <dd>{`${view.drone.x}, ${view.drone.y}`}</dd>
      <dt>{S.action}</dt>
      <dd>{view.action ?? S.noAction}</dd>
      <dt>{S.status}</dt>
      <dd>{envelope.status}</dd>
      <dt>{S.stored}</dt>
      <dd>{run.framesTruncated ? `${stored} (${S.truncated})` : stored}</dd>
      {run.runtimeError === null ? null : (
        <>
          <dt>{S.runtimeError}</dt>
          <dd className={styles.error}>{`${run.runtimeError.type}: ${run.runtimeError.message}`}</dd>
        </>
      )}
    </dl>
  );
}

/** /dev/playback: replays handoff envelopes 1-5 through FarmModel and the playback store, DOM only. */
export function PlaybackDevTool({ envelopes }: { readonly envelopes: ReadonlyArray<DevEnvelope> }): ReactElement {
  const [replay, setReplay] = useState(() => createReplay(firstEnvelope(envelopes)));
  const attached = usePlaybackPage(selectTarget) === replay.clock;
  const frameIndex = usePlaybackPage(selectFrameIndex);
  const playing = usePlaybackPage(selectPlaying);
  const speed = usePlaybackPage(selectSpeed);
  const shownIndex = attached ? frameIndex : START_INDEX;
  const lastIndex = replay.clock.frameCount - 1;
  const view = useMemo(() => viewAt(replay.display, shownIndex), [replay, shownIndex]);

  useEffect(() => {
    attachPlayback(replay.clock);
    return () => detachPlayback();
  }, [replay]);
  useAnimationFrameLoop(attached && playing, advancePlayback);

  const chooseEnvelope = (name: string): void => {
    const next = envelopes.find((envelope) => envelope.name === name);
    if (next === undefined) throw new Error(`no envelope is named ${name}`);
    setReplay(createReplay(next));
  };

  return (
    <main className={styles.root} style={THEME}>
      <header className={styles.header}>
        <h1 className={styles.title}>{S.title}</h1>
        <p className={styles.fixture}>{S.fixtureLabel}</p>
        <p className={styles.muted}>{S.intro}</p>
      </header>
      <section className={styles.controls} aria-label={S.controls}>
        <label className={styles.fieldLabel}>
          <span className={styles.label}>{S.envelope}</span>
          <select
            className={styles.select}
            value={replay.envelope.name}
            onChange={(event) => chooseEnvelope(event.currentTarget.value)}
          >
            {envelopes.map((envelope) => (
              <option key={envelope.name} value={envelope.name}>
                {envelopeOptionText(envelope.name, envelope.status, envelope.run.frames.length)}
              </option>
            ))}
          </select>
        </label>
        <Transport index={shownIndex} lastIndex={lastIndex} playing={attached && playing} enabled={attached} />
        <label className={styles.scrub}>
          <span className={styles.label}>{S.frame}</span>
          <input
            type="range"
            className={styles.range}
            min={START_INDEX}
            max={lastIndex}
            step={1}
            value={shownIndex}
            disabled={!attached}
            onChange={(event) => seekPlayback(Number(event.currentTarget.value))}
          />
        </label>
        <SpeedPicker speed={speed} enabled={attached} />
      </section>
      <section className={styles.state} aria-label={S.state}>
        <StatePanel view={view} envelope={replay.envelope} />
        <div className={styles.panel}>
          <h2 className={styles.label}>{S.watches}</h2>
          <WatchList watches={view.watches} />
        </div>
        <FieldGrid view={view} plot={FREE_PLOT} />
      </section>
    </main>
  );
}
