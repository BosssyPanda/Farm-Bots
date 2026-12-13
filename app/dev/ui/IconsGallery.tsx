/** The icon set at its 24 px grid size, plus the crop currency sample. Static: no motion. */
import type { ReactElement } from "react";
import { Icon } from "@/components/icons/Icon";
import { ICON_NAMES } from "@/components/icons/paths";
import { Notice } from "@/components/ui/Notice";
import { GALLERY_COPY } from "./copy";
import { GallerySection } from "./Section";

/** Sample counts for the currency row: gallery data, not game state. */
const SAMPLE_CROPS = [
  { name: "wheat", count: 12 },
  { name: "corn", count: 4 },
  { name: "pumpkin", count: 2 },
  { name: "carrot", count: 7 },
] as const;

export function IconsGallery(): ReactElement {
  const { sections, sample } = GALLERY_COPY;
  return (
    <>
      <GallerySection index={8} id="icons" title={sections.icons}>
        <ul className="grid grid-cols-5 gap-3">
          {ICON_NAMES.map((name) => (
            <li key={name} className="flex flex-col items-center gap-2 rounded-md bg-surface-2 px-2 py-4 text-ink">
              <Icon name={name} />
              <span className="font-code text-code-sm text-ink-dim">{name}</span>
            </li>
          ))}
        </ul>
        <p className="font-ui text-ui-sm text-ink-dim">{sample.currency}</p>
        <ul aria-label={sample.currency} className="flex items-center gap-5 self-start rounded-md bg-surface-2 px-4 py-2 shadow-panel">
          {SAMPLE_CROPS.map((crop) => (
            <li key={crop.name} className="flex items-center gap-1.5 text-ink">
              <Icon name={crop.name} size={20} title={crop.name} />
              <span className="font-code text-code-md tabular-nums">{crop.count}</span>
            </li>
          ))}
        </ul>
      </GallerySection>
      <GallerySection index={9} id="notice" title={sections.notice}>
        <div className="rounded-xl border border-dashed border-surface-3 bg-bg p-10">
          <Notice headingLevel="h3" />
        </div>
      </GallerySection>
    </>
  );
}
