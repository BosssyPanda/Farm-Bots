"use client";
import type { ReactElement } from "react";
import { setOpenHere } from "@/lib/ui/run/openHere";

/** Hands the islands this copy keeps open to the live kit (lib/ui/run/openHere.ts). Renders nothing. */
export function OpenHere({ ids }: { readonly ids: ReadonlyArray<string> }): ReactElement | null {
  setOpenHere(ids);
  return null;
}
