"use client";
/**
 * Opens the tab of the file a settled run's error is in. It acts only when a NEW reply arrives (new diagnostics, or another marked
 * file or line), so a tab the player picks afterwards stays open. State is derived while rendering, as React advises, not in an effect.
 */
import { useState } from "react";
import type { Diagnostic } from "@/lib/ui/runTypes";
import { errorTab } from "./fileTabs";

export function useErrorTab(files: readonly { readonly name: string }[], markedFile: string | null, markedAt: number | null, diagnostics: readonly Diagnostic[], open: (name: string) => void): void {
  const [seen, setSeen] = useState({ diagnostics, markedFile, markedAt });
  if (seen.diagnostics === diagnostics && seen.markedFile === markedFile && seen.markedAt === markedAt) return;
  setSeen({ diagnostics, markedFile, markedAt });
  const to = errorTab(files, markedFile, diagnostics.map((diagnostic) => diagnostic.file));
  if (to !== null) open(to);
}
