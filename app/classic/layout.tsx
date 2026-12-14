/**
 * The original game keeps its own name in the browser tab (founder answer line 171 renames only the remake to
 * "Aetherscript"; /classic stays as it was).
 */
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Farm Bots" };

export default function ClassicLayout({ children }: { children: ReactNode }): ReactNode {
  return children;
}
