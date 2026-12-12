"use client";
/**
 * The design-system root: the `.ds` scope (lib/design/base.css), the motion
 * policy as data-motion, the AppShell's panel arrangement as data-arrangement
 * (when given), and Motion's config. Under "reduce" Motion skips every
 * transform and layout animation (reducedMotion "always"); under "full" it runs
 * them even when the OS asks for less, because the player chose Full in game.
 *
 * Motion's features load lazily (LazyMotion, strict): every animated element
 * inside is an m.* element, and a motion.* element throws in development, which
 * keeps the full bundle off every screen's first load. Until the features arrive,
 * a few ms after hydration, elements render static.
 */
import { LazyMotion, MotionConfig, type Transition } from "motion/react";
import type { ReactElement, ReactNode } from "react";
import type { ShellArrangement } from "@/lib/design/theme.mjs";
import { DURATION, EASE } from "@/lib/motion";
import { cx } from "@/lib/ui/cx";
import { useMotionPolicy } from "@/lib/ui/motionPolicy";

const DEFAULT_TRANSITION: Transition = { duration: DURATION.standard, ease: EASE.standard };
const loadMotionFeatures = () => import("./motionFeatures").then((mod) => mod.default);

export interface DsRootProps {
  readonly children: ReactNode;
  readonly className?: string;
  /** The AppShell's panel arrangement; its CSS module selects docked or floating panels by it. */
  readonly arrangement?: ShellArrangement;
}

export function DsRoot({ children, className, arrangement }: DsRootProps): ReactElement {
  const policy = useMotionPolicy();
  return (
    <MotionConfig reducedMotion={policy === "reduce" ? "always" : "never"} transition={DEFAULT_TRANSITION}>
      <LazyMotion features={loadMotionFeatures} strict>
        <div className={cx("ds", className)} data-motion={policy} data-arrangement={arrangement}>
          {children}
        </div>
      </LazyMotion>
    </MotionConfig>
  );
}
