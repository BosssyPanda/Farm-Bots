/**
 * Looks for the pressable anatomy (PressableFace.tsx, used by PressableButton,
 * PressableLink and the map's island labels): a static lip under a moving face.
 * Colour pairs are in lib/design/contrast.ts USAGE.
 */
export const BUTTON_VARIANTS = ["primary", "secondary", "ghost", "danger"] as const;
export type ButtonVariant = (typeof BUTTON_VARIANTS)[number];

export const BUTTON_SIZES = ["sm", "md", "lg"] as const;
export type ButtonSize = (typeof BUTTON_SIZES)[number];

export type ButtonShape = "label" | "square";

export interface Look {
  /** The face: colour, label colour, bevel. */
  readonly face: string;
  /** The edge the face sinks onto; "hidden" for flat looks. */
  readonly lip: string;
}

export const LOOKS: Readonly<Record<ButtonVariant, Look>> = {
  primary: { face: "bg-accent text-accent-ink shadow-bevel", lip: "bg-accent-lip shadow-raised" },
  secondary: { face: "bg-surface-3 text-ink shadow-bevel", lip: "bg-surface shadow-raised" },
  ghost: {
    face:
      "text-ink-dim data-[state=hover]:bg-surface-2 data-[state=hover]:text-ink " +
      "data-[state=pressed]:bg-surface-3 data-[state=pressed]:text-ink",
    lip: "hidden",
  },
  danger: { face: "bg-err text-accent-ink shadow-bevel", lip: "bg-err-lip shadow-raised" },
};

/** Disabled controls go flat: no lip, no bevel, muted label. */
export const DISABLED_LOOKS: Readonly<Record<ButtonVariant, Look>> = {
  primary: { face: "bg-surface-2 text-muted", lip: "hidden" },
  secondary: { face: "bg-surface-2 text-muted", lip: "hidden" },
  ghost: { face: "text-muted", lip: "hidden" },
  danger: { face: "bg-surface-2 text-muted", lip: "hidden" },
};

/** Radius grows with size: hierarchy through scale, not one radius everywhere. */
export const ROOT_BY_SIZE: Readonly<Record<ButtonSize, string>> = {
  sm: "rounded-sm",
  md: "rounded-md",
  lg: "rounded-lg",
};

/** Face height plus the 2 px lip keeps every target at or above the 32 px minimum. */
export const FACE_BY_SIZE: Readonly<Record<ButtonSize, Readonly<Record<ButtonShape, string>>>> = {
  sm: { label: "h-8 gap-1.5 px-3 text-ui-sm", square: "size-8" },
  md: { label: "h-10 gap-2 px-4 text-ui-md", square: "size-10" },
  lg: { label: "h-12 gap-2 px-5 text-ui-lg", square: "size-12" },
};

export const ICON_PX: Readonly<Record<ButtonSize, number>> = { sm: 16, md: 20, lg: 24 };
