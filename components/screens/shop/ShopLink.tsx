"use client";
/**
 * The Shop sign on the map, beside Basics: it appears when the first harvest on the player's own farm has paid (coins.lifetime above 0),
 * and glows briefly the first time it is seen (the shop's first visit marks it seen). Nobody stands in a shop with 0 coins.
 */
import Link from "next/link";
import { useSyncExternalStore, type ReactElement } from "react";
import plain from "@/components/screens/plain/plain.module.css";
import { kitFontVariable } from "@/lib/ui/kitFont";
import { useSaveProgress } from "@/lib/ui/saveHooks";
import { SHOP_COPY } from "./copy";
import styles from "./shop.module.css";

export const SHOP_SEEN_KEY = "farmbots.shop.seen";

function seenNow(): boolean {
  try {
    return window.localStorage.getItem(SHOP_SEEN_KEY) === "1";
  } catch {
    return true;
  }
}

const subscribe = (listener: () => void): (() => void) => {
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
};

export function markShopSeen(): void {
  try {
    window.localStorage.setItem(SHOP_SEEN_KEY, "1");
  } catch {
    // Storage blocked: the sign may glow again next time.
  }
}

export function ShopLink(): ReactElement | null {
  const progress = useSaveProgress();
  const seen = useSyncExternalStore(subscribe, seenNow, () => true);
  if (progress === null || progress.save.coins.lifetime <= 0) return null;
  return (
    <Link href="/shop" className={`${kitFontVariable} ${plain.sign} ${seen ? "" : styles.glow}`} style={{ marginTop: 0 }} onClick={markShopSeen} data-kit-part="shopSign">
      {SHOP_COPY.mapSign}
    </Link>
  );
}
