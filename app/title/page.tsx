/**
 * /title (brief-ui-w2 step 3): the poster, a CSS gradient from the diorama sky top
 * #8FB8DE to the horizon #F4D9B0 (no image and no 3D yet), the title in Fraunces
 * 600, and Play and Settings with the tactile press feel. The title text is the
 * page background colour, #17130F, which also halos the focus ring: 8.9:1 on the
 * sky top and 13.6:1 on the horizon (lib/design/contrast.ts USAGE).
 */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { AppShell } from "@/components/screens/AppShell";
import { PLAY_ENTRY, playHref } from "@/components/screens/kit/playEntry";
import { PlayWithWelcome } from "@/components/screens/title/PlayWithWelcome";
import { PressableLink } from "@/components/ui/PressableLink";
import { cx } from "@/lib/ui/cx";
import { SKY_GRADIENT } from "@/lib/ui/sky";
import { TITLE_COPY } from "./copy";

export const metadata: Metadata = { title: TITLE_COPY.pageTitle };

export default function TitlePage(): ReactElement {
  return (
    <AppShell topBar={false} contentClassName={cx(SKY_GRADIENT, "flex-col items-center justify-center")}>
      <div className="flex flex-col items-center gap-10 px-8 text-center">
        <h1 className="font-display text-display-xl text-bg">{TITLE_COPY.heading}</h1>
        <div className="flex items-center gap-4">
          <PlayWithWelcome href={playHref(PLAY_ENTRY)} label={TITLE_COPY.play} />
          <PressableLink href="/settings" variant="secondary" size="lg">
            {TITLE_COPY.settings}
          </PressableLink>
        </div>
      </div>
    </AppShell>
  );
}
