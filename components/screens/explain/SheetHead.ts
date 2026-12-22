"use client";
import { createContext, useContext } from "react";

/**
 * The slot in the card's head where a sheet may put its paper tabs (the "Full lesson" tab). CodeClipboard fills it when the
 * sheet asks for tabs; the body of the sheet reads it and portals its tab list in.
 */
export const SheetHeadContext = createContext<HTMLElement | null>(null);

export function useSheetHead(): HTMLElement | null {
  return useContext(SheetHeadContext);
}
