"use client";
/**
 * The loading state. Full motion: a ring turns once every 0.8 s. Reduced motion:
 * the ring holds still and its opacity breathes, so "busy" still reads without
 * movement. With a label it is a polite live region (role="status"); without one
 * it is decorative and the busy control says aria-busy instead.
 */
import type { TargetAndTransition, Transition } from "motion/react";
import * as m from "motion/react-m";
import type { ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import { useMotionPolicy } from "@/lib/ui/motionPolicy";

const TURN_S = 0.8;
const BREATHE_S = 1.6;
const BREATHE_LOW_OPACITY = 0.35;
const DEFAULT_SIZE_PX = 16;

const TURN: { readonly animate: TargetAndTransition; readonly transition: Transition } = {
  animate: { rotate: 360 },
  transition: { duration: TURN_S, repeat: Infinity, ease: "linear" },
};

const BREATHE: { readonly animate: TargetAndTransition; readonly transition: Transition } = {
  animate: { opacity: [1, BREATHE_LOW_OPACITY, 1] },
  transition: { duration: BREATHE_S, repeat: Infinity, ease: "easeInOut" },
};

export interface SpinnerProps {
  readonly size?: number;
  /** Visible text announced politely, e.g. "Checking your code". */
  readonly label?: string;
  readonly className?: string;
}

export function Spinner({ size = DEFAULT_SIZE_PX, label, className }: SpinnerProps): ReactElement {
  const motionStyle = useMotionPolicy() === "reduce" ? BREATHE : TURN;
  const ring = (
    <m.svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      focusable="false"
      className="shrink-0"
      animate={motionStyle.animate}
      transition={motionStyle.transition}
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </m.svg>
  );
  if (!label) return <span className={cx("inline-flex", className)}>{ring}</span>;
  return (
    <span role="status" className={cx("inline-flex items-center gap-2 text-ui-sm text-ink-dim", className)}>
      {ring}
      <span>{label}</span>
    </span>
  );
}
