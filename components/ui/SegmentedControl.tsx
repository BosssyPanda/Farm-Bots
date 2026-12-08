"use client";
/**
 * A single-choice control (role="radiogroup"), e.g. replay speed 0.5x to 8x.
 * One tab stop: the selected option. Arrows move the selection and focus and
 * wrap; Home and End jump. The selected pill slides between options with a
 * shared-layout spring; options glow on hover and click when pressed, but never
 * lift, because they sit inside a sunk well.
 *
 * Reduced motion: the pill jumps (Motion's reducedMotion "always" skips layout
 * animation); glow and sunk shadow still fade.
 */
import { motion } from "motion/react";
import { useId, useRef, type KeyboardEvent, type ReactElement } from "react";
import { Icon } from "@/components/icons/Icon";
import type { IconName } from "@/components/icons/paths";
import { cx } from "@/lib/ui/cx";
import { SPRING_BACK, glowVariants, sunkVariants } from "@/lib/ui/feel";
import { rovingTarget } from "./rovingKeys";
import { usePressable, type ForceState } from "./usePressable";

const GROUP = "inline-flex items-center gap-1 rounded-md bg-surface p-1 shadow-sunk";
const SEGMENT =
  "relative inline-flex h-8 min-w-11 items-center justify-center rounded-sm px-3 font-ui text-ui-sm font-semibold " +
  "text-ink-dim tabular-nums data-[checked=true]:text-ink data-[state=hover]:text-ink " +
  "focus-visible:z-10 focus-visible:focus-ring data-[force-state=focus]:z-10 data-[force-state=focus]:focus-ring " +
  "disabled:cursor-not-allowed disabled:text-muted";
const PILL = "absolute inset-0 rounded-sm bg-surface-3 shadow-raised";
const BAR = "absolute inset-x-2.5 bottom-0.5 h-0.5 rounded-pill bg-accent";
const OVERLAY = "pointer-events-none absolute inset-0 rounded-sm opacity-0";
const ICON_PX = 16;

export interface SegmentOption<V extends string> {
  readonly value: V;
  readonly label: string;
  readonly icon?: IconName;
}

export interface SegmentedControlProps<V extends string> {
  /** Names the group for assistive tech. */
  readonly label: string;
  readonly options: readonly SegmentOption<V>[];
  readonly value: V;
  readonly onChange: (value: V) => void;
  readonly disabled?: boolean;
  /** Pins hover, pressed or focus on chosen options for the /dev/ui gallery. */
  readonly forceStates?: Readonly<Partial<Record<V, ForceState>>>;
  readonly className?: string;
}

interface SegmentProps<V extends string> {
  readonly option: SegmentOption<V>;
  readonly checked: boolean;
  readonly disabled: boolean;
  readonly forceState?: ForceState;
  readonly pillId: string;
  readonly onSelect: (value: V) => void;
  readonly buttonRef: (node: HTMLButtonElement | null) => void;
}

function Segment<V extends string>(props: SegmentProps<V>): ReactElement {
  const { option, checked, disabled, forceState, pillId, onSelect, buttonRef } = props;
  const { state, handlers } = usePressable<HTMLButtonElement>(disabled, forceState);
  return (
    <button
      {...handlers}
      ref={buttonRef}
      type="button"
      role="radio"
      aria-checked={checked}
      tabIndex={checked ? 0 : -1}
      disabled={disabled}
      data-state={state}
      data-checked={checked}
      data-force-state={forceState}
      className={SEGMENT}
      onClick={() => onSelect(option.value)}
    >
      {checked && (
        <motion.span layoutId={pillId} aria-hidden="true" className={PILL} transition={SPRING_BACK}>
          <span className={BAR} />
        </motion.span>
      )}
      <motion.span aria-hidden="true" className={cx(OVERLAY, "shadow-glow")} variants={glowVariants} initial={false} animate={state} />
      <motion.span aria-hidden="true" className={cx(OVERLAY, "shadow-sunk")} variants={sunkVariants} initial={false} animate={state} />
      <span className="relative inline-flex items-center gap-1.5">
        {option.icon && <Icon name={option.icon} size={ICON_PX} />}
        {option.label}
      </span>
    </button>
  );
}

export function SegmentedControl<V extends string>(props: SegmentedControlProps<V>): ReactElement {
  const { label, options, value, onChange, disabled = false, forceStates, className } = props;
  const pillId = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = options.findIndex((option) => option.value === value);
  if (selected < 0) throw new Error(`SegmentedControl "${label}": value "${value}" is not one of the options`);
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const target = disabled ? null : rovingTarget(event.key, selected, options.length);
    if (target === null) return;
    event.preventDefault();
    onChange(options[target].value);
    buttons.current[target]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} aria-disabled={disabled || undefined} className={cx(GROUP, className)} onKeyDown={handleKeyDown}>
      {options.map((option, index) => (
        <Segment
          key={option.value}
          option={option}
          checked={index === selected}
          disabled={disabled}
          forceState={forceStates?.[option.value]}
          pillId={pillId}
          onSelect={onChange}
          buttonRef={(node) => {
            buttons.current[index] = node;
          }}
        />
      ))}
    </div>
  );
}
