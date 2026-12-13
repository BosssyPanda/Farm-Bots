/**
 * Palette, contrast, type scale and depth, read from the same derived theme the
 * Tailwind @theme is generated from. Static: no motion.
 */
import type { ReactElement } from "react";
import tokens from "@/lib/design/tokens.json";
import { deriveTheme } from "@/lib/design/theme.mjs";
import { GALLERY_COPY } from "./copy";
import { GallerySection, SubHeading } from "./Section";
import { ContrastTables } from "./ContrastTables";
import { DepthSamples, TypeScale } from "./TypeAndDepth";

const theme = deriveTheme(tokens);
const DIORAMA_PREFIX = "diorama-";

interface SwatchProps {
  readonly name: string;
  readonly hex: string;
  readonly note?: string;
}

function Swatch({ name, hex, note }: SwatchProps): ReactElement {
  return (
    <figure className="flex flex-col gap-2">
      <span aria-hidden="true" className="h-14 rounded-md shadow-raised" style={{ backgroundColor: hex }} />
      <figcaption className="flex flex-col gap-0.5">
        <span className="font-ui text-ui-sm font-semibold text-ink">{name}</span>
        <span className="font-code text-code-sm text-muted">{hex}</span>
        {note && <span className="font-ui text-ui-xs text-muted">{note}</span>}
      </figcaption>
    </figure>
  );
}

function SwatchGrid({ title, swatches }: { readonly title: string; readonly swatches: readonly SwatchProps[] }): ReactElement {
  return (
    <div className="flex flex-col gap-3">
      <SubHeading>{title}</SubHeading>
      <div className="grid grid-cols-7 gap-4">
        {swatches.map((swatch) => (
          <Swatch key={swatch.name} {...swatch} />
        ))}
      </div>
    </div>
  );
}

export function Foundations(): ReactElement {
  const { sections } = GALLERY_COPY;
  const ui = theme.colors.filter((color) => !color.name.startsWith(DIORAMA_PREFIX));
  const diorama = theme.colors.filter((color) => color.name.startsWith(DIORAMA_PREFIX));
  const derived: readonly SwatchProps[] = [
    ...theme.tints.map((tint) => ({ name: tint.name, hex: tint.hex, note: `${tint.text} text` })),
    ...theme.lips.map((lip) => ({ name: lip.name, hex: lip.hex, note: `under ${lip.face}` })),
  ];
  return (
    <>
      <GallerySection index={1} id="palette" title={sections.palette}>
        <SwatchGrid title="Interface (tokens.json ui)" swatches={ui} />
        <SwatchGrid title="Diorama (tokens.json diorama)" swatches={diorama} />
        <SwatchGrid title="Derived tints and lips" swatches={derived} />
      </GallerySection>
      <GallerySection index={2} id="contrast" title={sections.contrast}>
        <ContrastTables />
      </GallerySection>
      <GallerySection index={3} id="type" title={sections.type}>
        <TypeScale steps={theme.typeScale} />
      </GallerySection>
      <GallerySection index={4} id="depth" title={sections.depth}>
        <DepthSamples radii={theme.radii} shadows={[...theme.shadows.elevation, ...theme.shadows.effects]} />
      </GallerySection>
    </>
  );
}
