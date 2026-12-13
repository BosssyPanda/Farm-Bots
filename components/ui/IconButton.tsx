"use client";
import type { ReactElement } from "react";
import { Icon } from "@/components/icons/Icon";
import type { IconName } from "@/components/icons/paths";
import { ICON_PX } from "./buttonStyles";
import { PressableButton, type PressableButtonProps } from "./PressableButton";

export interface IconButtonProps extends Omit<PressableButtonProps, "shape" | "children" | "aria-label"> {
  readonly icon: IconName;
  /** The accessible name; the icon itself stays decorative. */
  readonly label: string;
}

/** A square tactile button named by `label` (32, 40 or 48 px plus the lip). */
export function IconButton({ icon, label, size = "md", variant = "ghost", ...rest }: IconButtonProps): ReactElement {
  return (
    <PressableButton {...rest} variant={variant} size={size} shape="square" aria-label={label}>
      <Icon name={icon} size={ICON_PX[size]} />
    </PressableButton>
  );
}
