"use client";
/**
 * The tactile button behind Button and IconButton, built on PressableFace (the
 * lip, the moving face and its overlays).
 *
 * Reduced motion: the face never moves; glow and sunk shadow still fade.
 * Disabled: flat, inert, removed from the tab order (native disabled).
 * Loading: stays focusable, aria-busy and aria-disabled, ignores clicks, shows
 * the spinner beside the label so the width holds.
 */
import type { ButtonHTMLAttributes, MouseEvent, ReactElement, ReactNode, Ref } from "react";
import { cx } from "@/lib/ui/cx";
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
import { PRESSABLE_ROOT, PressableFace } from "./PressableFace";
import { Spinner } from "./Spinner";
import { usePressable, type ForceState } from "./usePressable";

const ROOT_STATES = "disabled:cursor-not-allowed aria-busy:cursor-progress";
const FACE = "items-center justify-center font-ui font-semibold whitespace-nowrap";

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
      className={cx(PRESSABLE_ROOT, ROOT_STATES, ROOT_BY_SIZE[size], className)}
      onClick={handleClick}
    >
      <PressableFace state={state} look={look} className={cx(FACE, FACE_BY_SIZE[size][shape])} lit={!disabled}>
        {isLoading && <Spinner size={ICON_PX[size]} className="relative" />}
        <span className="relative inline-flex items-center justify-center gap-[inherit]">{children}</span>
      </PressableFace>
    </button>
  );
}
