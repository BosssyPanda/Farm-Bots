/**
 * The frame of the plain pages that keep the top bar (settings, the closed island): the skip link, the wooden
 * signs on ropes (Aetherscript, Map, Settings), main#main, the still picture of the island behind, and, below
 * 1024 px, the narrow-window page in place of the game (laptops and desktops only, founder 2026-12-07). The
 * stored preferences and the text size apply as on every screen. The still stays as the first picture and for good without WebGL, with motion turned down and under 1024 px; where the stage can run, the real island is drawn over it (WorldHost, plain world layer). A server component.
 */
import Link from "next/link";
import type { ReactElement, ReactNode } from "react";
import { kitFontVariable } from "@/lib/ui/kitFont";
import { DsRoot } from "@/components/ui/DsRoot";
import { SHELL_COPY } from "../copy";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { PrefsSync } from "../PrefsSync";
import { TextScaleSync } from "../TextScaleSync";
import styles from "./plain.module.css";
import { PlainLive } from "./PlainLive";
import { PhoneNotice, Sky } from "./PlainParts";

const NOTICE_HEADING_ID = "fb-narrow-notice";
const ROUTES = [
  ["map", "/map"],
  ["settings", "/settings"],
] as const;

export interface PlainShellProps {
  /** The nav link marked aria-current="page". */
  readonly current?: "map" | "settings";
  /** The island picture behind (an island id); Home Farm when none. */
  readonly island?: string;
  /** Settings only: the running island stands beside the paper (the world stage, WorldHost); this names the island it shows. */
  readonly live?: { readonly island: IslandId | null };
  readonly children: ReactNode;
}

export function PlainShell({ current, island, live, children }: PlainShellProps): ReactElement {
  return (
    <DsRoot className={`${kitFontVariable} ${styles.page} ${styles.shell}`}>
      <PrefsSync />
      <TextScaleSync />
      <a href="#main" className={styles.skip}>
        {SHELL_COPY.skipLink}
      </a>
      <Sky island={island} />
      {live && <PlainLive island={live.island} />}
      <header className={styles.bar}>
        <Link href="/map" className={`${styles.sign} ${styles.word}`}>
          {SHELL_COPY.wordmark}
        </Link>
        <nav aria-label={SHELL_COPY.navLabel}>
          <ul>
            {ROUTES.map(([route, href]) => (
              <li key={route}>
                <Link href={href} className={`${styles.sign} ${route === current ? styles.here : ""}`} aria-current={route === current ? "page" : undefined}>
                  {SHELL_COPY.nav[route]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        <section data-fb-notice="narrow-viewport" aria-labelledby={NOTICE_HEADING_ID} className="laptop:hidden">
          <PhoneNotice headingId={NOTICE_HEADING_ID} heading={SHELL_COPY.notice} />
        </section>
        <div data-game className="max-laptop:hidden">
          {children}
        </div>
      </main>
    </DsRoot>
  );
}
