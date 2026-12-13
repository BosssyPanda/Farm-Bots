"use client";

import { useId, useRef, type CSSProperties, type KeyboardEvent, type ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import { SoundIcon, SunIcon } from "./icons";
import { KIT_COPY, TIME_OPTIONS, WEATHER_OPTIONS, type TimePreset, type WeatherPreset } from "./copy";
import styles from "./kit.module.css";

const s = styles;

interface SegmentOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

interface SegmentProps<T extends string> {
  readonly labelId: string;
  readonly options: readonly SegmentOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
}

const NEXT_KEYS = ["ArrowRight", "ArrowDown"];
const PREVIOUS_KEYS = ["ArrowLeft", "ArrowUp"];

function targetIndex(key: string, index: number, count: number): number | null {
  if (NEXT_KEYS.includes(key)) return (index + 1) % count;
  if (PREVIOUS_KEYS.includes(key)) return (index - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/** A radiogroup with a roving tab stop and a sliding thumb (the sample's createSegment). */
function Segment<T extends string>({ labelId, options, value, onChange }: SegmentProps<T>): ReactElement {
  const radios = useRef<(HTMLButtonElement | null)[]>([]);
  const index = Math.max(0, options.findIndex((option) => option.value === value));
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const next = targetIndex(event.key, index, options.length);
    if (next === null) return;
    event.preventDefault();
    const option = options[next];
    if (option !== undefined && next !== index) onChange(option.value);
    radios.current[next]?.focus();
  };
  return (
    <div className={s.seg} role="radiogroup" aria-labelledby={labelId} style={{ "--n": options.length, "--i": index } as CSSProperties} onKeyDown={onKeyDown}>
      <span className={s["seg-thumb"]} data-kit="seg-thumb" aria-hidden="true" />
      {options.map((option, k) => (
        <button
          key={option.value}
          ref={(node) => {
            radios.current[k] = node;
          }}
          type="button"
          role="radio"
          aria-checked={k === index}
          tabIndex={k === index ? 0 : -1}
          data-value={option.value}
          onClick={() => option.value !== value && onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export interface SkyPlateProps {
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly time: TimePreset;
  readonly onTime: (time: TimePreset) => void;
  readonly cycle: boolean;
  readonly onCycle: (on: boolean) => void;
  readonly weather: WeatherPreset;
  readonly onWeather: (weather: WeatherPreset) => void;
}

/** The sky steel plate and its panel: time of day, day cycle, weather. */
export function SkyPlate(props: SkyPlateProps): ReactElement {
  const { open, onToggle, time, onTime, cycle, onCycle, weather, onWeather } = props;
  const base = useId();
  const popId = `${base}-pop`;
  const timeId = `${base}-time`;
  const cycleId = `${base}-cycle`;
  const weatherId = `${base}-weather`;
  return (
    <div className={s.anchor}>
      <button type="button" className={cx(s.pill, s["pill-btn"])} aria-expanded={open} aria-controls={popId} onClick={onToggle} data-kit-part="sky">
        <SunIcon />
        <span>{KIT_COPY.skyButton}</span>
      </button>
      <div id={popId} className={cx(s.pop, s["pop-sky"], open && s["is-open"])} role="dialog" aria-label={KIT_COPY.skyDialog} inert={!open} data-kit-part="skyPanel">
        <div className={s.grp}>
          <span className={s["grp-label"]} id={timeId}>{KIT_COPY.timeLabel}</span>
          <Segment labelId={timeId} options={TIME_OPTIONS} value={time} onChange={onTime} />
        </div>
        <div className={cx(s.grp, s["grp-row"])}>
          <span className={s["grp-label"]} id={cycleId}>{KIT_COPY.cycleLabel}</span>
          <button type="button" className={s.toggle} role="switch" aria-checked={cycle} aria-labelledby={cycleId} onClick={() => onCycle(!cycle)}>
            <span className={s["toggle-track"]} aria-hidden="true"><span className={s["toggle-knob"]} /></span>
            <span className={s["toggle-text"]} aria-hidden="true">{cycle ? KIT_COPY.cycleOn : KIT_COPY.cycleOff}</span>
          </button>
        </div>
        <div className={s.grp}>
          <span className={s["grp-label"]} id={weatherId}>{KIT_COPY.weatherLabel}</span>
          <Segment labelId={weatherId} options={WEATHER_OPTIONS} value={weather} onChange={onWeather} />
        </div>
      </div>
    </div>
  );
}

export interface SoundPlateProps {
  readonly muted: boolean;
  readonly onToggle: () => void;
}

/** The sound steel plate (mute). */
export function SoundPlate({ muted, onToggle }: SoundPlateProps): ReactElement {
  return (
    <button
      type="button"
      className={cx(s.pill, s["pill-btn"], s["pill-round"])}
      aria-pressed={muted}
      aria-label={KIT_COPY.muteLabel}
      aria-keyshortcuts="M"
      title={muted ? KIT_COPY.unmuteTitle : KIT_COPY.muteTitle}
      onClick={onToggle}
      data-kit-part="sound"
    >
      <SoundIcon />
    </button>
  );
}
