"use client";
/** Tooltip, Badge, Kbd, the loading state and Panel. */
import type { ReactElement } from "react";
import { BADGE_TONES, Badge, FixtureBadge } from "@/components/ui/Badge";
import { IconButton } from "@/components/ui/IconButton";
import { Kbd } from "@/components/ui/Kbd";
import { Panel, type PanelLevel } from "@/components/ui/Panel";
import { Spinner } from "@/components/ui/Spinner";
import { Tooltip } from "@/components/ui/Tooltip";
import { GALLERY_COPY } from "./copy";
import { GallerySection, SubHeading } from "./Section";

const { sample } = GALLERY_COPY;
const PANEL_LEVELS: readonly PanelLevel[] = ["surface", "surface-2", "surface-3"];
const SPINNER_PX = 20;

function TooltipRow(): ReactElement {
  return (
    <div className="flex items-end gap-16 pt-10">
      <Tooltip content={sample.tooltip}>
        {(trigger) => <IconButton {...trigger} icon="speed" label={sample.tooltipTrigger} variant="secondary" />}
      </Tooltip>
      <Tooltip content={sample.tooltip} forceOpen>
        {(trigger) => <IconButton {...trigger} icon="settings" label={sample.iconButton} variant="secondary" />}
      </Tooltip>
    </div>
  );
}

export function StatusGallery(): ReactElement {
  return (
    <GallerySection index={7} id="status" title={GALLERY_COPY.sections.status}>
      <SubHeading>Tooltip (live, then pinned open)</SubHeading>
      <TooltipRow />
      <SubHeading>Badge</SubHeading>
      <div className="flex flex-wrap items-center gap-3">
        {BADGE_TONES.filter((tone) => tone !== "fixture").map((tone) => (
          <Badge key={tone} tone={tone}>
            {sample.badges[tone]}
          </Badge>
        ))}
        <FixtureBadge />
      </div>
      <SubHeading>Kbd</SubHeading>
      <p className="flex items-center gap-2 font-ui text-ui-md text-ink-dim">
        {sample.keys.map((key) => (
          <Kbd key={key}>{key}</Kbd>
        ))}
      </p>
      <SubHeading>Loading</SubHeading>
      <Spinner size={SPINNER_PX} label={sample.spinner} />
      <SubHeading>Panel</SubHeading>
      <div className="grid grid-cols-3 gap-6">
        {PANEL_LEVELS.map((level) => (
          <Panel key={level} title={sample.panelTitles[level]} headingLevel="h4" level={level}>
            <p className="font-ui text-ui-md text-ink-dim">{sample.panelBody}</p>
          </Panel>
        ))}
      </div>
    </GallerySection>
  );
}
