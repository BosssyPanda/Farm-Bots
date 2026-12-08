"use client";
/**
 * The design-system root: the `.ds` scope (lib/design/base.css), the motion
 * policy as data-motion, and Motion's config. Under "reduce" Motion skips every
 * transform and layout animation (reducedMotion "always"); under "full" it runs
 * them even when the OS asks for less, because the player chose Full in game.
 */
import { MotionConfig, type Transition } from "motion/react";
import type { ReactElement, ReactNode } from "react";
import { DURATION, EASE } from "@/lib/motion";
import { cx } from "@/lib/ui/cx";
import { useMotionPolicy } from "@/lib/ui/motionPolicy";

const DEFAULT_TRANSITION: Transition = { duration: DURATION.standard, ease: EASE.standard };

export function DsRoot({ children, className }: { readonly children: ReactNode; readonly className?: string }): ReactElement {
  const policy = useMotionPolicy();
  return (
    <MotionConfig reducedMotion={policy === "reduce" ? "always" : "never"} transition={DEFAULT_TRANSITION}>
      <div className={cx("ds", className)} data-motion={policy}>
        {children}
      </div>
    </MotionConfig>
  );
}
