"use client";
/** Button and IconButton in every state. Pinned states use forceState. */
import type { ReactElement } from "react";
import { Button } from "@/components/ui/Button";
import { BUTTON_SIZES, BUTTON_VARIANTS } from "@/components/ui/buttonStyles";
import { IconButton } from "@/components/ui/IconButton";
import type { ForceState } from "@/components/ui/usePressable";
import { GALLERY_COPY } from "./copy";
import { GallerySection, StateMatrix } from "./Section";

interface CellState {
  readonly forceState?: ForceState;
  readonly disabled?: boolean;
  readonly isLoading?: boolean;
}

const { states } = GALLERY_COPY;

/** The six states the brief asks for, in reading order. */
export const BUTTON_STATES: readonly { readonly column: string; readonly props: CellState }[] = [
  { column: states.default, props: {} },
  { column: states.hover, props: { forceState: "hover" } },
  { column: states.focus, props: { forceState: "focus" } },
  { column: states.pressed, props: { forceState: "pressed" } },
  { column: states.disabled, props: { disabled: true } },
  { column: states.loading, props: { isLoading: true } },
];

const COLUMNS = BUTTON_STATES.map((state) => state.column);

export function ButtonsGallery(): ReactElement {
  const { sample, sections } = GALLERY_COPY;
  const buttonRows = BUTTON_VARIANTS.map((variant) => ({
    label: variant,
    cells: BUTTON_STATES.map(({ column, props }) => (
      <Button key={column} variant={variant} {...props}>
        {sample.button}
      </Button>
    )),
  }));
  const iconRows = (["ghost", "secondary"] as const).map((variant) => ({
    label: variant,
    cells: BUTTON_STATES.map(({ column, props }) => (
      <IconButton key={column} variant={variant} icon="settings" label={sample.iconButton} {...props} />
    )),
  }));
  return (
    <GallerySection index={5} id="buttons" title={sections.buttons}>
      <StateMatrix caption="Button: variant by state" rowHeader="Variant" columns={COLUMNS} rows={buttonRows} />
      <div className="flex items-end gap-4">
        {BUTTON_SIZES.map((size) => (
          <Button key={size} variant="primary" size={size} icon="play">
            {`${sample.button} (${size})`}
          </Button>
        ))}
      </div>
      <StateMatrix caption="IconButton: variant by state" rowHeader="Variant" columns={COLUMNS} rows={iconRows} />
    </GallerySection>
  );
}
