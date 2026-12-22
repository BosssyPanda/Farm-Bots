"use client";
/**
 * One island on the World Map: a link to /island/<id> inside the 148 x 64 px box
 * [world] reserves around the island's anchor, with its progress ring, its name
 * (2 lines at most), "Next" on the suggested island and "HL" on the higher-level
 * ones. The accessible name says it all in words (copy.ts islandLinkName).
 *
 * Three states (brief-ui-w3b addendum 1): coming soon (the registry's availability:
 * not enterable, a lock and a "Coming soon" tag), locked (progression) and open.
 *
 * Sizes inside the box are px, not rem, and live in map.module.css: [world] lays
 * the boxes out in CSS px, so the text-size setting must not grow a label out of
 * its box.
 *
 * A click on an open one is handed to the screen (onOpen), which glides the camera first.
 *
 * Open: the tactile face (press with the click, hover glow; reduced motion: the
 * face never moves). Locked and coming soon: flat, a lock instead of the ring,
 * aria-disabled, no href (role="link" and still focusable, so it can be found).
 * "Coming soon" keeps sentence case so it fits the label's text column; next to
 * "HL" the tags wrap to a second row (map.module.css).
 */
import Link from "next/link";
import type { CSSProperties, MouseEvent, ReactElement } from "react";
import { Icon } from "@/components/icons/Icon";
import { DISABLED_LOOKS, LOOKS } from "@/components/ui/buttonStyles";
import { PressableFace } from "@/components/ui/PressableFace";
import { PROGRESS_RING_PX, ProgressRing } from "@/components/ui/ProgressRing";
import { LINK_PRESS_KEYS, usePressable } from "@/components/ui/usePressable";
import { MAP_LABEL_BOX } from "@/components/world/map/mapCamera";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import type { IslandAvailability } from "@/lib/ui/availability";
import { cx } from "@/lib/ui/cx";
import { MAP_COPY, islandLinkName } from "./copy";
import styles from "./map.module.css";
import type { LabelPosition } from "./placeLabel";

export interface MapIsland {
  readonly id: IslandId;
  readonly name: string;
  readonly hlOnly: boolean;
  readonly locked: boolean;
  /** [world]'s registry: "coming-soon" islands show on the map but cannot be entered. */
  readonly availability: IslandAvailability;
  /** Concepts done, from the save; null while it is not read or would not load. */
  readonly done: number | null;
  readonly total: number;
}

export type HighlightSource = "hover" | "focus";
export type Highlight = (id: IslandId, source: HighlightSource, on: boolean) => void;

const ROOT = cx("relative flex size-full rounded-md select-none focus-visible:z-10 focus-visible:focus-ring", styles.label);
const FACE = cx("items-center text-left font-ui", styles.face);
const NAME = cx("line-clamp-2 font-semibold", styles.name);
const TAG = cx("inline-flex items-center rounded-sm font-semibold", styles.tag);
const SHORT_TAG = cx(TAG, "uppercase");

interface LabelProps {
  readonly island: MapIsland;
  readonly suggested: boolean;
  readonly name: string;
  readonly onHighlight: Highlight;
  /** An open island's click: the screen glides the camera, then opens the page (it may cancel the plain link). */
  readonly onOpen?: (id: IslandId, event: MouseEvent<HTMLAnchorElement>) => void;
}

const comingSoon = (island: MapIsland): boolean => island.availability === "coming-soon";

/** The tags in display order, the same order islandLinkName speaks them. */
function tagsOf(island: MapIsland, suggested: boolean): readonly ReactElement[] {
  const status = comingSoon(island) ? (
    <span key="soon" className={cx(TAG, "bg-surface text-ink-dim")}>
      {MAP_COPY.comingSoonTag}
    </span>
  ) : suggested ? (
    <span key="next" className={cx(SHORT_TAG, "bg-accent text-accent-ink")}>
      {MAP_COPY.nextTag}
    </span>
  ) : null;
  const hl = island.hlOnly ? (
    <span key="hl" className={cx(SHORT_TAG, "bg-surface text-ink-dim")}>
      {MAP_COPY.hlTag}
    </span>
  ) : null;
  return [status, hl].filter((tag): tag is ReactElement => tag !== null);
}

