"use client";
/**
 * The settings that work today, wired straight to the settings store: motion
 * (System / Reduce / Full), text size (100-150 %, applied by the AppShell), mute
 * the four bus volumes and the single-key shortcuts switch. Every change applies at once and is saved in this
 * browser; when the saved value cannot be read, one line says the next change
 * will replace it.
 */
import { useId, type ReactElement, type ReactNode } from "react";
import Link from "next/link";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import styles from "@/components/screens/plain/plain.module.css";
import { DailySettings } from "./DailySettings";
import { SaveFileSection } from "./SaveFileSection";
import { PlankSegmented, PlankSlider, PlankSwitch, type SegmentOption } from "./PlankControls";
import { SETTINGS_COPY, percentText } from "@/app/settings/copy";
import { selectMusicOn, setMusicOn, useMusicStore } from "@/lib/stores/music";
import {
  AUDIO_BUSES,
  MOTION_OVERRIDES,
  TEXT_SCALES,
  selectMotionOverride,
  selectMuted,
  selectPrefsStatus,
  selectSingleKeys,
  selectTextScale,
  selectVolumes,
  setBusVolume,
  setMotionOverride,
  setMuted,
  setSingleKeys,
  setTextScale,
  useSettingsStore,
  type AudioBusName,
  type MotionOverride,
  type PrefsStatus,
} from "@/lib/stores/settings";

const PERCENT = 100;
const VOLUME_STEP_PERCENT = 5;
const TEXT_STEP_PERCENT = TEXT_SCALES[1] - TEXT_SCALES[0];
const MOTION_OPTIONS: readonly SegmentOption<MotionOverride>[] = MOTION_OVERRIDES.map((value) => ({
  value,
  label: SETTINGS_COPY.motion.options[value],
}));

/** One titled group on the paper (a named region, as the Panel was). */
function Group({ title, children }: { readonly title: string; readonly children: ReactNode }): ReactElement {
  const id = useId();
  return (
    <section aria-labelledby={id} className={styles.group}>
      <h2 id={id} className={styles.h2}>
        {title}
      </h2>
      {children}
    </section>
  );
}

function MotionSetting(): ReactElement {
  const motion = useSettingsStore(selectMotionOverride);
  return (
    <Group title={SETTINGS_COPY.motion.label}>
      <PlankSegmented label={SETTINGS_COPY.motion.label} options={MOTION_OPTIONS} value={motion} onChange={setMotionOverride} />
      <p className={styles.note}>{SETTINGS_COPY.motion.hint}</p>
    </Group>
  );
}

function TextSizeSetting(): ReactElement {
  const textScale = useSettingsStore(selectTextScale);
  return (
    <Group title={SETTINGS_COPY.textSize}>
      <PlankSlider
        label={SETTINGS_COPY.textSize}
        value={textScale}
        onChange={setTextScale}
        min={TEXT_SCALES[0]}
        max={TEXT_SCALES[TEXT_SCALES.length - 1]}
        step={TEXT_STEP_PERCENT}
        valueText={percentText}
      />
    </Group>
  );
}

function BusVolume({ bus, volume }: { readonly bus: AudioBusName; readonly volume: number }): ReactElement {
  return (
    <PlankSlider
      label={SETTINGS_COPY.buses[bus]}
      value={Math.round(volume * PERCENT)}
      onChange={(percent) => setBusVolume(bus, percent / PERCENT)}
      min={0}
      max={PERCENT}
      step={VOLUME_STEP_PERCENT}
      valueText={percentText}
    />
  );
}

function SoundSettings(): ReactElement {
  const muted = useSettingsStore(selectMuted);
  const volumes = useSettingsStore(selectVolumes);
  const musicOn = useMusicStore(selectMusicOn);
  return (
    <Group title={SETTINGS_COPY.sound}>
      <PlankSwitch label={SETTINGS_COPY.mute} checked={muted} onCheckedChange={setMuted} />
      <PlankSwitch label={SETTINGS_COPY.music} checked={musicOn} onCheckedChange={setMusicOn} />
      {AUDIO_BUSES.map((bus) => (
        <BusVolume key={bus} bus={bus} volume={volumes[bus]} />
      ))}
    </Group>
  );
}

function SingleKeysSetting(): ReactElement {
  const singleKeys = useSettingsStore(selectSingleKeys);
  return (
    <Group title={SETTINGS_COPY.singleKeys}>
      <PlankSwitch label={SETTINGS_COPY.singleKeys} checked={singleKeys} onCheckedChange={setSingleKeys} />
    </Group>
  );
}

/** What the status line says for each prefsStatus. */
const SAVED_NOTES: Readonly<Record<PrefsStatus, string>> = {
  stored: SETTINGS_COPY.savedNote,
  default: SETTINGS_COPY.savedNote,
  unreadable: SETTINGS_COPY.unreadableNote,
  unavailable: SETTINGS_COPY.unavailableNote,
};

/** A status region, so a save that fails mid-visit is announced, not only shown. */
function SavedNote(): ReactElement {
  const status = useSettingsStore(selectPrefsStatus);
  return (
    <p role="status" className={styles.note}>
      {SAVED_NOTES[status]}
    </p>
  );
}

export interface SettingsFormProps {
  /** The island the player came from (the Menu's Settings line, ?island=): a button returns there. null: no button. */
  readonly backTo?: IslandId | null;
}

export function SettingsForm({ backTo = null }: SettingsFormProps): ReactElement {
  return (
    <div className={`${styles.board} ${styles.settings}`}>
      <div className={styles.sheet}>
        {backTo !== null && (
          <div>
            <Link href={`/island/${backTo}`} className={`${styles.btn} ${styles.primary}`} data-settings-back="">
              {SETTINGS_COPY.backToGame}
            </Link>
          </div>
        )}
        <div>
          <h1 className={styles.h1}>{SETTINGS_COPY.heading}</h1>
          <SavedNote />
        </div>
        <MotionSetting />
        <TextSizeSetting />
        <SoundSettings />
        <SingleKeysSetting />
        <DailySettings />
        <SaveFileSection />
      </div>
    </div>
  );
}
