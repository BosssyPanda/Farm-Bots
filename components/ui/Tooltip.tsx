"use client";
/**
 * A short description for a control (WCAG 1.4.13): opens at once on keyboard
 * focus and after a short delay on hover; stays open while the pointer moves
 * onto it (a bridge covers the gap); Escape dismisses it without moving focus.
 * It rises 4 px as it fades in; under reduced motion it only fades.
 *
 * The trigger is rendered by the caller with the props it is handed, so any
 * element (usually an IconButton) can carry aria-describedby.
 */
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useCallback, useEffect, useId, useState, type ReactElement, type ReactNode } from "react";
import { cx } from "@/lib/ui/cx";
import { useMotionPolicy } from "@/lib/ui/motionPolicy";
import { DURATION, EASE } from "@/lib/motion";

/** DRAFT timing: long enough that sweeping the pointer across a toolbar opens nothing. */
const HOVER_DELAY_MS = 400;
const RISE_PX = 4;

const BUBBLE =
  "absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 rounded-sm bg-surface-3 px-2.5 py-1.5 " +
  "font-ui text-ui-xs whitespace-nowrap text-ink-dim shadow-overlay " +
  "before:absolute before:inset-x-0 before:-bottom-2 before:h-2 before:content-['']";

export interface TooltipTriggerProps {
  readonly "aria-describedby"?: string;
  readonly onFocus: () => void;
  readonly onBlur: () => void;
}

export interface TooltipProps {
  readonly content: ReactNode;
  readonly children: (trigger: TooltipTriggerProps) => ReactNode;
  /** Keeps it open for the /dev/ui gallery. */
  readonly forceOpen?: boolean;
  readonly className?: string;
}

function useEscape(open: boolean, onEscape: () => void): void {
  useEffect(() => {
    if (!open) return undefined;
    const handle = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onEscape();
    };
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, [open, onEscape]);
}

export function Tooltip({ content, children, forceOpen = false, className }: TooltipProps): ReactElement {
  const id = useId();
  const reduce = useMotionPolicy() === "reduce";
  const [hovering, setHovering] = useState(false);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!hovering) return undefined;
    const timer = setTimeout(() => setShown(true), HOVER_DELAY_MS);
    return () => clearTimeout(timer);
  }, [hovering]);
  const hide = useCallback((): void => {
    setHovering(false);
    setShown(false);
  }, []);
  const open = forceOpen || shown;
  useEscape(shown, hide);
  const offset = reduce ? 0 : RISE_PX;
  return (
    <span
      className={cx("relative inline-flex", className)}
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") setHovering(true);
      }}
      onPointerLeave={hide}
    >
      {children({ "aria-describedby": open ? id : undefined, onFocus: () => setShown(true), onBlur: hide })}
      <AnimatePresence>
        {open && (
          <m.span
            id={id}
            role="tooltip"
            className={BUBBLE}
            initial={{ opacity: 0, y: offset }}
            animate={{ opacity: 1, y: 0, transition: { duration: DURATION.quick, ease: EASE.standard } }}
            exit={{ opacity: 0, y: offset, transition: { duration: DURATION.quick, ease: EASE.exit } }}
          >
            {content}
          </m.span>
        )}
      </AnimatePresence>
    </span>
  );
}
