/** /album: "Collections", a shelf in Home Farm's barn (the owner's pick of 23 Dec 2026). A full-window scene with its own signs. */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { AlbumFromSave } from "@/components/screens/album/AlbumFromSave";
import { ALBUM_COPY } from "@/components/screens/album/copy";
import { PrefsSync } from "@/components/screens/PrefsSync";
import { TextScaleSync } from "@/components/screens/TextScaleSync";
import { DsRoot } from "@/components/ui/DsRoot";

export const metadata: Metadata = { title: ALBUM_COPY.pageTitle };

export default function AlbumPage(): ReactElement {
  return (
    <DsRoot>
      <PrefsSync />
      <TextScaleSync />
      <main id="main">
        <AlbumFromSave />
      </main>
    </DsRoot>
  );
}
