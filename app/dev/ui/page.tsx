/**
 * /dev/ui: the design-system gallery (brief step 9). 404 in production through
 * app/dev/layout.tsx. Below 1024 px the page shows the narrow-window notice.
 *
 * Phase 1: Tailwind is not wired into the build yet (postcss.config.mjs and the
 * app/globals.css import are staged for the lead), so until phase 2 this page
 * renders unstyled.
 */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { DsRoot } from "@/components/ui/DsRoot";
import { ScreenGate } from "@/components/ui/Notice";
import { cx } from "@/lib/ui/cx";
import { fontVariables } from "@/lib/ui/fonts";
import { ButtonsGallery } from "./ButtonsGallery";
import { GALLERY_COPY } from "./copy";
import { Foundations } from "./Foundations";
import { IconsGallery } from "./IconsGallery";
import { InputsGallery } from "./InputsGallery";
import { SettingsBar } from "./SettingsBar";
import { StatusGallery } from "./StatusGallery";

export const metadata: Metadata = {
  title: GALLERY_COPY.title,
  robots: { index: false, follow: false },
};

export default function DevUiPage(): ReactElement {
  return (
    <DsRoot className={cx(fontVariables, "min-h-dvh")}>
      <ScreenGate>
        <main className="mx-auto flex max-w-[1280px] flex-col gap-16 px-10 py-12">
          <header className="flex flex-col gap-5">
            <h1 className="font-display text-display-xl text-ink">{GALLERY_COPY.heading}</h1>
            <p className="max-w-[68ch] font-ui text-ui-lg text-ink-dim">{GALLERY_COPY.lede}</p>
            <SettingsBar />
          </header>
          <Foundations />
          <ButtonsGallery />
          <InputsGallery />
          <StatusGallery />
          <IconsGallery />
        </main>
      </ScreenGate>
    </DsRoot>
  );
}
