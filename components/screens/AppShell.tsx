/**
 * The frame of every new screen (brief-ui-w2 step 2, layered in brief-ui-w3b): the skip link,
 * an optional top bar (wordmark, a slot for the screen, Map and Settings), main#main, and the
 * world layer with [world]'s stage behind everything. The layers and slots live in
 * ShellLayers.tsx and shell.module.css; their stacking comes from the tokens.json z-indexes, not
 * the DOM order.
 *
 * Laptops and desktops only (founder, 2026-12-07), in CSS alone so the server render is right
 * before hydration: below 1024 px main stays (one main landmark, every bit of content inside a
 * landmark) and shows the narrow-window notice, while the skip link, the top bar, the world
 * layer and the game content are display: none. From 1024 px the notice is display: none.
 *
 * A server component; the stored preferences, the text size and the layers are client children.
 * Static: no motion.
 */
import Link from "next/link";
import type { ReactElement, ReactNode } from "react";
import { DsRoot } from "@/components/ui/DsRoot";
import type { ShellArrangement } from "@/lib/design/theme.mjs";
import { shell } from "@/lib/design/shell";
import { openIslandIds } from "@/lib/ui/openIslands";
import { SHELL_COPY } from "./copy";
import { kitFontVariable } from "@/lib/ui/kitFont";
import plain from "./plain/plain.module.css";
import { PhoneNotice } from "./plain/PlainParts";
import { PrefsSync } from "./PrefsSync";
import { ShellLayers, type ShellSlots } from "./ShellLayers";
import styles from "./shell.module.css";
import { TextScaleSync } from "./TextScaleSync";
import type { WorldInsetSource } from "./useWorldInsets";

export type { HudSlots, ShellSlots } from "./ShellLayers";

export const SHELL_ROUTES = ["map", "skills", "settings"] as const;
export type ShellRoute = (typeof SHELL_ROUTES)[number];

const HREFS: Readonly<Record<ShellRoute, string>> = { map: "/map", skills: "/skills", settings: "/settings" };
const MAIN_ID = "main";
const NOTICE_HEADING_ID = "fb-narrow-notice";

/** Parked above the window until focused, then shown at the top left, over every layer; its shadow only then, so none reaches into the page. */
const SKIP_LINK =
  "fixed top-3 left-3 z-(--fb-z-overlay) inline-flex h-10 -translate-y-16 items-center rounded-md bg-surface-3 px-4 font-ui " +
  "text-ui-md font-semibold text-ink focus:translate-y-0 focus:shadow-overlay focus-visible:focus-ring max-laptop:hidden";

export interface AppShellProps extends ShellSlots {
  readonly children?: ReactNode;
  /** The top bar; the title poster has none. */
  readonly topBar?: boolean;
  /** The nav link marked aria-current="page". */
  readonly current?: ShellRoute;
  /** The screen's own part of the top bar, e.g. the FIXTURE chip. */
  readonly barContent?: ReactNode;
  /**
   * A world screen (the map, an island): the content and the slots float over the world, and
   * the pointer reaches the world everywhere but on panels. Otherwise the page scrolls.
   */
  readonly world?: boolean;
  /**
   * Classes for the box around the game content, e.g. the title poster. It is a flex box; give
   * the direction here (default "flex-col"), so two direction classes never compete.
   */
  readonly contentClassName?: string;
  /** Dev pages only (?arrangement=docked|floating); every other page uses the tokens.json arrangement. */
  readonly arrangement?: ShellArrangement;
  /**
   * Who tells the stage what covers the world: "panels" (default) measures the top bar and the slots;
   * "screen" leaves it to a screen that draws its own HUD over the world (the kit island screen).
   */
  readonly worldInsets?: WorldInsetSource;
  /**
   * False when the screen draws its own picture of the world (the map: pictures of the islands, no WebGL): the
   * persistent 3D stage is then not mounted. Default true.
   */
  readonly stage?: boolean;
}

function TopBar({ current, children }: { readonly current?: ShellRoute; readonly children?: ReactNode }): ReactElement {
  return (
    <>
      <Link href={HREFS.map} className={`${kitFontVariable} ${plain.sign} ${plain.word}`}>
        {SHELL_COPY.wordmark}
      </Link>
      <div className="pointer-events-auto flex min-w-0 flex-1 items-center gap-4 pt-[30px]">{children}</div>
      <nav aria-label={SHELL_COPY.navLabel}>
        <ul className="m-0 flex list-none items-start gap-3.5 p-0">
          {SHELL_ROUTES.map((route) => (
            <li key={route}>
              <Link href={HREFS[route]} className={`${kitFontVariable} ${plain.sign} ${route === current ? plain.here : ""}`} aria-current={route === current ? "page" : undefined}>
                {SHELL_COPY.nav[route]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

function NarrowNotice(): ReactElement {
  return (
    <section data-fb-notice="narrow-viewport" aria-labelledby={NOTICE_HEADING_ID} className="laptop:hidden">
      <PhoneNotice headingId={NOTICE_HEADING_ID} heading={SHELL_COPY.notice} />
    </section>
  );
}

export function AppShell(props: AppShellProps): ReactElement {
  const { children, topBar = true, current, barContent, world = false, contentClassName, arrangement, worldInsets, stage = true, ...slots } = props;
  return (
    <DsRoot className={styles.root} arrangement={arrangement ?? shell.arrangement}>
      <PrefsSync />
      <TextScaleSync />
      <a href={`#${MAIN_ID}`} className={SKIP_LINK}>
        {SHELL_COPY.skipLink}
      </a>
      <ShellLayers
        arrangement={arrangement ?? shell.arrangement}
        mainId={MAIN_ID}
        header={topBar ? <TopBar current={current}>{barContent}</TopBar> : null}
        notice={<NarrowNotice />}
        world={world}
        worldInsets={worldInsets}
        stage={stage}
        contentClassName={contentClassName}
        openIslands={openIslandIds()}
        {...slots}
      >
        {children}
      </ShellLayers>
    </DsRoot>
  );
}
