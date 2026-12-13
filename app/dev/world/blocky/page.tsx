import type { Metadata } from "next";
import { Suspense, type ReactElement } from "react";
import { BlockyDevWorld } from "@/components/world/dev/BlockyDevWorld";
import { BLOCKY_DEV_STRINGS as S } from "@/components/world/dev/blockyDevStrings";

export const metadata: Metadata = {
  title: S.title,
  robots: { index: false, follow: false },
};

/** The world-only dev page: the approved block island with the look sample's scripted demo run, for look checks. */
export default function BlockyDevPage(): ReactElement {
  return (
    <Suspense fallback={<p>{S.loading}</p>}>
      <BlockyDevWorld />
    </Suspense>
  );
}
