"use client";
/** Toggle, SegmentedControl, Slider and Tabs: one live control each, then pinned states. */
import { useState, type ReactElement } from "react";
import { SegmentedControl, type SegmentOption } from "@/components/ui/SegmentedControl";
import { Slider } from "@/components/ui/Slider";
import { Tabs, type TabItem } from "@/components/ui/Tabs";
import { Toggle } from "@/components/ui/Toggle";
import type { ForceState } from "@/components/ui/usePressable";
import { PLAYBACK_SPEEDS } from "@/lib/sim/playbackController";
import { GALLERY_COPY } from "./copy";
import { GallerySection, StateMatrix, SubHeading } from "./Section";

const { sample, states } = GALLERY_COPY;
const PERCENT = 100;
const VOLUME_STEP = 5;

type SpeedValue = `${(typeof PLAYBACK_SPEEDS)[number]}`;
const SPEED_OPTIONS: readonly SegmentOption<SpeedValue>[] = PLAYBACK_SPEEDS.map((speed) => ({
  value: `${speed}` as SpeedValue,
  label: `${speed}×`,
}));

const TAB_ITEMS: readonly TabItem[] = sample.tabs.map((tab) => ({
  id: tab.id,
  label: tab.label,
  content: <p className="font-ui text-ui-md text-ink-dim">{tab.body}</p>,
}));

const PINNED: readonly { readonly column: string; readonly forceState?: ForceState; readonly disabled?: boolean }[] = [
  { column: states.hover, forceState: "hover" },
  { column: states.focus, forceState: "focus" },
  { column: states.pressed, forceState: "pressed" },
  { column: states.disabled, disabled: true },
];

function ignore(): void {
  // Pinned gallery samples show one state and do not change.
}

function LiveToggle({ initial }: { readonly initial: boolean }): ReactElement {
  const [checked, setChecked] = useState(initial);
  return <Toggle label={sample.toggle} checked={checked} onCheckedChange={setChecked} />;
}

function ToggleMatrix(): ReactElement {
  const rows = [false, true].map((checked) => ({
    label: checked ? states.on : states.off,
    cells: [
      <LiveToggle key="live" initial={checked} />,
      ...PINNED.map((pin) => (
        <Toggle key={pin.column} label={sample.toggle} checked={checked} onCheckedChange={ignore} {...pin} />
      )),
    ],
  }));
  return (
    <StateMatrix caption="Toggle: value by state" rowHeader="Value" columns={[states.default, ...PINNED.map((pin) => pin.column)]} rows={rows} />
  );
}

function SpeedRow(): ReactElement {
  const [speed, setSpeed] = useState<SpeedValue>("1");
  return (
    <div className="flex flex-wrap items-start gap-8">
      <SegmentedControl label={sample.speed} options={SPEED_OPTIONS} value={speed} onChange={setSpeed} />
      <SegmentedControl label={`${sample.speed}: ${states.hover}`} options={SPEED_OPTIONS} value="1" onChange={ignore} forceStates={{ "2": "hover" }} />
      <SegmentedControl label={`${sample.speed}: ${states.pressed}`} options={SPEED_OPTIONS} value="1" onChange={ignore} forceStates={{ "4": "pressed" }} />
      <SegmentedControl label={`${sample.speed}: ${states.focus}`} options={SPEED_OPTIONS} value="1" onChange={ignore} forceStates={{ "1": "focus" }} />
      <SegmentedControl label={`${sample.speed}: ${states.disabled}`} options={SPEED_OPTIONS} value="1" onChange={ignore} disabled />
    </div>
  );
}

function SliderRow(): ReactElement {
  const [volume, setVolume] = useState(60);
  const percent = (value: number): string => `${value}%`;
  return (
    <div className="grid grid-cols-5 gap-8">
      <Slider label={sample.volume} value={volume} onChange={setVolume} max={PERCENT} step={VOLUME_STEP} valueText={percent} />
      {PINNED.map((pin) => (
        <Slider key={pin.column} label={`${sample.volume}: ${pin.column}`} value={volume} onChange={ignore} max={PERCENT} step={VOLUME_STEP} valueText={percent} {...pin} />
      ))}
    </div>
  );
}

function TabsRow(): ReactElement {
  const [tab, setTab] = useState("goal");
  return (
    <div className="grid grid-cols-2 gap-10">
      <Tabs label={sample.tabsLabel} items={TAB_ITEMS} value={tab} onChange={setTab} />
      <Tabs label={`${sample.tabsLabel}: ${states.hover}, ${states.focus}`} items={TAB_ITEMS} value="goal" onChange={ignore} forceStates={{ goal: "focus", hints: "hover" }} />
    </div>
  );
}

export function InputsGallery(): ReactElement {
  return (
    <GallerySection index={6} id="inputs" title={GALLERY_COPY.sections.inputs}>
      <ToggleMatrix />
      <SubHeading>SegmentedControl</SubHeading>
      <SpeedRow />
      <SubHeading>Slider</SubHeading>
      <SliderRow />
      <SubHeading>Tabs</SubHeading>
      <TabsRow />
    </GallerySection>
  );
}
