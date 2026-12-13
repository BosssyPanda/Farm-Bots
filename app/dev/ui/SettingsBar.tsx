"use client";
/** Live motion override and click-sound switch, wired to the settings store, for checking reduced motion and mute. */
import type { ReactElement } from "react";
import { SegmentedControl, type SegmentOption } from "@/components/ui/SegmentedControl";
import { Toggle } from "@/components/ui/Toggle";
import {
  MOTION_OVERRIDES,
  selectMotionOverride,
  selectMuted,
  setMotionOverride,
  setMuted,
  useSettingsStore,
  type MotionOverride,
} from "@/lib/stores/settings";
import { GALLERY_COPY } from "./copy";

const { settings } = GALLERY_COPY;
const MOTION_OPTIONS: readonly SegmentOption<MotionOverride>[] = MOTION_OVERRIDES.map((value) => ({
  value,
  label: settings.motionOptions[value],
}));

export function SettingsBar(): ReactElement {
  const motion = useSettingsStore(selectMotionOverride);
  const muted = useSettingsStore(selectMuted);
  return (
    <div className="flex flex-wrap items-center gap-8 rounded-lg bg-surface px-5 py-3 shadow-panel">
      <div className="flex items-center gap-3">
        <span className="font-ui text-ui-sm font-semibold text-ink-dim">{settings.motion}</span>
        <SegmentedControl label={settings.motion} options={MOTION_OPTIONS} value={motion} onChange={setMotionOverride} />
      </div>
      <Toggle label={settings.sound} checked={!muted} onCheckedChange={(on) => setMuted(!on)} />
    </div>
  );
}
