"use client";
/**
 * The pressable anatomy behind Button and IconButton. A static lip (its colour
 * plus the raised shadow) sits under a face that moves: the face sinks 2 px onto
 * the lip on press and lifts 1 px off it on hover (lib/ui/feel.ts). The glow and
 * sunk overlays inside the face fade with opacity only.
 *
 * Reduced motion: the face never moves; glow and sunk shadow still fade.
 * Disabled: flat, inert, removed from the tab order (native disabled).
 * Loading: stays focusable, aria-busy and aria-disabled, ignores clicks, shows
 * the spinner beside the label so the width holds.
 */
import { motion } from "motion/react";
import type { ButtonHTMLAttributes, MouseEvent, ReactElement, ReactNode, Ref } from "react";
import { cx } from "@/lib/ui/cx";
import { faceVariants, glowVariants, sunkVariants } from "@/lib/ui/feel";
import { useMotionPolicy } from "@/lib/ui/motionPolicy";
import {
  DISABLED_LOOKS,
  FACE_BY_SIZE,
  ICON_PX,
  LOOKS,
  ROOT_BY_SIZE,
  type ButtonShape,
  type ButtonSize,
  type ButtonVariant,
} from "./buttonStyles";
import { Spinner } from "./Spinner";
import { usePressable, type ForceState } from "./usePressable";

const ROOT =
  "relative inline-flex shrink-0 select-none pb-0.5 align-middle " +
  "focus-visible:z-10 focus-visible:focus-ring data-[force-state=focus]:z-10 data-[force-state=focus]:focus-ring " +
  "disabled:cursor-not-allowed aria-busy:cursor-progress";
const LIP = "pointer-events-none absolute inset-x-0 top-0.5 bottom-0 rounded-[inherit]";
const FACE = "relative inline-flex w-full items-center justify-center rounded-[inherit] font-ui font-semibold whitespace-nowrap";
const OVERLAY = "pointer-events-none absolute inset-0 rounded-[inherit] opacity-0";

type NativeButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type" | "children" | "className" | "disabled">;

export interface PressableButtonProps extends NativeButtonProps {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly shape?: ButtonShape;
  readonly disabled?: boolean;
  readonly isLoading?: boolean;
  /** Pins hover, pressed or focus for the /dev/ui gallery. */
  readonly forceState?: ForceState;
  readonly type?: "button" | "submit" | "reset";
  readonly className?: string;
  readonly children: ReactNode;
  readonly ref?: Ref<HTMLButtonElement>;
}

export function PressableButton(props: PressableButtonProps): ReactElement {
  const { variant = "secondary", size = "md", shape = "label", disabled = false, isLoading = false } = props;
  const { forceState, type = "button", className, children, onClick, ref, ...rest } = props;
  const reduce = useMotionPolicy() === "reduce";
  const { state, handlers } = usePressable<HTMLButtonElement>(disabled || isLoading, forceState, rest);
  const look = disabled ? DISABLED_LOOKS[variant] : LOOKS[variant];
  const handleClick = (event: MouseEvent<HTMLButtonElement>): void => {
    if (isLoading) return;
    onClick?.(event);
  };
  return (
    <button
      {...rest}
      {...handlers}
      ref={ref}
      type={type}
      disabled={disabled}
      aria-busy={isLoading || undefined}
      aria-disabled={isLoading || undefined}
      data-state={state}
      data-variant={variant}
      data-force-state={forceState}
      className={cx(ROOT, ROOT_BY_SIZE[size], className)}
      onClick={handleClick}
    >
      <span aria-hidden="true" className={cx(LIP, look.lip)} />
      <motion.span
        className={cx(FACE, look.face, FACE_BY_SIZE[size][shape])}
        data-state={state}
        variants={faceVariants(reduce)}
        initial={false}
        animate={state}
      >
        {!disabled && <motion.span aria-hidden="true" className={cx(OVERLAY, "shadow-glow")} variants={glowVariants} />}
        {!disabled && <motion.span aria-hidden="true" className={cx(OVERLAY, "shadow-sunk")} variants={sunkVariants} />}
        {isLoading && <Spinner size={ICON_PX[size]} className="relative" />}
        <span className="relative inline-flex items-center justify-center gap-[inherit]">{children}</span>
      </motion.span>
    </button>
  );
}
