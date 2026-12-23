"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactElement, type RefObject } from "react";
import { RESTART_HREF, readBasicsState, restarted, writeBasicsState } from "@/lib/ui/basics/progress";
import { BASICS_LABEL } from "@/lib/ui/basics/size";
import { cx } from "@/lib/ui/cx";
import { KIT_COPY } from "./copy";
import styles from "./kit.module.css";

const s = styles;
const FARM_NAME = "My farm";

/** Where the Menu panel's Settings line goes: the settings page told which island to return to (app/settings/page.tsx reads it back). */
export function settingsHref(islandId: string): string {
  return `/settings?island=${encodeURIComponent(islandId)}`;
}

/** Closes the panel on Escape (the focus goes back to the Menu button) and on a press outside the panel and the button. */
function useDismiss(open: boolean, close: (refocus: boolean) => void, panel: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      close(true);
    };
    const onDown = (event: PointerEvent): void => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (panel.current?.contains(target) === true || target.closest("[data-kit-part='menuButton']") !== null) return;
      close(false);
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onDown, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onDown, true);
    };
  }, [open, close, panel]);
}

export interface MenuTagsProps {
  /** The island on screen: the Settings line comes back to it. */
  readonly islandId: string;
  /** Home Farm's menu from the first pass of First Sprout on (owner, 23 Dec 2026): a "My farm" line. Not set on the farm page itself. */
  readonly farm?: boolean;
}

/**
 * Two small wooden tags on rope under the island sign, on every island: Map goes to the islands, Menu opens a small wooden
 * panel (Settings, Basics, Title screen, Back to the game). Below 1280 px the work ticket hangs under the island sign, so the tags
 * sit to its right (kit.module.css). Placed inside the island sign's own box, so no other sign moves.
 */
export function MenuTags({ islandId, farm = false }: MenuTagsProps): ReactElement {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLAnchorElement>(null);
  const close = useCallback((refocus: boolean): void => {
    setOpen(false);
    if (refocus) button.current?.focus();
  }, []);
  useDismiss(open, close, panel);

  // The panel opens with the focus on its first line, so the keyboard goes straight in.
  useEffect(() => {
    if (open) first.current?.focus();
  }, [open]);
  return (
    <div className={s["menu-tags"]} data-kit-part="menuTags">
      <div className={s["menu-row"]}>
        <button
          ref={button}
          type="button"
          className={cx(s["menu-tag"], s["menu-tag-1"])}
          aria-expanded={open}
          aria-haspopup="dialog"
          data-kit-part="menuButton"
          onClick={() => setOpen((value) => !value)}
        >
          {KIT_COPY.menu}
        </button>
        <Link href="/map" className={cx(s["menu-tag"], s["menu-tag-2"])} data-kit-part="mapButton">
          {KIT_COPY.map}
        </Link>
      </div>
      {open && (
        <div ref={panel} className={s["menu-panel"]} role="dialog" aria-label={KIT_COPY.menu} data-kit-part="menuPanel">
          <Link ref={first} href={settingsHref(islandId)} className={s["menu-line"]}>
            {KIT_COPY.menuSettings}
          </Link>
          {farm && (
            <Link href="/farm" className={s["menu-line"]} data-kit-part="menuFarm">
              {FARM_NAME}
            </Link>
          )}
          <Link href={RESTART_HREF} className={s["menu-line"]} onClick={() => writeBasicsState(restarted(readBasicsState()))}>
            {BASICS_LABEL}
          </Link>
          <Link href="/title" className={s["menu-line"]}>
            {KIT_COPY.menuTitle}
          </Link>
          <button type="button" className={cx(s["menu-line"], s["menu-back"])} onClick={() => close(true)}>
            {KIT_COPY.menuBack}
          </button>
        </div>
      )}
    </div>
  );
}
