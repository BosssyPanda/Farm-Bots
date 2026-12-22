"use client";
/**
 * The settings that work today, wired straight to the settings store: motion
 * (System / Reduce / Full), text size (100-150 %, applied by the AppShell), mute
 * and the four bus volumes. Every change applies at once and is saved in this
 * browser; when the saved value cannot be read, one line says the next change
 * will replace it.
 */
import type { ReactElement } from "react";
import { PressableLink } from "@/components/ui/PressableLink";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { Panel } from "@/components/ui/Panel";
import { SegmentedControl, type SegmentOption } from "@/components/ui/SegmentedControl";
import { Slider } from "@/components/ui/Slider";
import { Toggle } from "@/components/ui/Toggle";
import { SETTINGS_COPY, percentText } from "@/app/settings/copy";
import { selectMusicOn, setMusicOn, useMusicStore } from "@/lib/stores/music";
import {
  AUDIO_BUSES,
  MOTION_OVERRIDES,
  TEXT_SCALES,
  selectMotionOverride,
  selectMuted,
  selectPrefsStatus,
  selectTextScale,
  selectVolumes,
  setBusVolume,
  setMotionOverride,
  setMuted,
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

function MotionSetting(): ReactElement {
  const motion = useSettingsStore(selectMotionOverride);
  return (
    <Panel title={SETTINGS_COPY.motion.label}>
      <div className="flex flex-col gap-3">
        <SegmentedControl label={SETTINGS_COPY.motion.label} options={MOTION_OPTIONS} value={motion} onChange={setMotionOverride} />
        <p className="font-ui text-ui-sm text-ink-dim">{SETTINGS_COPY.motion.hint}</p>
      </div>
    </Panel>
  );
}

function TextSizeSetting(): ReactElement {
  const textScale = useSettingsStore(selectTextScale);
  return (
    <Panel title={SETTINGS_COPY.textSize}>
      <Slider
        label={SETTINGS_COPY.textSize}
        value={textScale}
        onChange={setTextScale}
        min={TEXT_SCALES[0]}
        max={TEXT_SCALES[TEXT_SCALES.length - 1]}
        step={TEXT_STEP_PERCENT}
        valueText={percentText}
      />
    </Panel>
  );
}

function BusVolume({ bus, volume }: { readonly bus: AudioBusName; readonly volume: number }): ReactElement {
  return (
    <Slider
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
    <Panel title={SETTINGS_COPY.sound}>
      <div className="flex flex-col gap-5">
        <Toggle label={SETTINGS_COPY.mute} checked={muted} onCheckedChange={setMuted} />
        <Toggle label={SETTINGS_COPY.music} checked={musicOn} onCheckedChange={setMusicOn} />
        {AUDIO_BUSES.map((bus) => (
          <BusVolume key={bus} bus={bus} volume={volumes[bus]} />
        ))}
      </div>
    </Panel>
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
    <p role="status" className="font-ui text-ui-md text-ink-dim">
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
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-8 py-10">
      {backTo !== null && (
        <div>
          <PressableLink href={`/island/${backTo}`} variant="primary" data-settings-back="">
            {SETTINGS_COPY.backToGame}
          </PressableLink>
        </div>
      )}
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-display-lg text-ink">{SETTINGS_COPY.heading}</h1>
        <SavedNote />
      </div>
      <MotionSetting />
      <TextSizeSetting />
      <SoundSettings />
    </div>
  );
}