function LabelContent({ island, suggested }: Pick<LabelProps, "island" | "suggested">): ReactElement {
  const tags = tagsOf(island, suggested);
  return (
    <>
      {island.locked || comingSoon(island) ? (
        <Icon name="lock" size={PROGRESS_RING_PX} className="relative shrink-0" />
      ) : (
        <ProgressRing done={island.done} total={island.total} className="relative shrink-0" />
      )}
      {/* The " " between the visible words makes them read "Home Farm Next", not "Home FarmNext"
          (Label in Name); white space between flex items is not rendered. */}
      <span className={cx("relative flex min-w-0 flex-1 flex-col justify-center", styles.text)}>
        <span className={NAME}>{island.name}</span>
        {tags.length > 0 && (
          <>
            {" "}
            <span className={cx("flex flex-wrap", styles.tags)}>
              {tags.flatMap((tag, index) => (index === 0 ? [tag] : [" ", tag]))}
            </span>
          </>
        )}
      </span>
    </>
  );
}

function OpenLabel({ island, suggested, name, onHighlight, onOpen }: LabelProps): ReactElement {
  const { state, handlers } = usePressable<HTMLAnchorElement>(
    false,
    undefined,
    {
      onPointerEnter: () => onHighlight(island.id, "hover", true),
      onPointerLeave: () => onHighlight(island.id, "hover", false),
      onBlur: () => onHighlight(island.id, "focus", false),
    },
    LINK_PRESS_KEYS,
  );
  return (
    <Link
      href={`/island/${island.id}`}
      aria-label={name}
      {...handlers}
      onFocus={() => onHighlight(island.id, "focus", true)}
      onClick={(event) => onOpen?.(island.id, event)}
      data-state={state}
      className={ROOT}
    >
      <PressableFace state={state} look={LOOKS.secondary} className={FACE}>
        <LabelContent island={island} suggested={suggested} />
      </PressableFace>
    </Link>
  );
}

function LockedLabel({ island, suggested, name, onHighlight }: LabelProps): ReactElement {
  return (
    <span
      role="link"
      aria-disabled="true"
      aria-label={name}
      tabIndex={0}
      data-state="rest"
      className={cx(ROOT, "cursor-not-allowed")}
      onPointerEnter={() => onHighlight(island.id, "hover", true)}
      onPointerLeave={() => onHighlight(island.id, "hover", false)}
      onFocus={() => onHighlight(island.id, "focus", true)}
      onBlur={() => onHighlight(island.id, "focus", false)}
    >
      <PressableFace state="rest" look={DISABLED_LOOKS.secondary} className={FACE} lit={false}>
        <LabelContent island={island} suggested={suggested} />
      </PressableFace>
    </span>
  );
}

export interface IslandMapLabelProps {
  readonly island: MapIsland;
  readonly suggested: boolean;
  /** Null until the map container is measured: the label stays visibility: hidden, so nothing shifts. */
  readonly position: LabelPosition | null;
  readonly onHighlight: Highlight;
  readonly onOpen?: (id: IslandId, event: MouseEvent<HTMLAnchorElement>) => void;
  /** The island the camera glides to: its label stays while the others fade. */
  readonly chosen?: boolean;
}

export function IslandMapLabel({ island, suggested, position, onHighlight, onOpen, chosen = false }: IslandMapLabelProps): ReactElement {
  const name = islandLinkName({ ...island, suggested, comingSoon: comingSoon(island) });
  const style: CSSProperties = { width: MAP_LABEL_BOX.width, height: MAP_LABEL_BOX.height, ...(position ?? {}) };
  const Label = island.locked || comingSoon(island) ? LockedLabel : OpenLabel;
  return (
    <li data-island={island.id} data-chosen={chosen ? "true" : undefined} className={cx("pointer-events-auto absolute", !position && "invisible")} style={style}>
      <Label island={island} suggested={suggested} name={name} onHighlight={onHighlight} onOpen={onOpen} />
    </li>
  );
}
