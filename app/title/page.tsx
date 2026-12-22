/**
 * /title: the founder-picked "Golden evening" (22 Dec 2026). A still picture of Home Farm with the name in wooden block
 * letters over it, and the 3 wooden planks (Basics, Play, Settings), are on the page at once; the live 3D scene loads after
 * the page can be used and fades in at the same camera (components/screens/title/TitleScreen.tsx). The name is the page's
 * heading for screen readers; the picture carries it for the eye.
 */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { AppShell } from "@/components/screens/AppShell";
import { TitleScreen } from "@/components/screens/title/TitleScreen";
import { TITLE_COPY } from "./copy";

export const metadata: Metadata = { title: TITLE_COPY.pageTitle };

export default function TitlePage(): ReactElement {
  return (
    <AppShell topBar={false} contentClassName="relative flex-col overflow-hidden">
      <h1 className="sr-only">{TITLE_COPY.heading}</h1>
      <TitleScreen play={TITLE_COPY.play} settings={TITLE_COPY.settings} />
    </AppShell>
  );
}
