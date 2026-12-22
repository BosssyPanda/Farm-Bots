"use client";
/**
 * The look of the clipboard's file tabs. The founder picks it from two pictures: on a development server (NODE_ENV "development",
 * which `next build` removes from the browser bundle) ?tabs=1 draws paper index tabs and ?tabs=2 small wooden tabs. Anywhere else
 * the address is not read and the default (1) shows. The server draw and the first browser draw always use the default, so the
 * page never mismatches; the picked look follows right after.
 */
import { useSyncExternalStore } from "react";
import { DEFAULT_TABS_SKIN, skinFromSearch, type TabsSkin } from "./fileTabs";

const NEVER = (): (() => void) => () => undefined;

function skinNow(): TabsSkin {
  return skinFromSearch(window.location.search, process.env.NODE_ENV === "development");
}

export function useTabsSkin(): TabsSkin {
  return useSyncExternalStore(NEVER, skinNow, () => DEFAULT_TABS_SKIN);
}
