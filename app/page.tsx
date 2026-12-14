/**
 * The root address opens the remake's title screen (founder answer line 157, "Yes, root opens the remake (rec)").
 * The original v1 page is kept, unchanged, at /classic until the founder says to remove it.
 */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import TitlePage, { metadata as titleMetadata } from "./title/page";

export const metadata: Metadata = titleMetadata;

export default function RootPage(): ReactElement {
  return <TitlePage />;
}
