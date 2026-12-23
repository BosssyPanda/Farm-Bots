/**
 * /farm: the player's own farm (owner, 23 Dec 2026, "On the field"): Home Farm's living world with the whole field in view, Bossy and the
 * program at the same time. The page is a thin server component; the screen loads on the client and opens only from the first pass
 * of First Sprout.
 */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { FarmPage } from "@/components/screens/farm/FarmPage";
import { FARM_WORDS } from "@/lib/client/farmWords";

export const metadata: Metadata = { title: FARM_WORDS.pageTitle };

export default function Page(): ReactElement {
  return <FarmPage />;
}
