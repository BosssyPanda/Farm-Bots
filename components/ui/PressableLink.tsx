"use client";
/**
 * A link with the tactile press feel: Next's Link (client-side navigation) on
 * the PressableFace anatomy, in the button looks. It presses on the primary
 * pointer button or on Enter, never Space (Space scrolls the page), and plays
 * the click like every pressable.
 *
 * Reduced motion: the face never moves; glow and sunk shadow still fade.
 */
import Link from "next/link";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { Icon } from "@/components/icons/Icon";
import type { IconName } from "@/components/icons/paths";
import { cx } from "@/lib/ui/cx";
import { FACE_BY_SIZE, ICON_PX, LOOKS, ROOT_BY_SIZE, type ButtonSize, type ButtonVariant } from "./buttonStyles";
import { PRESSABLE_ROOT, PressableFace } from "./PressableFace";
import { LINK_PRESS_KEYS, usePressable } from "./usePressable";

const FACE = "items-center justify-center font-ui font-semibold whitespace-nowrap";

type NativeLinkProps = Omit<ComponentProps<typeof Link>, "className" | "children">;

export interface PressableLinkProps extends NativeLinkProps {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  /** A decorative icon before the label. */
  readonly icon?: IconName;
  /** Classes for the icon, e.g. "rotate-180" to point the chevron back. */
  readonly iconClassName?: string;
  readonly className?: string;
  readonly children: ReactNode;
}

export function PressableLink(props: PressableLinkProps): ReactElement {
  const { variant = "secondary", size = "md", icon, iconClassName, className, children, ...rest } = props;
  const { state, handlers } = usePressable<HTMLAnchorElement>(false, undefined, rest, LINK_PRESS_KEYS);
  return (
    <Link
      {...rest}
      {...handlers}
      data-state={state}
      data-variant={variant}
      className={cx(PRESSABLE_ROOT, ROOT_BY_SIZE[size], className)}
    >
      <PressableFace state={state} look={LOOKS[variant]} className={cx(FACE, FACE_BY_SIZE[size].label)}>
        <span className="relative inline-flex items-center justify-center gap-[inherit]">
          {icon && <Icon name={icon} size={ICON_PX[size]} className={iconClassName} />}
          {children}
        </span>
      </PressableFace>
    </Link>
  );
}
