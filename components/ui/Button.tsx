"use client";
import type { ReactElement } from "react";
import { Icon } from "@/components/icons/Icon";
import type { IconName } from "@/components/icons/paths";
import { ICON_PX } from "./buttonStyles";
import { PressableButton, type PressableButtonProps } from "./PressableButton";

export type { ButtonSize, ButtonVariant } from "./buttonStyles";

export interface ButtonProps extends Omit<PressableButtonProps, "shape"> {
  /** A decorative icon before the label. */
  readonly icon?: IconName;
}

/** A labelled tactile button: primary, secondary, ghost or danger (see PressableButton). */
export function Button({ icon, size = "md", children, ...rest }: ButtonProps): ReactElement {
  return (
    <PressableButton {...rest} size={size} shape="label">
      {icon && <Icon name={icon} size={ICON_PX[size]} />}
      {children}
    </PressableButton>
  );
}
