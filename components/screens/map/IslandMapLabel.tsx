"use client";
/**
 * One island on the World Map: a wooden sign hanging under its island (the owner's pick, 22 Dec): 2 short ropes, a
 * plank, a number chip (1 to 9, the unlock order) with today's progress ring around it, the name on 1 line and, at
 * the right, a lock (coming soon or locked) or, on the island to play next, a green play triangle on a yellow sign.
 * "Next", "HL" and "Coming soon" are no longer plates on the sign: the accessible name speaks them all
 * (copy.ts islandLinkName), and "Coming soon" shows as a small paper tag under a closed island's sign while it is
 * pointed at or focused.
 *
 * An open island is a link to /island/<id>; a click is handed to the screen (onOpen), which glides the camera
 * first. A closed one is role="link" aria-disabled (no href), still focusable so it can be found. The sign is
 * 44 px high or more; sizes are px, not rem, so the text-size setting cannot grow a sign out of its box (SIGN_BOX).
 */
import Link from "next/link";
import type { CSSProperties, MouseEvent, ReactElement } from "react";
import { Icon } from "@/components/icons/Icon";
import { ProgressRing } from "@/components/ui/ProgressRing";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import type { IslandAvailability } from "@/lib/ui/availability";
import { cx } from "@/lib/ui/cx";
import { MAP_COPY, islandLinkName } from "./copy";
import { SIGN_BOX } from "./mapArt";
import styles from "./map.module.css";
import type { LabelPosition } from "./placeLabel";

export interface MapIsland {
  readonly id: IslandId;
  readonly name: string;
  readonly hlOnly: boolean;
  readonly locked: boolean;
  /** Locked by the chain: the sign's short tag and the full sentence for readers (WorldMapFromSave). */
  readonly chainTag?: string | null;
  readonly chainSentence?: string | null;
  /** [world]'s registry: "coming-soon" islands show on the map but cannot be entered. */
  readonly availability: IslandAvailability;
  /** Concepts done, from the save; null while it is not read or would not load. */
  readonly done: number | null;
  readonly total: number;
}

export type HighlightSource = "hover" | "focus";
export type Highlight = (id: IslandId, source: HighlightSource, on: boolean) => void;

const comingSoon = (island: MapIsland): boolean => island.availability === "coming-soon";

interface SignProps {
  readonly island: MapIsland;
  readonly index: number;
  readonly suggested: boolean;
  readonly name: string;
  readonly onHighlight: Highlight;
  readonly onOpen?: (id: IslandId, event: MouseEvent<HTMLAnchorElement>) => void;
}

function SignContent({ island, index, suggested }: Pick<SignProps, "island" | "index" | "suggested">): ReactElement {
  const closed = island.locked || comingSoon(island);
  return (
    <>
      <span className={styles.chip}>
        {index + 1}
        {!closed && <ProgressRing done={island.done} total={island.total} className={styles.ring} />}
      </span>
      <span>{island.name}</span>
      {closed ? <Icon name="lock" size={16} className={styles.lock} /> : suggested ? <span aria-hidden="true" className={styles.play} /> : null}
      {comingSoon(island) && " "}
      {comingSoon(island) && (
        <span aria-hidden="true" className={styles.soon}>
          {MAP_COPY.comingSoonTag}
        </span>
      )}
      {!comingSoon(island) && island.locked && island.chainTag != null && (
        <span aria-hidden="true" className={styles.soon}>
          {island.chainTag}
        </span>
      )}
    </>
  );
}

function hoverHandlers(island: MapIsland, onHighlight: Highlight): Record<string, () => void> {
  return {
    onPointerEnter: () => onHighlight(island.id, "hover", true),
    onPointerLeave: () => onHighlight(island.id, "hover", false),
    onFocus: () => onHighlight(island.id, "focus", true),
    onBlur: () => onHighlight(island.id, "focus", false),
  };
}

export interface IslandMapLabelProps {
  readonly island: MapIsland;
  /** The island's place in the unlock order, 0 to 8: its number chip is index + 1. */
  readonly index: number;
  readonly suggested: boolean;
  /** Null until the map container is measured: the sign stays visibility: hidden, so nothing shifts. */
  readonly position: LabelPosition | null;
  readonly onHighlight: Highlight;
  readonly onOpen?: (id: IslandId, event: MouseEvent<HTMLAnchorElement>) => void;
  /** The island the camera glides to: its sign stays while the others fade. */
  readonly chosen?: boolean;
  /** Pointed at or focused (the screen's highlight): the "Coming soon" tag shows. */
  readonly active?: boolean;
}

export function IslandMapLabel({ island, index, suggested, position, onHighlight, onOpen, chosen = false, active = false }: IslandMapLabelProps): ReactElement {
  const name = islandLinkName({ ...island, chainSentence: island.chainSentence ?? null, suggested, comingSoon: comingSoon(island) });
  const style: CSSProperties = { width: SIGN_BOX.width, height: SIGN_BOX.height, ...(position ?? {}) };
  const closed = island.locked || comingSoon(island);
  return (
    <li data-island={island.id} data-chosen={chosen ? "true" : undefined} data-active={active ? "true" : undefined} className={cx(styles.item, "absolute", !position && "invisible")} style={style}>
      {closed ? (
        <span role="link" aria-disabled="true" aria-label={name} tabIndex={0} className={styles.sign} {...hoverHandlers(island, onHighlight)}>
          <SignContent island={island} index={index} suggested={suggested} />
        </span>
      ) : (
        <Link
          href={`/island/${island.id}`}
          aria-label={name}
          data-next={suggested ? "true" : undefined}
          className={styles.sign}
          onClick={(event) => onOpen?.(island.id, event)}
          {...hoverHandlers(island, onHighlight)}
        >
          <SignContent island={island} index={index} suggested={suggested} />
        </Link>
      )}
    </li>
  );
}
