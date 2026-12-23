/** /shop (owner pick "Catalogue", 2026-12-23): paper on the clipboard beside the living island, Bossy dressed in what the player points at. */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { PlainShell } from "@/components/screens/plain/PlainShell";
import { SHOP_COPY } from "@/components/screens/shop/copy";
import { ShopScreen } from "@/components/screens/shop/ShopScreen";

export const metadata: Metadata = { title: SHOP_COPY.pageTitle };

export default function ShopPage(): ReactElement {
  return (
    <PlainShell live={{ island: "home-farm" }}>
      <ShopScreen />
    </PlainShell>
  );
}
