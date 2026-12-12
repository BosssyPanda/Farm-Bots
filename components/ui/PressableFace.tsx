"use client";
/**
 * The pressable anatomy shared by PressableButton, PressableLink and the map's
 * island labels. A static lip (its colour plus the raised shadow) sits under a
 * face that moves: the face sinks 2 px onto the lip on press and lifts 1 px off
 * it on hover (lib/ui/feel.ts). The glow and sunk overlays inside the face fade
 * with opacity only.
 *
 * Reduced motion: the face never moves; glow and sunk shadow still fade.
 */
import { motion } from "motion/react";
import type { ReactElement, ReactNode } from "react";
import { cx } from "@/lib/ui/cx";
import { faceVariants, glowVariants, sunkVariants, type FaceState } from "@/lib/ui/feel";
import { useMotionPolicy } from "@/lib/ui/motionPolicy";
import type { Look } from "./buttonStyles";

/** The root of a raised control: room under the face for the 2 px lip, and the focus ring. */
export const PRESSABLE_ROOT =
  "relative inline-flex shrink-0 select-none pb-0.5 align-middle " +
  "focus-visible:z-10 focus-visible:focus-ring data-[force-state=focus]:z-10 data-[force-state=focus]:focus-ring";
const LIP = "pointer-events-none absolute inset-x-0 top-0.5 bottom-0 rounded-[inherit]";
const FACE = "relative inline-flex w-full rounded-[inherit]";
const OVERLAY = "pointer-events-none absolute inset-0 rounded-[inherit] opacity-0";

export interface PressableFaceProps {
  readonly state: FaceState;
  readonly look: Look;
  /** The face's layout, size and type. */
  readonly className: string;
  /** The glow and sunk overlays; off for flat looks such as disabled. */
  readonly lit?: boolean;
  readonly children: ReactNode;
}

/** The lip and the moving face; render it inside the control's root element. */
export function PressableFace({ state, look, className, lit = true, children }: PressableFaceProps): ReactElement {
  const reduce = useMotionPolicy() === "reduce";
  return (
    <>
      <span aria-hidden="true" className={cx(LIP, look.lip)} />
      <motion.span
        className={cx(FACE, look.face, className)}
        data-state={state}
        variants={faceVariants(reduce)}
        initial={false}
        animate={state}
      >
        {lit && <motion.span aria-hidden="true" className={cx(OVERLAY, "shadow-glow")} variants={glowVariants} />}
        {lit && <motion.span aria-hidden="true" className={cx(OVERLAY, "shadow-sunk")} variants={sunkVariants} />}
        {children}
      </motion.span>
    </>
  );
}
