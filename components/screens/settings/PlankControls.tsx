"use client";
/**
 * The settings screen's controls in the plain pages' look (plank switches and sliders, set into the paper). The
 * roles, keys and values are the design system's (Toggle, Slider, SegmentedControl): the switch is role="switch",
 * the slider knob is role="slider" (arrows step, PageUp and PageDown jump ten steps, Home and End go to the ends,
 * a press on the rail jumps there and drags), the segments are a radio group with one tab stop and arrows that
 * wrap. Static: nothing moves.
 */
import { useId, useRef, type KeyboardEvent, type PointerEvent, type ReactElement } from "react";
import { rovingTarget } from "@/components/ui/rovingKeys";
import { checkRange, fractionOf, keyValue, snapValue, type SliderRange } from "@/components/ui/sliderMath";
import styles from "@/components/screens/plain/plain.module.css";

export interface SegmentOption<V extends string> {
  readonly value: V;
  readonly label: string;
}

export function PlankSegmented<V extends string>({ label, options, value, onChange, columns }: {
  readonly label: string;
  /** How many segments stand in a row (3 by default); more than 3 options give 4 or 8 columns. */
  readonly columns?: number;
  readonly options: readonly SegmentOption<V>[];
  readonly value: V;
  readonly onChange: (value: V) => void;
}): ReactElement {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = options.findIndex((option) => option.value === value);
  if (selected < 0) throw new Error(`PlankSegmented "${label}": value "${value}" is not one of the options`);
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const target = rovingTarget(event.key, selected, options.length);
    if (target === null) return;
    event.preventDefault();
    onChange(options[target].value);
    buttons.current[target]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className={styles.seg} onKeyDown={handleKeyDown} style={columns === undefined ? undefined : { gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
      {options.map((option, index) => (
        <button
          key={option.value}
          ref={(node) => {
            buttons.current[index] = node;
          }}
          type="button"
          role="radio"
          aria-checked={index === selected}
          tabIndex={index === selected ? 0 : -1}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function PlankSwitch({ label, checked, onCheckedChange }: {
  readonly label: string;
  readonly checked: boolean;
  readonly onCheckedChange: (checked: boolean) => void;
}): ReactElement {
  return (
    <div className={styles.row}>
      <span className={styles.lab} aria-hidden="true">
        {label}
      </span>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} className={`${styles.switch} ${checked ? styles.switchOn : ""}`} onClick={() => onCheckedChange(!checked)}>
        <i className={styles.switchFill} />
        <i className={styles.switchKnob} />
      </button>
    </div>
  );
}

const PRIMARY_BUTTON = 0;

export function PlankSlider({ label, value, onChange, min, max, step, valueText }: {
  readonly label: string;
  readonly value: number;
  readonly onChange: (value: number) => void;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly valueText: (value: number) => string;
}): ReactElement {
  const range: SliderRange = { min, max, step };
  checkRange(range, value);
  const labelId = useId();
  const knob = useRef<HTMLSpanElement>(null);
  const text = valueText(value);
  const fraction = fractionOf(value, range);
  const at = `calc(13px + (100% - 26px) * ${fraction})`;
  const setFromPointer = (event: PointerEvent<HTMLDivElement>): void => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const f = Math.min(1, Math.max(0, (event.clientX - rect.left - 13) / (rect.width - 26)));
    onChange(snapValue(min + f * (max - min), range));
  };
  return (
    <div className={styles.slider}>
      <div className={styles.sliderTop}>
        <span id={labelId} className={styles.lab}>
          {label}
        </span>
        <span aria-hidden="true" className={styles.val}>
          {text}
        </span>
      </div>
      <div
        className={styles.hit}
        onPointerDown={(event) => {
          if (event.button !== PRIMARY_BUTTON) return;
          event.currentTarget.setPointerCapture?.(event.pointerId);
          knob.current?.focus();
          setFromPointer(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture?.(event.pointerId)) setFromPointer(event);
        }}
      >
        <span aria-hidden="true" className={styles.rail}>
          <i style={{ width: at }} />
        </span>
        <span
          ref={knob}
          role="slider"
          tabIndex={0}
          aria-labelledby={labelId}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          aria-valuetext={text}
          aria-orientation="horizontal"
          className={styles.knob}
          style={{ left: at }}
          onKeyDown={(event) => {
            const next = keyValue(event.key, value, range);
            if (next === null) return;
            event.preventDefault();
            if (next !== value) onChange(next);
          }}
        />
      </div>
    </div>
  );
}
