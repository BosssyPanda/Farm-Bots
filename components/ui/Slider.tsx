"use client";
/**
 * A horizontal slider. The knob carries role="slider"; arrows step, PageUp and
 * PageDown jump ten steps, Home and End go to the ends. Pointer: press anywhere
 * on the rail to jump there and drag (pointer capture); the press plays the click
 * and sinks the knob's shadow, hover lights its glow. The knob follows the value
 * directly and is never animated, so a drag stays under the pointer; under
 * reduced motion only the glow and shadow fades remain, as everywhere.
 */
import { motion } from "motion/react";
import { useId, useRef, type KeyboardEvent, type PointerEvent, type ReactElement, type Ref } from "react";
import { cx } from "@/lib/ui/cx";
import { glowVariants, sunkVariants, type FaceState } from "@/lib/ui/feel";
import { checkRange, fractionOf, keyValue, snapValue, type SliderRange } from "./sliderMath";
import { usePressable, type ForceState } from "./usePressable";

const PERCENT = 100;
const PRIMARY_BUTTON = 0;
/** Track 32 px tall: the 6 px rail sits at 13 px, the 20 px knob at 6 px. */
const RAIL = "absolute inset-x-0 top-[13px] h-1.5 rounded-pill";
const KNOB =
  "absolute top-1.5 size-5 -translate-x-1/2 rounded-pill " +
  "focus-visible:z-10 focus-visible:focus-ring data-[force-state=focus]:z-10 data-[force-state=focus]:focus-ring";
const OVERLAY = "pointer-events-none absolute inset-0 rounded-pill opacity-0";

export interface SliderProps {
  readonly label: string;
  readonly value: number;
  readonly onChange: (value: number) => void;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly disabled?: boolean;
  /** The spoken and shown value, e.g. "60 percent". Defaults to the number. */
  readonly valueText?: (value: number) => string;
  readonly forceState?: ForceState;
  readonly className?: string;
}

interface KnobProps {
  readonly value: number;
  readonly range: SliderRange;
  readonly labelId: string;
  readonly text: string;
  readonly disabled: boolean;
  readonly forceState?: ForceState;
  readonly state: FaceState;
  readonly knobRef: Ref<HTMLSpanElement>;
  readonly onChange: (value: number) => void;
}

function Knob({ value, range, labelId, text, disabled, forceState, state, knobRef, onChange }: KnobProps): ReactElement {
  const handleKeyDown = (event: KeyboardEvent<HTMLSpanElement>): void => {
    const next = disabled ? null : keyValue(event.key, value, range);
    if (next === null) return;
    event.preventDefault();
    if (next !== value) onChange(next);
  };
  return (
    <span
      ref={knobRef}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-labelledby={labelId}
      aria-valuemin={range.min}
      aria-valuemax={range.max}
      aria-valuenow={value}
      aria-valuetext={text}
      aria-orientation="horizontal"
      aria-disabled={disabled || undefined}
      data-force-state={forceState}
      className={cx(KNOB, disabled ? "bg-muted" : "bg-ink shadow-raised")}
      style={{ left: `${fractionOf(value, range) * PERCENT}%` }}
      onKeyDown={handleKeyDown}
    >
      {!disabled && <motion.span className={cx(OVERLAY, "shadow-glow")} variants={glowVariants} initial={false} animate={state} />}
      {!disabled && <motion.span className={cx(OVERLAY, "shadow-sunk")} variants={sunkVariants} initial={false} animate={state} />}
    </span>
  );
}

export function Slider(props: SliderProps): ReactElement {
  const { label, value, onChange, min = 0, max = 100, step = 1, disabled = false, forceState, className } = props;
  const range: SliderRange = { min, max, step };
  checkRange(range, value);
  const text = (props.valueText ?? String)(value);
  const labelId = useId();
  const knob = useRef<HTMLSpanElement>(null);
  const { state, handlers } = usePressable<HTMLDivElement>(disabled, forceState);
  const setFromPointer = (event: PointerEvent<HTMLDivElement>): void => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width > 0) onChange(snapValue(min + ((event.clientX - rect.left) / rect.width) * (max - min), range));
  };
  const handlePointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    handlers.onPointerDown(event);
    if (disabled || event.button !== PRIMARY_BUTTON) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    knob.current?.focus();
    setFromPointer(event);
  };
  const tone = disabled ? "text-muted" : "text-ink-dim";
  return (
    <div className={cx("flex flex-col gap-1", className)}>
      <div className="flex items-baseline justify-between gap-4">
        <span id={labelId} className={cx("font-ui text-ui-md", tone)}>{label}</span>
        <span aria-hidden="true" className={cx("font-code text-code-sm tabular-nums", disabled ? "text-muted" : "text-ink")}>{text}</span>
      </div>
      <div
        data-state={state}
        className={cx("relative h-8 touch-none select-none", disabled ? "cursor-not-allowed" : "cursor-pointer")}
        onPointerEnter={handlers.onPointerEnter}
        onPointerLeave={handlers.onPointerLeave}
        onPointerUp={handlers.onPointerUp}
        onPointerCancel={handlers.onPointerCancel}
        onPointerDown={handlePointerDown}
        onPointerMove={(event) => {
          if (!disabled && event.currentTarget.hasPointerCapture?.(event.pointerId)) setFromPointer(event);
        }}
      >
        <span aria-hidden="true" className={cx(RAIL, "bg-surface-3 shadow-sunk")} />
        <span
          aria-hidden="true"
          className={cx(RAIL, "origin-left", disabled ? "bg-muted" : "bg-accent")}
          style={{ transform: `scaleX(${fractionOf(value, range)})` }}
        />
        <Knob {...{ value, range, labelId, text, disabled, forceState, state, onChange }} knobRef={knob} />
      </div>
    </div>
  );
}
