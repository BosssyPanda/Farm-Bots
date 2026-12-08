"use client";
/**
 * An on/off switch (role="switch"). The thumb springs across the track in the
 * ruled 150 ms; pressing plays the click and sinks the thumb's shadow; hover
 * lights the track's warm glow. Reduced motion: the thumb jumps (DsRoot sets
 * Motion's reducedMotion to "always"), the glow and shadow still fade.
 */
import { motion } from "motion/react";
import type { ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import { SPRING_BACK, glowVariants, sunkVariants } from "@/lib/ui/feel";
import { usePressable, type ForceState } from "./usePressable";

/** Track 44 px, thumb 20 px, 2 px inset each side. */
const THUMB_TRAVEL_PX = 20;

const ROOT =
  "relative inline-flex min-h-8 items-center gap-3 rounded-md px-1 font-ui text-ui-md text-ink-dim " +
  "data-[state=hover]:text-ink focus-visible:z-10 focus-visible:focus-ring " +
  "data-[force-state=focus]:z-10 data-[force-state=focus]:focus-ring disabled:cursor-not-allowed disabled:text-muted";
const TRACK = "relative inline-flex h-6 w-11 shrink-0 rounded-pill transition-colors duration-150";
const THUMB = "absolute top-0.5 left-0.5 size-5 rounded-pill";
const OVERLAY = "pointer-events-none absolute inset-0 rounded-pill opacity-0";

function trackLook(checked: boolean, disabled: boolean): string {
  if (disabled) return checked ? "bg-accent-lip" : "bg-surface-2";
  return checked ? "bg-accent" : "bg-surface-3 shadow-sunk";
}

export interface ToggleProps {
  readonly label: string;
  readonly checked: boolean;
  readonly onCheckedChange: (checked: boolean) => void;
  readonly disabled?: boolean;
  /** Keeps the label for assistive tech but hides it on screen. */
  readonly hideLabel?: boolean;
  readonly forceState?: ForceState;
  readonly className?: string;
}

export function Toggle(props: ToggleProps): ReactElement {
  const { label, checked, onCheckedChange, disabled = false, hideLabel = false, forceState, className } = props;
  const { state, handlers } = usePressable<HTMLButtonElement>(disabled, forceState);
  return (
    <button
      {...handlers}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      data-state={state}
      data-checked={checked}
      data-force-state={forceState}
      className={cx(ROOT, className)}
      onClick={() => onCheckedChange(!checked)}
    >
      <span className={cx(hideLabel && "sr-only")}>{label}</span>
      <span aria-hidden="true" className={cx(TRACK, trackLook(checked, disabled))}>
        {!disabled && (
          <motion.span className={cx(OVERLAY, "shadow-glow")} variants={glowVariants} initial={false} animate={state} />
        )}
        <motion.span
          className={cx(THUMB, disabled ? "bg-muted" : "bg-ink shadow-raised")}
          initial={false}
          animate={{ x: checked ? THUMB_TRAVEL_PX : 0 }}
          transition={SPRING_BACK}
        >
          <motion.span className={cx(OVERLAY, "shadow-sunk")} variants={sunkVariants} initial={false} animate={state} />
        </motion.span>
      </span>
    </button>
  );
}
